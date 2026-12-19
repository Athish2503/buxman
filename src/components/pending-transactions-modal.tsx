import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Receipt, Check, X, Sparkles, Building2, MoreHorizontal, AlertCircle, QrCode } from 'lucide-react';
import { useTransactionStore } from '@/lib/useTransactionStore';
import { categoryService, iconMap } from '@/lib/category-service';
import { storageService } from '@/lib/storage';
import { Expense } from '@/types/expense';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SplitBillSection } from '@/components/split';
import { ExpenseSplit } from '@/types/split';
import { settingsService } from '@/lib/settings';
import QRCode from 'qrcode';
import { toast } from '@/lib/toast';
import { useBackHandler } from '@/components/ui/m';

interface PendingTransactionsModalProps {
  onAddExpense: (expense: Expense) => void;
}

export function PendingTransactionsModal({ onAddExpense }: PendingTransactionsModalProps) {
  const transactions = useTransactionStore((state) => state.transactions);
  const updateTransaction = useTransactionStore((state) => state.updateTransaction);

  // Retrieve active pending transaction
  const pendingTx = transactions.find((t) => t.status === 'pending');

  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('other');
  const [notes, setNotes] = useState('');
  const [isSuccessAnimating, setIsSuccessAnimating] = useState(false);
  const [split, setSplit] = useState<ExpenseSplit | undefined>(undefined);
  const [paidBy, setPaidBy] = useState<string | undefined>(undefined);
  const [settings, setSettings] = useState(() => settingsService.get());
  const [tempUpiId, setTempUpiId] = useState(settings.upiId || '');

  // Track if UPI ID is updated in settings
  useEffect(() => {
    setTempUpiId(settings.upiId || '');
  }, [settings.upiId]);

  const isCredit = pendingTx ? pendingTx.type === 'credit' : false;

  // Synchronize internal form state when active pending transaction switches,
  // and auto-resolve if the transaction was already saved natively via Android Overlay
  useEffect(() => {
    if (pendingTx) {
      const alreadySaved = storageService.getExpenses().some((e) => {
        if (Math.abs(e.amount - pendingTx.amount) > 1) return false;
        const createdMs = e.createdAt ? new Date(e.createdAt).getTime() : 0;
        return !isNaN(createdMs) && Math.abs(pendingTx.timestamp - createdMs) < 300_000;
      });
      if (alreadySaved) {
        updateTransaction(pendingTx.id, { status: 'completed' });
        return;
      }

      setVendor(pendingTx.merchant || 'Unknown Merchant');
      setAmount(pendingTx.amount ? pendingTx.amount.toString() : '0');
      setCategory(pendingTx.category ? categoryService.getById(pendingTx.category).id : 'other');
      setNotes(pendingTx.notes || '');
    }
  }, [pendingTx, updateTransaction]);

  // Generate UPI QR Code URL
  useEffect(() => {
    if (!pendingTx || !settings.upiId || !split || !split.members || split.members.length === 0) return;

    const splitAmount = (parseFloat(amount) || pendingTx.amount) / (split.members.length + 1);
    const name = settings.billedFrom.name || 'User';
    const upiUrl = `upi://pay?pa=${settings.upiId.trim()}&pn=${encodeURIComponent(name)}&am=${splitAmount.toFixed(2)}&cu=INR`;

    QRCode.toDataURL(upiUrl, {
      width: 256,
      margin: 1.5,
      color: {
        dark: settings.accentColor || '#7c3aed',
        light: '#ffffff'
      }
    })
    .then((url) => {
      const img = document.getElementById('split-upi-qr-image') as HTMLImageElement;
      if (img) img.src = url;
    })
    .catch((err) => {
      console.error('Failed to generate split UPI QR Code:', err);
    });
  }, [amount, split, settings.upiId, pendingTx]);

  const handleDismiss = () => {
    if (!pendingTx) return;
    haptics.medium();
    updateTransaction(pendingTx.id, { status: 'ignored' });
  };

  useBackHandler(Boolean(pendingTx), () => {
    handleDismiss();
    return true;
  });

  if (!pendingTx) return null;

  const handleSaveUpiId = () => {
    if (!tempUpiId.trim()) return;
    const updated = { ...settings, upiId: tempUpiId.trim() };
    settingsService.save(updated);
    setSettings(updated);
    toast.success('Your UPI ID has been configured!');
  };

  const categories = categoryService.getVisible();

  const handleSave = () => {
    haptics.success();
    setIsSuccessAnimating(true);
    
    setTimeout(() => {
      const finalAmount = parseFloat(amount) || pendingTx.amount;
      
      const newExpense: Expense = {
        id: Math.random().toString(36).substring(2, 11),
        amount: finalAmount,
        vendor: vendor || pendingTx.merchant,
        category: category,
        date: new Date(pendingTx.timestamp || Date.now()).toISOString().split('T')[0],
        description: notes || pendingTx.rawText,
        status: 'approved',
        currency: 'INR',
        isReimbursement: false,
        paidBy: paidBy,
        split: split,
        type: pendingTx.type || 'debit',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any;

      onAddExpense(newExpense);
      updateTransaction(pendingTx.id, { status: 'completed', category, notes });
      setIsSuccessAnimating(false);
    }, 1100);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:px-4 bg-black/55 backdrop-blur-md overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 20 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full sm:max-w-[420px] rounded-t-[28px] sm:rounded-[28px] garage-glass shadow-xl overflow-hidden"
        >
          {/* Top Accent Strip */}
          <div className={cn(
            "h-1 w-full",
            isCredit ? "bg-success" : "bg-primary"
          )} />

          <div className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6 space-y-5 no-scrollbar">
            {/* Header Area */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-2xl border",
                  isCredit 
                    ? "bg-success/10 text-success border-success/25"
                    : "bg-primary/10 text-primary border-primary/25"
                )}>
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", isCredit ? "bg-success" : "bg-primary")} />
                    <h3 className={cn(
                      "text-xs font-semibold",
                      isCredit ? "text-success" : "text-primary"
                    )}>
                      {isCredit ? 'Detected credit' : 'Detected deduction'}
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    via {pendingTx.appName || 'Bank SMS Engine'}
                  </p>
                </div>
              </div>
              
              <button
                onClick={handleDismiss}
                className="h-9 w-9 rounded-full bg-surface-2 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-3 active:scale-95 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Configurable Amount UI Display */}
            <div className="relative py-5 px-4 bg-surface-2/70 border border-border rounded-2xl flex flex-col items-center justify-center">
              <span className="text-xs font-medium text-muted-foreground mb-1">
                {isCredit ? 'Amount credited' : 'Amount deducted'}
              </span>
              <div className="flex items-center justify-center w-full gap-1">
                <span className={cn("text-3xl font-semibold select-none", isCredit ? "text-success" : "text-primary")}>₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="text-4xl font-semibold tabular-nums text-foreground bg-transparent border-none outline-none focus:ring-0 focus:outline-none w-[180px] text-center p-0 tracking-tight"
                />
              </div>
            </div>

            {/* Merchant and Notes Inputs */}
            <div className="space-y-3">
              {/* Payee / Merchant */}
              <div className="relative bg-surface-2/60 border border-border rounded-2xl p-3 focus-within:border-primary transition-colors">
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Payee / merchant
                </label>
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    className="w-full bg-transparent border-none p-0 text-sm font-medium focus:ring-0 outline-none text-foreground placeholder:text-muted-foreground/50"
                    placeholder="e.g. Starbucks"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="relative bg-surface-2/60 border border-border rounded-2xl p-3 focus-within:border-primary transition-colors">
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Purpose / notes
                </label>
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-transparent border-none p-0 text-xs font-medium focus:ring-0 outline-none text-foreground placeholder:text-muted-foreground/50"
                    placeholder="Add notes"
                  />
                </div>
              </div>
            </div>

            {/* Category selection grid */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground block ml-0.5">
                Assign category
              </label>
              <div className="grid grid-cols-3 gap-2 max-h-[140px] overflow-y-auto pr-1 no-scrollbar">
                {categories.map((cat) => {
                  const isSelected = category === cat.label;
                  const Icon = iconMap[cat.iconName] || MoreHorizontal;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setCategory(cat.label);
                      }}
                      className={cn(
                        "px-3 py-2 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 border relative overflow-hidden active:scale-95",
                        isSelected
                          ? "bg-selected text-primary border-primary/40 font-semibold"
                          : "bg-surface-2/70 hover:bg-surface-3 text-muted-foreground border-border"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Split Bill Section */}
            <div className="bg-surface-2/60 border border-border rounded-2xl p-4">
              <SplitBillSection
                amount={parseFloat(amount) || pendingTx.amount}
                onSplitChange={setSplit}
                onPaidByChange={setPaidBy}
                initialSplit={split}
                initialPaidBy={paidBy}
              />
            </div>

            {/* UPI Split QR Code Generator Section */}
            {split && split.members && split.members.length > 0 && !isCredit && (
              <div className="bg-surface-2/60 border border-border rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <QrCode className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold text-primary">Quick split UPI QR</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-success tabular-nums">
                    ₹{((parseFloat(amount) || pendingTx.amount) / (split.members.length + 1)).toFixed(2)} each
                  </span>
                </div>

                {settings.upiId ? (
                  <div className="flex flex-col items-center justify-center p-4 bg-surface-1 rounded-xl border border-border">
                    <img 
                      id="split-upi-qr-image"
                      alt="UPI Split QR Code"
                      className="w-40 h-40 object-contain p-2 bg-white rounded-lg shadow-sm"
                    />

                    <div className="mt-3 text-center space-y-1">
                      <p className="text-xs text-muted-foreground">Scan with any UPI app to pay</p>
                      <p className="text-xs font-mono font-semibold text-foreground">{settings.upiId}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 p-3 rounded-xl bg-warning/10 border border-warning/25">
                    <p className="text-xs text-foreground font-medium">
                      Set up your UPI ID to generate dynamic payment QR codes for your friends.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="e.g. yourname@upi"
                        className="flex-1 bg-input-bg border border-border rounded-lg px-2.5 py-1.5 text-xs font-mono text-foreground outline-none focus:border-primary"
                        value={tempUpiId}
                        onChange={(e) => setTempUpiId(e.target.value)}
                      />
                      <Button
                        size="sm"
                        onClick={handleSaveUpiId}
                        className="h-8 text-xs font-medium"
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Raw SMS Payload */}
            <div className="p-3.5 bg-surface-2/60 border border-border rounded-2xl flex gap-2.5 items-start">
              <AlertCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-muted-foreground block mb-0.5">Raw SMS payload</span>
                <p className="text-[11px] text-muted-foreground leading-relaxed font-mono break-all line-clamp-2">
                  "{pendingTx.rawText}"
                </p>
              </div>
            </div>

            {/* Actions row */}
            <div className="flex gap-3 pt-1">
              <Button
                variant="outline"
                className="flex-1 h-12 text-xs font-medium border-border hover:bg-surface-2 text-muted-foreground rounded-2xl active:scale-95 transition-transform"
                onClick={handleDismiss}
              >
                Ignore
              </Button>
              <Button
                className={cn(
                  "flex-1 h-12 text-xs font-semibold text-white border-none rounded-2xl active:scale-95 transition-transform",
                  isCredit 
                    ? "bg-success hover:bg-success/90 text-success-foreground"
                    : "bg-primary hover:bg-primary-hover text-primary-foreground"
                )}
                onClick={handleSave}
              >
                <Check className="w-4 h-4 mr-1.5" />
                Approve log
              </Button>
            </div>
          </div>

          {/* Success Overlay Animation */}
          <AnimatePresence>
            {isSuccessAnimating && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-card/95 backdrop-blur-md rounded-[28px] overflow-hidden"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.1, 1] }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="relative flex items-center justify-center w-16 h-16 rounded-full bg-success text-success-foreground shadow-md"
                >
                  <Check className="w-8 h-8 stroke-[3]" />
                </motion.div>

                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="mt-4 text-sm font-semibold text-success"
                >
                  Transaction saved
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
