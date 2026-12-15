import { useState, useEffect } from 'react';
import { RotateCcw, Camera, Repeat, ChevronRight, FileUp } from 'lucide-react';
import { Expense, ExpenseStatus } from '@/types/expense';
import { ExpenseList } from '@/components/expense-list';
import { ReceiptWallet } from '@/components/receipt-wallet';
import { RecurringManager } from '@/components/recurring-manager';
import { PdfStatementImportSheet } from '@/components/pdf-statement-import-sheet';
import { haptics } from '@/lib/haptics';
import { Card, FullScreenSheet } from '@/components/ui/m';
import { walletService } from '@/lib/modules-storage';

interface ExpensesModuleProps {
  expenses: Expense[];
  initialCategoryFilter?: string;
  onAddExpense: (e: Expense) => void;
  onUpdateExpense: (e: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: ExpenseStatus) => void;
}

export function ExpensesModule({
  expenses,
  initialCategoryFilter,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onDeleteAll,
  onBatchDelete,
  onBatchStatus,
}: ExpensesModuleProps) {
  const [walletOpen, setWalletOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [walletCount, setWalletCount] = useState(() => walletService.getReceipts().length);

  useEffect(() => {
    const syncWalletCount = () => setWalletCount(walletService.getReceipts().length);
    window.addEventListener('wallet-updated', syncWalletCount);
    window.addEventListener('storage-hydrated', syncWalletCount);
    return () => {
      window.removeEventListener('wallet-updated', syncWalletCount);
      window.removeEventListener('storage-hydrated', syncWalletCount);
    };
  }, []);

  return (
    <div className="space-y-4">
      {/* Header Row with Import PDF & Sync SMS tonal buttons */}
      <div className="flex items-center justify-between gap-2">
        <p className="type-label text-muted-foreground truncate">
          Daily spending ledger
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              setPdfImportOpen(true);
            }}
            className="h-10 px-3.5 rounded-full bg-surface-2 text-foreground type-label font-medium flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
          >
            <FileUp className="w-3.5 h-3.5 text-primary" strokeWidth={1.75} />
            <span>Import PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              window.dispatchEvent(new Event('trigger-sms-scan'));
            }}
            className="h-10 px-3.5 rounded-full bg-primary-container text-primary-on-container type-label font-medium flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Sync SMS</span>
          </button>
        </div>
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
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
              <Camera className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="type-label font-medium text-foreground truncate">
                Wallet
              </p>
              <p className="type-micro text-muted-foreground tabular-nums truncate">
                {walletCount > 0 ? `${walletCount} pending` : 'No snaps'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-subtle-foreground shrink-0" strokeWidth={1.75} />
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
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-tile bg-surface-3 text-muted-foreground flex items-center justify-center shrink-0">
              <Repeat className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="type-label font-medium text-foreground truncate">
                Recurring
              </p>
              <p className="type-micro text-muted-foreground truncate">Bills and subs</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-subtle-foreground shrink-0" strokeWidth={1.75} />
        </Card>
      </div>

      {/* Personal Expense Ledger (Debits only; Credits live in Income tab) */}
      <ExpenseList
        expenses={expenses}
        initialFilterType="personal"
        initialCategoryFilter={initialCategoryFilter}
        flowFilter="debit"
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

      {/* Statement PDF Batch Import Sheet */}
      <PdfStatementImportSheet
        open={pdfImportOpen}
        onOpenChange={setPdfImportOpen}
        existingExpenses={expenses}
      />
    </div>
  );
}
