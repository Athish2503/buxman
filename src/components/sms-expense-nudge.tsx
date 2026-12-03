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
      const isVerification = body.toLowerCase().includes('mandate') || body.toLowerCase().includes('verification') || body.toLowerCase().includes('penny drop');
      if (parsed && parsed.amount > 1.0 && !isVerification) {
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
        <div className="fixed inset-x-4 top-10 z-[100] flex justify-center pointer-events-none">
          <motion.div
            initial={{ y: -80, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -80, opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-sm garage-glass shadow-xl rounded-[24px] overflow-hidden pointer-events-auto"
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
        </div>
      )}
    </AnimatePresence>
  );
}
