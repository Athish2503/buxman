import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, X, ArrowRight, Wallet, Tag, FileText, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { haptics } from '@/lib/haptics';
import { formatCurrency, cn } from '@/lib/utils';
import { ExpenseCategory } from '@/types/expense';
import { categoryService } from '@/lib/category-service';
import { smsParser } from '@/lib/sms-parser';
import { storageService } from '@/lib/storage';
import { useTransactionStore } from '@/lib/useTransactionStore';
import { accountBalanceService } from '@/lib/account-balance-service';

interface SMSExpenseNudgeProps {
  onAdd: (expense: any) => void;
}

export function SMSExpenseNudge({ onAdd }: SMSExpenseNudgeProps) {
  const [detected, setDetected] = useState<any>(null);
  const [category, setCategory] = useState<ExpenseCategory>('other');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const handleTransaction = (e: any) => {
      const body = e.detail?.body || e;
      if (typeof body !== 'string') return;
      
      const parsed = smsParser.parse(body);
      if (body) {
        accountBalanceService.recordFromText(body);
      }
      const isVerification = body.toLowerCase().includes('mandate') || body.toLowerCase().includes('verification') || body.toLowerCase().includes('penny drop');
      if (parsed && parsed.amount > 1.0 && !isVerification) {
        const nowMs = Date.now();
        const alreadySaved = storageService.getExpenses().some((exp) => {
          if (Math.abs(exp.amount - parsed.amount) > 1) return false;
          const createdMs = exp.createdAt ? new Date(exp.createdAt).getTime() : 0;
          return !isNaN(createdMs) && Math.abs(nowMs - createdMs) < 300_000;
        });
        const alreadyHandledInQueue = useTransactionStore.getState().transactions.some(
          (t) => t.status !== 'pending' && Math.abs(t.amount - parsed.amount) <= 1 && Math.abs(nowMs - t.timestamp) < 300_000
        );
        if (alreadySaved || alreadyHandledInQueue) {
          return;
        }
        setDetected(parsed);
        haptics.heavy();
      }
    };

    // Check for pending transaction on mount (Cold start)
    const checkPending = () => {
      if ((window as any).NativeBridge?.getPendingTransaction) {
        const pending = (window as any).NativeBridge.getPendingTransaction();
        if (pending) {
          console.log('[SMSNudge] Found pending transaction on mount');
          handleTransaction({ detail: { body: pending } });
        }
      }
    };

    // Run check after a short delay to ensure bridge is ready
    const timer = setTimeout(checkPending, 1000);

    window.addEventListener('simulate-sms', handleTransaction);
    window.addEventListener('notification-transaction', handleTransaction);
    
    return () => {
      clearTimeout(timer);
      window.removeEventListener('simulate-sms', handleTransaction);
      window.removeEventListener('notification-transaction', handleTransaction);
    };
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    haptics.success();
    
    const expense = {
      id: crypto.randomUUID(),
      ...detected,
      category,
      description: notes,
      status: 'pending',
      isReimbursement: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onAdd(expense);
    
    setTimeout(() => {
      setDetected(null);
      setIsSaving(false);
      setNotes('');
    }, 500);
  };

  return (
    <AnimatePresence>
      {detected && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="w-full mb-4 bg-surface-1 rounded-card shadow-xs dark:shadow-none border border-primary/20 overflow-hidden"
        >
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center">
                    <Bell className="h-4 w-4 text-primary" />
                  </div>
                  <span className="text-xs font-semibold text-primary">Transaction detected</span>
                </div>
                <button onClick={() => setDetected(null)} className="p-1.5 hover:bg-surface-3 rounded-full transition-colors">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">{formatCurrency(detected.amount)}</h3>
                <p className="text-sm text-muted-foreground flex items-center gap-1.5 font-medium">
                  <Wallet className="h-3.5 w-3.5" />
                  {detected.vendor}
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground ml-0.5 flex items-center gap-1.5">
                    <Tag className="h-3 w-3" /> Category
                  </label>
                  <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
                    {categoryService.getAll().map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => { setCategory(cat.id as ExpenseCategory); haptics.selection(); }}
                        className={cn(
                          "flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border",
                          category === cat.id 
                            ? "bg-primary text-primary-foreground border-primary" 
                            : "bg-surface-2/80 border-border text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground ml-0.5 flex items-center gap-1.5">
                    <FileText className="h-3 w-3" /> Notes
                  </label>
                  <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="What was this for?"
                    className="h-10 bg-input-bg border-border rounded-xl text-sm"
                  />
                </div>
              </div>

              <Button
                onClick={handleSave}
                disabled={isSaving}
                className="w-full h-11 rounded-2xl bg-primary hover:bg-primary-hover text-primary-foreground font-medium relative overflow-hidden group active:scale-[0.98] transition-transform"
              >
                {isSaving ? (
                  <Check className="h-5 w-5 animate-scale-in" />
                ) : (
                  <span className="flex items-center gap-2">
                    Add to Expenses <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                )}
              </Button>
            </div>
          </motion.div>
      )}
    </AnimatePresence>
  );
}
