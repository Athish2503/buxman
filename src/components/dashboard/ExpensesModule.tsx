import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Expense } from '@/types/expense';
import { ExpenseList } from '@/components/expense-list';
import { ReceiptWallet } from '@/components/receipt-wallet';
import { RecurringManager } from '@/components/recurring-manager';

interface ExpensesModuleProps {
  expenses: Expense[];
  onAddExpense: (e: Expense) => void;
  onUpdateExpense: (e: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: any) => void;
}

export function ExpensesModule({
  expenses,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onDeleteAll,
  onBatchDelete,
  onBatchStatus,
}: ExpensesModuleProps) {
  const [subTab, setSubTab] = useState<'all' | 'wallet'>('all');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-module-finance" />
            <h1 className="text-page-heading text-foreground">Expenses</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Personal daily spending and recurring entries</p>
        </div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('trigger-sms-scan'))}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-foreground text-xs font-medium transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.6} />
          <span>Sync SMS</span>
        </button>
      </div>

      <div className="flex bg-surface-2 p-1 rounded-lg border border-border w-full sm:w-fit">
        <button
          onClick={() => setSubTab('all')}
          className={cn(
            'flex-1 sm:flex-initial px-4 py-1.5 rounded-md text-xs font-medium transition-colors',
            subTab === 'all' ? 'bg-card text-foreground border border-border' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Log
        </button>
        <button
          onClick={() => setSubTab('wallet')}
          className={cn(
            'flex-1 sm:flex-initial px-4 py-1.5 rounded-md text-xs font-medium transition-colors',
            subTab === 'wallet' ? 'bg-card text-foreground border border-border' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Receipt wallet
        </button>
      </div>

      {subTab === 'all' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <RecurringManager onAddExpense={onAddExpense} />
          </div>
          <ExpenseList
            expenses={expenses}
            initialFilterType="personal"
            showTypeTabs={false}
            title="Personal expenses"
            onUpdateExpense={onUpdateExpense}
            onDeleteExpense={onDeleteExpense}
            onDeleteAll={onDeleteAll}
            onBatchDelete={onBatchDelete}
            onBatchStatus={onBatchStatus}
          />
        </div>
      )}

      {subTab === 'wallet' && (
        <div className="rounded-xl border border-border bg-card p-4">
          <ReceiptWallet expenses={expenses} onAddExpense={onAddExpense} />
        </div>
      )}
    </div>
  );
}
