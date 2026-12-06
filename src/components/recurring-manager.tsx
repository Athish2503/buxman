import { useState } from 'react';
import { format } from 'date-fns';
import { RepeatIcon, Plus, Trash2, Play, Pause, ChevronRight, Clock } from 'lucide-react';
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
          onClick={() => setAdding((p) => !p)}
          className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>Add</span>
        </button>
      </div>

      {/* Add form */}
      {adding && (
        <div className="rounded-card border border-border bg-surface-1 p-4 space-y-3">
          <p className="text-xs font-medium text-muted-foreground">New recurring expense</p>

          <input
            placeholder="Vendor name"
            value={draft.vendor || ''}
            onChange={(e) => setDraft((p) => ({ ...p, vendor: e.target.value }))}
            className="w-full h-10 px-3 rounded-tile bg-surface-2 border border-border text-sm outline-none focus:border-primary"
          />

          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                ₹
              </span>
              <input
                type="number"
                placeholder="Amount"
                value={draft.amount || ''}
                onChange={(e) => setDraft((p) => ({ ...p, amount: Number(e.target.value) }))}
                className="w-full h-10 pl-7 pr-3 rounded-tile bg-surface-2 border border-border text-sm tabular-nums outline-none focus:border-primary"
              />
            </div>
            <select
              value={draft.frequency}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  frequency: e.target.value as RecurringExpense['frequency'],
                }))
              }
              className="h-10 px-3 rounded-tile bg-surface-2 border border-border text-sm outline-none focus:border-primary"
            >
              {Object.entries(FREQ_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <select
            value={draft.category || ''}
            onChange={(e) =>
              setDraft((p) => ({ ...p, category: e.target.value as ExpenseCategory }))
            }
            className="w-full h-10 px-3 rounded-tile bg-surface-2 border border-border text-sm outline-none focus:border-primary"
          >
            <option value="">Select category</option>
            {categoryService.getAll().map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Project code (optional)"
              value={draft.projectCode || ''}
              onChange={(e) => setDraft((p) => ({ ...p, projectCode: e.target.value }))}
              className="h-10 px-3 rounded-tile bg-surface-2 border border-border text-sm outline-none focus:border-primary font-mono"
            />
            <input
              type="date"
              value={draft.nextDue || ''}
              onChange={(e) => setDraft((p) => ({ ...p, nextDue: e.target.value }))}
              className="h-10 px-3 rounded-tile bg-surface-2 border border-border text-sm tabular-nums outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-tile bg-surface-2 border border-border">
            <div className="flex items-center gap-2">
              <RefreshCw
                className={cn(
                  'h-4 w-4',
                  draft.isReimbursement ? 'text-primary' : 'text-muted-foreground'
                )}
                strokeWidth={1.75}
              />
              <span className="text-xs font-medium text-foreground">Reimbursable</span>
            </div>
            <Switch
              checked={!!draft.isReimbursement}
              onCheckedChange={(checked) =>
                setDraft((p) => ({ ...p, isReimbursement: checked }))
              }
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="flex-1 h-10 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:bg-surface-2 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={addNew}
              className="flex-1 h-10 rounded-lg bg-primary text-primary-foreground text-sm font-medium active:scale-95 transition-transform"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {items.length === 0 && !adding && (
        <div className="text-center py-12 px-4 border border-dashed border-border rounded-card bg-surface-1">
          <RepeatIcon className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">No recurring expenses</p>
          <p className="text-xs text-muted-foreground mt-1">
            Add subscriptions, rent, or regular costs
          </p>
        </div>
      )}

      <div className="space-y-2">
        {items.map((r) => {
          const cat = categoryService.getById(r.category);
          const Icon = iconMap[cat.iconName] || RepeatIcon;
          const isDue = new Date(r.nextDue) <= new Date();
          return (
            <div
              key={r.id}
              className={cn(
                'rounded-card border p-4 flex items-center gap-3 transition-[background-color,border-color,opacity]',
                r.isActive
                  ? 'border-border bg-surface-1'
                  : 'border-border/60 bg-surface-2 opacity-60'
              )}
            >
              <div className="h-10 w-10 rounded-tile bg-surface-2 border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground truncate">{r.vendor}</p>
                  {isDue && r.isActive && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-warning/15 text-warning shrink-0">
                      Due
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground tabular-nums mt-0.5 truncate">
                  {formatCurrency(r.amount)} · {FREQ_LABELS[r.frequency]} · Next{' '}
                  {format(new Date(r.nextDue), 'dd MMM')}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {r.isActive && (
                  <button
                    type="button"
                    onClick={() => addNow(r)}
                    className="h-8 w-8 rounded-lg bg-primary-container text-primary-on-container flex items-center justify-center active:scale-95 transition-transform"
                    title="Add expense now"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggle(r)}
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
  );
}
