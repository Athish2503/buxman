import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { RepeatIcon, Plus, Trash2, Play, Pause, ChevronRight, Clock, CalendarDays } from 'lucide-react';
import { Card, Sheet, FormField, MobileInput, ChipRow } from '@/components/ui/m';
import { settingsService } from '@/lib/settings';
import { RecurringExpense } from '@/types/recurring';
import { Expense, ExpenseCategory } from '@/types/expense';
import { recurringService } from '@/lib/recurring';
import { categoryService, iconMap } from '@/lib/category-service';
import { haptics } from '@/lib/haptics';
import { formatCurrency, cn } from '@/lib/utils';
import { toast } from '@/lib/toast';
import { Switch } from '@/components/ui/switch';
import { RefreshCw } from 'lucide-react';

interface RecurringManagerProps {
  onAddExpense: (e: Expense) => void;
}

const FREQ_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' };

export function RecurringManager({ onAddExpense }: RecurringManagerProps) {
  const [items, setItems] = useState<RecurringExpense[]>(() => recurringService.getAll());
  const [adding, setAdding] = useState(false);

  const monthlyCommitted = useMemo(() => {
    return items
      .filter((i) => i.isActive)
      .reduce((sum, i) => {
        if (i.frequency === 'daily') return sum + i.amount * 30;
        if (i.frequency === 'weekly') return sum + i.amount * 4.33;
        if (i.frequency === 'quarterly') return sum + i.amount / 3;
        return sum + i.amount;
      }, 0);
  }, [items]);

  const totalBudget = useMemo(() => {
    const budgets = settingsService.get().budgets || [];
    return budgets.reduce((s, b) => s + (b.limit || 0), 0);
  }, []);

  const upcomingSorted = useMemo(() => {
    return [...items].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return new Date(a.nextDue).getTime() - new Date(b.nextDue).getTime();
    });
  }, [items]);
  const [draft, setDraft] = useState<Partial<RecurringExpense>>({
    frequency: 'monthly',
    isActive: true,
    nextDue: format(new Date(), 'yyyy-MM-dd'),
  });

  const reload = () => setItems(recurringService.getAll());

  const addNew = () => {
    if (!draft.vendor || !draft.amount || !draft.category) {
      toast.error('Fill in vendor, amount and category');
      return;
    }
    const rec: RecurringExpense = {
      id: crypto.randomUUID(),
      name: draft.name || draft.vendor!,
      vendor: draft.vendor!,
      category: draft.category as ExpenseCategory,
      amount: Number(draft.amount),
      description: draft.description,
      projectCode: draft.projectCode,
      frequency: draft.frequency as RecurringExpense['frequency'],
      nextDue: draft.nextDue || format(new Date(), 'yyyy-MM-dd'),
      isActive: true,
      isReimbursement: draft.isReimbursement || false,
      createdAt: new Date().toISOString(),
    };
    recurringService.add(rec);
    reload();
    setAdding(false);
    setDraft({ frequency: 'monthly', isActive: true, nextDue: format(new Date(), 'yyyy-MM-dd') });
    haptics.success();
    toast.success('Recurring expense added');
  };

  const addNow = (r: RecurringExpense) => {
    const expense: Expense = {
      id: crypto.randomUUID(),
      vendor: r.vendor,
      category: r.category,
      amount: r.amount,
      date: format(new Date(), 'yyyy-MM-dd'),
      description: r.description || '',
      status: 'pending',
      currency: 'INR',
      tags: r.tags,
      projectCode: r.projectCode,
      isReimbursement: r.isReimbursement || false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onAddExpense(expense);
    recurringService.markAdded(r.id);
    reload();
    haptics.success();
    toast.success(`Added "${r.vendor}" expense`);
  };

  const toggle = (r: RecurringExpense) => {
    recurringService.update(r.id, { isActive: !r.isActive });
    reload();
    haptics.light();
  };

  const remove = (id: string) => {
    recurringService.remove(id);
    reload();
    haptics.heavy();
    toast.success('Removed recurring expense');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="type-title-s text-foreground">Recurring</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Auto-fill expenses on schedule
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setAdding(true);
          }}
          className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>Add</span>
        </button>
      </div>

      {/* Empty State */}
      {items.length === 0 && (
        <div className="text-center py-12 px-4 border border-dashed border-border rounded-card bg-surface-1">
          <RepeatIcon className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">No recurring expenses</p>
          <p className="text-xs text-muted-foreground mt-1">
            Add subscriptions, rent, or regular costs
          </p>
        </div>
      )}

      {/* Unified Calendar & Cashflow View */}
      {items.length > 0 && (
        <div className="space-y-3">
          <Card tonal="surface-2" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label text-muted-foreground flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-primary" />
                Est. monthly recurring
              </span>
              <span className="type-title-s font-mono tabular-nums text-foreground">
                {formatCurrency(Math.round(monthlyCommitted))}
              </span>
            </div>
            {totalBudget > 0 && (
              <>
                <div className="h-2 w-full rounded-full bg-surface-3 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((monthlyCommitted / totalBudget) * 100))}%`,
                    }}
                  />
                </div>
                <p className="type-micro text-muted-foreground">
                  {Math.round((monthlyCommitted / totalBudget) * 100)}% of your{' '}
                  {formatCurrency(totalBudget)} total budget
                </p>
              </>
            )}
          </Card>

          <div className="space-y-2">
            {upcomingSorted.map((r) => {
              const daysLeft = Math.ceil(
                (new Date(r.nextDue).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
              );
              const isOverdue = daysLeft < 0;
              const isTodayDue = daysLeft === 0;
              return (
                <div
                  key={r.id}
                  className={cn(
                    'flex items-center justify-between gap-2.5 rounded-tile border px-3.5 py-3 transition-[background-color,border-color,opacity]',
                    r.isActive
                      ? 'border-border bg-surface-1'
                      : 'border-border/60 bg-surface-2 opacity-60'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'h-10 w-10 rounded-tile flex flex-col items-center justify-center shrink-0 leading-none',
                        r.isActive
                          ? 'bg-primary-container text-primary-on-container'
                          : 'bg-surface-3 text-muted-foreground'
                      )}
                    >
                      <span className="text-[9px] font-bold uppercase">
                        {format(new Date(r.nextDue), 'MMM')}
                      </span>
                      <span className="text-sm font-mono font-bold">
                        {format(new Date(r.nextDue), 'd')}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="type-label font-semibold text-foreground truncate">{r.vendor}</p>
                      <p
                        className={cn(
                          'type-micro truncate',
                          !r.isActive
                            ? 'text-muted-foreground'
                            : isOverdue
                            ? 'text-destructive'
                            : isTodayDue
                            ? 'text-warning'
                            : 'text-muted-foreground'
                        )}
                      >
                        {!r.isActive
                          ? 'Paused'
                          : isOverdue
                          ? `${Math.abs(daysLeft)}d overdue`
                          : isTodayDue
                          ? 'Due today'
                          : `In ${daysLeft}d`}{' '}
                        · {FREQ_LABELS[r.frequency]}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="type-label font-mono tabular-nums font-semibold text-foreground mr-1">
                      {formatCurrency(r.amount)}
                    </span>
                    {r.isActive && (
                      <button
                        type="button"
                        onClick={() => addNow(r)}
                        className="h-8 px-2.5 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold active:scale-95 transition-transform"
                      >
                        Log
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggle(r)}
                      aria-label={r.isActive ? 'Pause recurring bill' : 'Resume recurring bill'}
                      className="h-8 w-8 rounded-lg bg-surface-2 text-muted-foreground hover:text-foreground flex items-center justify-center active:scale-95 transition-[transform,color]"
                    >
                      {r.isActive ? (
                        <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(r.id)}
                      aria-label="Delete recurring bill"
                      className="h-8 w-8 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center active:scale-95 transition-transform"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Add Recurring Bottom Sheet */}
      <Sheet
        open={adding}
        onOpenChange={setAdding}
        title="New recurring bill"
        subtitle="Auto-fill subscriptions, EMIs, or regular costs"
        footer={
          <button
            type="button"
            onClick={addNew}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold active:scale-[0.99] transition-transform"
          >
            Save recurring bill
          </button>
        }
      >
        <div className="space-y-4 py-1">
          <FormField label="Vendor / Name" htmlFor="rec-vendor" required>
            <MobileInput
              id="rec-vendor"
              placeholder="e.g. Netflix, Rent, Internet"
              value={draft.vendor || ''}
              onChange={(e) => setDraft((p) => ({ ...p, vendor: e.target.value }))}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Amount" htmlFor="rec-amount" required>
              <MobileInput
                id="rec-amount"
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={draft.amount || ''}
                onChange={(e) => setDraft((p) => ({ ...p, amount: Number(e.target.value) }))}
              />
            </FormField>
            <FormField label="Next due date" htmlFor="rec-date">
              <MobileInput
                id="rec-date"
                type="date"
                value={draft.nextDue || ''}
                onChange={(e) => setDraft((p) => ({ ...p, nextDue: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">Frequency</span>
            <ChipRow
              value={draft.frequency || 'monthly'}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  frequency: v as RecurringExpense['frequency'],
                }))
              }
              options={Object.entries(FREQ_LABELS).map(([k, v]) => ({ value: k, label: v }))}
            />
          </div>

          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">
              Category <span className="text-destructive">*</span>
            </span>
            <ChipRow
              value={draft.category || ''}
              onChange={(val) =>
                setDraft((p) => ({ ...p, category: val as ExpenseCategory }))
              }
              options={categoryService.getVisible().map((cat) => ({
                value: cat.id,
                label: cat.label.split(' ')[0],
                icon: iconMap[cat.iconName] || RepeatIcon,
                tintColor: cat.gradientFrom,
              }))}
            />
          </div>

          <FormField label="Project code (optional)" htmlFor="rec-proj">
            <MobileInput
              id="rec-proj"
              placeholder="e.g. OPS-2026"
              value={draft.projectCode || ''}
              onChange={(e) => setDraft((p) => ({ ...p, projectCode: e.target.value }))}
            />
          </FormField>

          <div className="flex items-center justify-between p-3.5 rounded-tile bg-surface-2">
            <div className="flex items-center gap-2.5">
              <RefreshCw
                className={cn(
                  'h-4 w-4',
                  draft.isReimbursement ? 'text-primary' : 'text-muted-foreground'
                )}
                strokeWidth={1.75}
              />
              <div>
                <p className="type-label font-medium text-foreground">Reimbursable</p>
                <p className="type-micro text-muted-foreground">Flag logged expenses as claims</p>
              </div>
            </div>
            <Switch
              checked={!!draft.isReimbursement}
              onCheckedChange={(checked) =>
                setDraft((p) => ({ ...p, isReimbursement: checked }))
              }
            />
          </div>
        </div>
      </Sheet>
    </div>
  );
}
