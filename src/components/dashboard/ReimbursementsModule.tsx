import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Expense } from '@/types/expense';
import { ExpenseList } from '@/components/expense-list';
import { ReceiptWallet } from '@/components/receipt-wallet';
import { SentReportsList } from '@/components/sent-reports-list';

interface ReimbursementsModuleProps {
  expenses: Expense[];
  onAddExpense: (e: Expense) => void;
  onUpdateExpense: (e: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: any) => void;
}

export function ReimbursementsModule({
  expenses,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onDeleteAll,
  onBatchDelete,
  onBatchStatus,
}: ReimbursementsModuleProps) {
  const [subTab, setSubTab] = useState<'all' | 'wallet' | 'sent'>('all');

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-module-finance" />
          <h1 className="text-page-heading text-foreground">Claims</h1>
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">Work expenses, pending claims, and sent reports</p>
      </div>

      <div className="flex bg-surface-2 p-1 rounded-[12px] border border-border w-full sm:w-fit">
        <button
          onClick={() => setSubTab('all')}
          className={cn(
            'flex-1 sm:flex-initial px-4 py-1.5 rounded-[9px] text-xs font-medium transition-[color,background-color,box-shadow] duration-[180ms]',
            subTab === 'all' ? 'bg-card text-primary font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Log
        </button>
        <button
          onClick={() => setSubTab('wallet')}
          className={cn(
            'flex-1 sm:flex-initial px-4 py-1.5 rounded-[9px] text-xs font-medium transition-[color,background-color,box-shadow] duration-[180ms]',
            subTab === 'wallet' ? 'bg-card text-primary font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Receipt wallet
        </button>
        <button
          onClick={() => setSubTab('sent')}
          className={cn(
            'flex-1 sm:flex-initial px-4 py-1.5 rounded-[9px] text-xs font-medium transition-[color,background-color,box-shadow] duration-[180ms]',
            subTab === 'sent' ? 'bg-card text-primary font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Sent reports
        </button>
      </div>

      {subTab === 'all' && (
        <ExpenseList
          expenses={expenses}
          initialFilterType="reimbursable"
          showTypeTabs={false}
          title="Reimbursements"
          onUpdateExpense={onUpdateExpense}
          onDeleteExpense={onDeleteExpense}
          onDeleteAll={onDeleteAll}
          onBatchDelete={onBatchDelete}
          onBatchStatus={onBatchStatus}
        />
      )}

      {subTab === 'wallet' && (
        <div className="rounded-[20px] border border-border bg-card p-4 sm:p-5 shadow-sm">
          <ReceiptWallet expenses={expenses} onAddExpense={onAddExpense} />
        </div>
      )}

      {subTab === 'sent' && <SentReportsList expenses={expenses} />}
    </div>
  );
}
