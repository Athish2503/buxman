import { useState } from 'react';
import { RotateCcw, Camera, Repeat, ChevronRight } from 'lucide-react';
import { Expense } from '@/types/expense';
import { ExpenseList } from '@/components/expense-list';
import { ReceiptWallet } from '@/components/receipt-wallet';
import { RecurringManager } from '@/components/recurring-manager';
import { haptics } from '@/lib/haptics';
import { Card, FullScreenSheet } from '@/components/ui/m';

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
  const [walletOpen, setWalletOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);

  return (
    <div className="space-y-5">
      {/* Header Row with Sync SMS tonal button */}
      <div className="flex items-center justify-between gap-3">
        <p className="type-label text-muted-foreground">
          Daily spending &amp; personal ledger
        </p>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            window.dispatchEvent(new Event('trigger-sms-scan'));
          }}
          className="min-h-[40px] px-3.5 rounded-full bg-primary-container text-primary-on-container type-label font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Sync SMS</span>
        </button>
      </div>

      {/* Two Compact Entry Cards: Receipt Wallet & Recurring */}
      <div className="grid grid-cols-2 gap-3">
        <Card
          interactive
          padding="sm"
          onClick={() => {
            haptics.selection();
            setWalletOpen(true);
          }}
          className="flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
              <Camera className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="type-label font-semibold text-foreground truncate">
                Wallet
              </p>
              <p className="type-micro text-muted-foreground truncate">Receipts</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-subtle-foreground shrink-0" />
        </Card>

        <Card
          interactive
          padding="sm"
          onClick={() => {
            haptics.selection();
            setRecurringOpen(true);
          }}
          className="flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 rounded-tile flex items-center justify-center shrink-0"
              style={{ backgroundColor: '#39AFA11F', color: '#39AFA1' }}
            >
              <Repeat className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="type-label font-semibold text-foreground truncate">
                Recurring
              </p>
              <p className="type-micro text-muted-foreground truncate">Bills &amp; subs</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-subtle-foreground shrink-0" />
        </Card>
      </div>

      {/* Personal Expense Ledger */}
      <ExpenseList
        expenses={expenses}
        initialFilterType="personal"
        showTypeTabs={false}
        onUpdateExpense={onUpdateExpense}
        onDeleteExpense={onDeleteExpense}
        onDeleteAll={onDeleteAll}
        onBatchDelete={onBatchDelete}
        onBatchStatus={onBatchStatus}
      />

      {/* Receipt Wallet FullScreenSheet */}
      <FullScreenSheet
        open={walletOpen}
        onOpenChange={setWalletOpen}
        navigationStyle="back"
        title="Receipt Wallet"
        subtitle="Scan & convert receipts"
      >
        <ReceiptWallet expenses={expenses} onAddExpense={onAddExpense} />
      </FullScreenSheet>

      {/* Recurring Manager FullScreenSheet */}
      <FullScreenSheet
        open={recurringOpen}
        onOpenChange={setRecurringOpen}
        navigationStyle="back"
        title="Recurring Bills"
        subtitle="Subscriptions & auto-entries"
      >
        <RecurringManager onAddExpense={onAddExpense} />
      </FullScreenSheet>
    </div>
  );
}
