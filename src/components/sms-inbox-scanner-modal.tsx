import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Calendar,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Building2,
  X,
  ArrowRight,
  ShieldCheck,
  Plus,
  RotateCcw,
  Settings as SettingsIcon,
} from 'lucide-react';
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
    year: 'numeric',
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
      const onFocus = () => {
        refreshPermission();
      };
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
      toast.success('SMS permission enabled');
    } else {
      toast.info('Open App Settings to allow SMS access');
      await permissions.openAppSettings();
    }
  };

  const handleStartScan = async () => {
    haptics.medium();

    if (Capacitor.isNativePlatform()) {
      const isGranted = await permissions.checkSMSStatus();
      if (!isGranted) {
        toast.info('Requesting SMS permission');
        const granted = await permissions.requestSMSPermission();
        setHasSmsPermission(granted);
        if (!granted) {
          toast.error('SMS permission required');
          await permissions.openAppSettings();
          return;
        }
      }
    }

    setIsScanning(true);
    setScanResult(null);

    const actualDaysBack = daysBackOption === 'auto' ? daysSinceLast : daysBackOption;

    try {
      await new Promise(r => setTimeout(r, 400));

      const result = await smsInboxScanner.scanSmsInbox({
        daysBack: actualDaysBack,
        mode: logMode,
      });

      setIsScanning(false);
      setScanResult(result);
      haptics.success();

      if (result.loggedCount > 0) {
        toast.success(`Synced ₹${result.totalAmount.toLocaleString()} across ${result.loggedCount} expense${result.loggedCount === 1 ? '' : 's'}`);
        if (onSuccess) onSuccess(result);
      } else if (result.skippedDuplicates > 0) {
        toast.info(`Found ${result.skippedDuplicates} existing transaction${result.skippedDuplicates === 1 ? '' : 's'}`);
      } else {
        toast.info('No unlogged SMS expenses found');
      }
    } catch (error: any) {
      setIsScanning(false);
      console.error('Inbox scan error:', error);
      const errMsg = error?.message || String(error);
      if (errMsg.toLowerCase().includes('permission') || errMsg.includes('READ_SMS')) {
        setHasSmsPermission(false);
        toast.error('SMS permission required');
        await permissions.openAppSettings();
      } else {
        toast.error(`SMS scan failed: ${error?.message || 'Check SMS inbox'}`);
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
        expenses: prev.expenses.map(e => (e.id === item.id ? { ...e, added: true } : e)),
      };
    });

    haptics.success();
    toast.success(`Logged ₹${item.amount.toLocaleString()} for ${item.merchant}`);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          onClick={onClose}
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full sm:max-w-[440px] rounded-t-3xl sm:rounded-[24px] border-t sm:border border-border bg-card shadow-lg overflow-hidden flex flex-col max-h-[90dvh]"
        >
          {/* Mobile sheet handle */}
          <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
            <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-border shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-[12px] bg-selected border border-border flex items-center justify-center text-primary shrink-0">
                <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground leading-tight truncate">
                  Sync SMS expenses
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  Scan bank messages for missed entries
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 rounded-[10px] bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Scrollable Body */}
          <div
            className="overflow-y-auto flex-1 px-5 sm:px-6 py-5 space-y-5 no-scrollbar"
            style={{
              paddingBottom: 'max(1.25rem, calc(var(--safe-area-bottom, 0px) + 1rem))',
              overscrollBehavior: 'contain',
            }}
          >
            {/* Last Logged Expense Info */}
            <div className="p-3.5 bg-surface-2 border border-border rounded-[16px] flex items-center gap-3">
              <div className="h-9 w-9 rounded-[10px] bg-card border border-border flex items-center justify-center text-muted-foreground shrink-0">
                <Calendar className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-muted-foreground block">
                  Last expense recorded
                </span>
                <p className="text-xs font-semibold text-foreground mt-0.5 tabular-nums">
                  {lastExpenseDateStr}{' '}
                  <span className="text-muted-foreground font-normal">({daysSinceLast} days ago)</span>
                </p>
              </div>
            </div>

            {!hasSmsPermission && Capacitor.isNativePlatform() && (
              <div className="p-4 rounded-[16px] bg-amber-500/10 border border-amber-500/25 space-y-3">
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>SMS permission required</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Allow SMS access to scan unlogged bank transactions from your inbox. If the prompt does not appear, enable it in App Settings.
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleRequestPermission}
                    className="flex-1 h-9 text-xs font-medium rounded-[10px]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                    Grant SMS
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => permissions.openAppSettings()}
                    className="flex-1 h-9 text-xs font-medium rounded-[10px]"
                  >
                    <SettingsIcon className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                    App settings
                  </Button>
                </div>
              </div>
            )}

            {/* Scan Configuration */}
            {!scanResult && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-2">
                    Timeframe
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setDaysBackOption('auto');
                      }}
                      className={cn(
                        'p-3 rounded-[14px] border text-left transition-colors',
                        daysBackOption === 'auto'
                          ? 'bg-selected border-primary/40 text-foreground'
                          : 'bg-surface-2 border-border text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <span className="text-[11px] font-medium text-primary block">Recommended</span>
                      <p className="text-xs font-semibold text-foreground mt-0.5">Since last expense</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">{daysSinceLast} days</p>
                    </button>

                    {[1, 3, 7, 14, 30].map(days => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => {
                          haptics.selection();
                          setDaysBackOption(days);
                        }}
                        className={cn(
                          'p-3 rounded-[14px] border text-left transition-colors',
                          daysBackOption === days
                            ? 'bg-selected border-primary/40 text-foreground'
                            : 'bg-surface-2 border-border text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <span className="text-[11px] font-medium text-muted-foreground block">Fixed range</span>
                        <p className="text-xs font-semibold text-foreground mt-0.5">
                          Last {days} day{days > 1 ? 's' : ''}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-2">
                    Action mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setLogMode('auto-log');
                      }}
                      className={cn(
                        'p-3 rounded-[14px] border text-left transition-colors',
                        logMode === 'auto-log'
                          ? 'bg-selected border-primary/40 text-foreground'
                          : 'bg-surface-2 border-border text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <span className="text-[11px] font-medium text-primary block">Direct log</span>
                      <p className="text-xs font-semibold text-foreground mt-0.5">Auto-save expenses</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setLogMode('queue');
                      }}
                      className={cn(
                        'p-3 rounded-[14px] border text-left transition-colors',
                        logMode === 'queue'
                          ? 'bg-selected border-primary/40 text-foreground'
                          : 'bg-surface-2 border-border text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <span className="text-[11px] font-medium text-muted-foreground block">Review first</span>
                      <p className="text-xs font-semibold text-foreground mt-0.5">Add to pending</p>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Results Display */}
            {scanResult && (
              <div className="space-y-4">
                <div className="p-4 bg-surface-2 border border-border rounded-[16px] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={1.75} />
                      <span className="text-xs font-semibold text-foreground">Scan complete</span>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full tabular-nums">
                      {scanResult.loggedCount} logged
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                    <div className="p-2 rounded-[10px] bg-card border border-border">
                      <span className="text-[11px] text-muted-foreground block">Found</span>
                      <span className="text-sm font-semibold text-foreground tabular-nums">{scanResult.totalFound}</span>
                    </div>
                    <div className="p-2 rounded-[10px] bg-card border border-border">
                      <span className="text-[11px] text-muted-foreground block">Logged</span>
                      <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₹{scanResult.totalAmount.toLocaleString()}
                      </span>
                    </div>
                    <div className="p-2 rounded-[10px] bg-card border border-border">
                      <span className="text-[11px] text-muted-foreground block">Duplicates</span>
                      <span className="text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                        {scanResult.skippedDuplicates}
                      </span>
                    </div>
                  </div>
                </div>

                {scanResult.expenses.length > 0 ? (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground block">
                      Scanned transactions ({scanResult.expenses.length})
                    </label>
                    <div className="max-h-[220px] overflow-y-auto space-y-2 no-scrollbar pr-0.5">
                      {scanResult.expenses.map(item => (
                        <div
                          key={item.id}
                          className="p-3 bg-surface-2 border border-border rounded-[14px] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-8 w-8 rounded-[10px] bg-card border border-border flex items-center justify-center text-muted-foreground shrink-0">
                              <Building2 className="w-4 h-4" strokeWidth={1.75} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">{item.merchant}</p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">{item.date}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-semibold text-foreground tabular-nums">
                              ₹{item.amount.toLocaleString()}
                            </span>

                            {item.added ? (
                              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} /> Logged
                              </span>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => handleManualAdd(item)}
                                className="h-7 px-2.5 text-[11px] font-medium rounded-[9px] flex items-center gap-1"
                              >
                                <Plus className="h-3 w-3" strokeWidth={1.75} /> Add
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-center text-muted-foreground py-2">
                    No transactions detected for this timeframe.
                  </p>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-1">
              {!scanResult ? (
                <Button
                  onClick={handleStartScan}
                  disabled={isScanning}
                  className="w-full h-11 text-xs font-semibold rounded-[12px]"
                >
                  {isScanning ? (
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                      <span>Scanning inbox messages...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      <span>Scan & sync expenses</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                  )}
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    onClick={() => setScanResult(null)}
                    variant="outline"
                    className="flex-1 h-11 text-xs font-medium rounded-[12px] flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Re-sync
                  </Button>
                  <Button
                    onClick={onClose}
                    className="flex-1 h-11 text-xs font-semibold rounded-[12px]"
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
