import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Calendar, RefreshCw, CheckCircle2, Sparkles, AlertCircle, Building2, Receipt, X, ArrowRight, ShieldCheck, Plus, RotateCcw, Settings as SettingsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { smsInboxScanner, ScanResult, ScannedExpenseItem } from '@/lib/sms-inbox-scanner';
import { storageService } from '@/lib/storage';
import { permissions } from '@/lib/permissions';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { Capacitor } from '@capacitor/core';

interface SmsInboxScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (result: ScanResult) => void;
}

export function SmsInboxScannerModal({ isOpen, onClose, onSuccess }: SmsInboxScannerModalProps) {
  const [daysBackOption, setDaysBackOption] = useState<number | 'auto'>('auto');
  const [logMode, setLogMode] = useState<'auto-log' | 'queue'>('auto-log');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [hasSmsPermission, setHasSmsPermission] = useState<boolean>(!Capacitor.isNativePlatform());

  const daysSinceLast = smsInboxScanner.getDaysSinceLastExpense();
  const lastExpenseTimestamp = smsInboxScanner.getLastExpenseDateTimestamp();
  const lastExpenseDateStr = new Date(lastExpenseTimestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const refreshPermission = async () => {
    if (Capacitor.isNativePlatform()) {
      const status = await permissions.checkSMSStatus();
      setHasSmsPermission(status);
      return status;
    }
    return true;
  };

  useEffect(() => {
    if (isOpen) {
      refreshPermission();
      const onFocus = () => { refreshPermission(); };
      window.addEventListener('focus', onFocus);
      return () => window.removeEventListener('focus', onFocus);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRequestPermission = async () => {
    haptics.impact();
    const granted = await permissions.requestSMSPermission();
    setHasSmsPermission(granted);
    if (granted) {
      toast.success('SMS permission active! Ready to scan.');
    } else {
      toast.info('Opening Android App Settings to enable SMS...');
      await permissions.openAppSettings();
    }
  };

  const handleStartScan = async () => {
    haptics.medium();

    if (Capacitor.isNativePlatform()) {
      const isGranted = await permissions.checkSMSStatus();
      if (!isGranted) {
        toast.info('Requesting SMS permission to scan messages...');
        const granted = await permissions.requestSMSPermission();
        setHasSmsPermission(granted);
        if (!granted) {
          toast.error('READ_SMS permission required. Redirecting to App Settings...');
          await permissions.openAppSettings();
          return;
        }
      }
    }

    setIsScanning(true);
    setScanResult(null);

    const actualDaysBack = daysBackOption === 'auto' ? daysSinceLast : daysBackOption;

    try {
      await new Promise(r => setTimeout(r, 600));

      const result = await smsInboxScanner.scanSmsInbox({
        daysBack: actualDaysBack,
        mode: logMode
      });

      setIsScanning(false);
      setScanResult(result);
      haptics.success();

      if (result.loggedCount > 0) {
        toast.success(`Successfully synced ₹${result.totalAmount.toLocaleString()} across ${result.loggedCount} expense(s)!`);
        if (onSuccess) onSuccess(result);
      } else if (result.skippedDuplicates > 0) {
        toast.info(`Found ${result.skippedDuplicates} transaction(s). Check below to add any missing entry.`);
      } else {
        toast.info(`No unlogged expense messages found for the selected timeframe.`);
      }
    } catch (error: any) {
      setIsScanning(false);
      console.error('Inbox scan error:', error);
      const errMsg = error?.message || String(error);
      if (errMsg.toLowerCase().includes('permission') || errMsg.includes('READ_SMS')) {
        setHasSmsPermission(false);
        toast.error('READ_SMS permission required. Redirecting to App Settings...');
        await permissions.openAppSettings();
      } else {
        toast.error('SMS scan failed: ' + (error?.message || 'Check SMS inbox'));
      }
    }
  };

  const handleManualAdd = (item: ScannedExpenseItem) => {
    storageService.addExpense({
      id: 'SMS_MANUAL_' + Math.random().toString(36).substring(2, 11),
      amount: item.amount,
      vendor: item.merchant,
      category: 'Personal',
      date: item.date,
      currency: 'INR',
      description: item.rawText || 'Manually added from SMS sync',
      status: 'approved',
      isReimbursement: false,
      type: (item.type as any) || 'debit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('expenses-updated'));
    }

    setScanResult(prev => {
      if (!prev) return null;
      return {
        ...prev,
        loggedCount: prev.loggedCount + 1,
        totalAmount: prev.totalAmount + item.amount,
        expenses: prev.expenses.map(e => e.id === item.id ? { ...e, added: true } : e)
      };
    });

    haptics.success();
    toast.success(`Logged ₹${item.amount.toLocaleString()} for ${item.merchant}`);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4 bg-black/85 backdrop-blur-md overflow-hidden">
        <div className="absolute top-1/3 left-1/4 w-[280px] h-[280px] rounded-full bg-primary/10 blur-[80px] animate-pulse-glow pointer-events-none" />
        <div className="absolute bottom-1/3 right-1/4 w-[260px] h-[260px] rounded-full bg-purple-500/10 blur-[75px] animate-pulse-glow pointer-events-none" style={{ animationDelay: '1.2s' }} />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 25 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className="relative w-full max-w-[440px] rounded-[2.5rem] border border-white/10 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.8)] bg-zinc-950/90 backdrop-blur-3xl overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-purple-500 to-indigo-500 opacity-90 z-10" />

          <div className="max-h-[85vh] overflow-y-auto p-6 space-y-6 no-scrollbar">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-glow">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                    <h3 className="text-[10px] font-black tracking-[0.25em] uppercase text-primary">
                      Smart Inbox Scanner
                    </h3>
                  </div>
                  <p className="text-xs font-semibold text-muted-foreground mt-0.5">
                    Auto-detect missed SMS expenses
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="h-9 w-9 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/10 active:scale-90 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Last Logged Expense Info Banner */}
            <div className="p-4 bg-gradient-to-b from-white/5 to-white/[0.02] border border-white/10 rounded-2xl flex items-center justify-between shadow-inner">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-[0.2em] block">
                    Last Expense Recorded
                  </span>
                  <p className="text-xs font-bold text-white mt-0.5">
                    {lastExpenseDateStr} <span className="text-primary font-mono ml-1">({daysSinceLast} days ago)</span>
                  </p>
                </div>
              </div>
            </div>

            {!hasSmsPermission && Capacitor.isNativePlatform() && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>SMS Permission Required</span>
                </div>
                <p className="text-[11px] text-amber-200/80 leading-relaxed">
                  To scan unlogged bank expenses from your inbox, please grant SMS access. If Android does not show the prompt, open App Settings to allow SMS permission.
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleRequestPermission}
                    className="flex-1 h-8 text-xs font-extrabold bg-amber-500 hover:bg-amber-600 text-zinc-950 border-none shadow-md"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
                    Grant SMS
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => permissions.openAppSettings()}
                    className="flex-1 h-8 text-xs font-extrabold border-amber-500/30 text-amber-300 hover:bg-amber-500/20 shadow-md"
                  >
                    <SettingsIcon className="w-3.5 h-3.5 mr-1.5" />
                    App Settings
                  </Button>
                </div>
              </div>
            )}

            {/* Scan Configuration Options */}
            {!scanResult && (
              <div className="space-y-4">
                <div>
                  <label className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-[0.2em] block mb-2 ml-1">
                    Select Timeframe to Scan
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => { haptics.selection(); setDaysBackOption('auto'); }}
                      className={cn(
                        "p-3 rounded-2xl border text-left transition-all relative overflow-hidden",
                        daysBackOption === 'auto'
                          ? "bg-primary/15 border-primary/50 text-white shadow-glow"
                          : "bg-white/5 border-white/5 text-muted-foreground hover:bg-white/10"
                      )}
                    >
                      <span className="text-[9px] font-black uppercase text-primary tracking-wider block mb-0.5">Recommended</span>
                      <p className="text-xs font-extrabold">Since Last Expense</p>
                      <p className="text-[10px] font-mono text-muted-foreground/75 mt-0.5">{daysSinceLast} days</p>
                    </button>

                    {[1, 3, 7, 14, 30].map(days => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => { haptics.selection(); setDaysBackOption(days); }}
                        className={cn(
                          "p-3 rounded-2xl border text-left transition-all",
                          daysBackOption === days
                            ? "bg-primary/15 border-primary/50 text-white shadow-glow"
                            : "bg-white/5 border-white/5 text-muted-foreground hover:bg-white/10"
                        )}
                      >
                        <span className="text-[9px] font-black uppercase text-muted-foreground/60 tracking-wider block mb-0.5">Fixed Range</span>
                        <p className="text-xs font-extrabold">Last {days} Day{days > 1 ? 's' : ''}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-[0.2em] block mb-2 ml-1">
                    Action Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => { haptics.selection(); setLogMode('auto-log'); }}
                      className={cn(
                        "p-3 rounded-2xl border text-left transition-all",
                        logMode === 'auto-log'
                          ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                          : "bg-white/5 border-white/5 text-muted-foreground hover:bg-white/10"
                      )}
                    >
                      <span className="text-[9px] font-black uppercase tracking-wider block mb-0.5">Direct Log</span>
                      <p className="text-xs font-extrabold">Auto-Save Expenses</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => { haptics.selection(); setLogMode('queue'); }}
                      className={cn(
                        "p-3 rounded-2xl border text-left transition-all",
                        logMode === 'queue'
                          ? "bg-primary/15 border-primary/50 text-primary"
                          : "bg-white/5 border-white/5 text-muted-foreground hover:bg-white/10"
                      )}
                    >
                      <span className="text-[9px] font-black uppercase tracking-wider block mb-0.5">Review First</span>
                      <p className="text-xs font-extrabold">Add to Pending</p>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Results Display */}
            {scanResult && (
              <div className="space-y-4 animate-in fade-in duration-300">
                <div className="p-4 bg-gradient-to-b from-white/5 to-white/[0.02] border border-white/10 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      <span className="text-xs font-extrabold text-white">Sync & Scan Complete</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                      {scanResult.loggedCount} Logged
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/5 text-center">
                    <div className="p-2 rounded-xl bg-white/5">
                      <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-widest block">Found</span>
                      <span className="text-sm font-black text-white font-mono">{scanResult.totalFound}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                      <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest block">Logged</span>
                      <span className="text-sm font-black text-emerald-400 font-mono">₹{scanResult.totalAmount.toLocaleString()}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5">
                      <span className="text-[9px] font-black text-amber-400 uppercase tracking-widest block">Duplicates</span>
                      <span className="text-sm font-black text-amber-400 font-mono">{scanResult.skippedDuplicates}</span>
                    </div>
                  </div>
                </div>

                {/* Detected Items List */}
                {scanResult.expenses.length > 0 ? (
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-[0.2em] block ml-1">
                      Scanned Transactions ({scanResult.expenses.length})
                    </label>
                    <div className="max-h-[220px] overflow-y-auto space-y-2 no-scrollbar pr-1">
                      {scanResult.expenses.map((item) => (
                        <div key={item.id} className="p-3 bg-white/5 border border-white/5 rounded-2xl flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Building2 className="w-4 h-4 text-primary shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-white truncate">{item.merchant}</p>
                              <p className="text-[10px] text-muted-foreground font-mono">{item.date}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-black font-mono text-emerald-400">
                              ₹{item.amount.toLocaleString()}
                            </span>

                            {item.added ? (
                              <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Logged
                              </span>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => handleManualAdd(item)}
                                className="h-7 px-2.5 text-[10px] font-bold bg-primary hover:bg-primary/90 text-white border-none rounded-xl flex items-center gap-1 active:scale-95 transition-all shadow-sm"
                              >
                                <Plus className="h-3 w-3" /> Add
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-center text-muted-foreground py-2">No transactions detected for this timeframe.</p>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2">
              {!scanResult ? (
                <Button
                  onClick={handleStartScan}
                  disabled={isScanning}
                  className="w-full h-13 text-xs font-black uppercase tracking-widest text-white bg-gradient-primary shadow-glow active:scale-95 transition-all border-none"
                >
                  {isScanning ? (
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Scanning Inbox Messages...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      <span>Scan & Sync Expenses</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  )}
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    onClick={() => setScanResult(null)}
                    variant="outline"
                    className="flex-1 h-12 text-xs font-bold border-white/10 bg-white/5 hover:bg-white/10 rounded-2xl flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Re-sync
                  </Button>
                  <Button
                    onClick={onClose}
                    className="flex-1 h-12 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-2xl active:scale-95 transition-all"
                  >
                    Done
                  </Button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
