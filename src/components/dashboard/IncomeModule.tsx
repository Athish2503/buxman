import { useMemo, useState } from 'react';
import { isSameMonth } from 'date-fns';
import { ArrowDownLeft, FileUp, Plus, TrendingUp } from 'lucide-react';
import { Expense, ExpenseStatus } from '@/types/expense';
import { ExpenseList } from '@/components/expense-list';
import { ExpenseForm } from '@/components/expense-form';
import { PdfStatementImportSheet } from '@/components/pdf-statement-import-sheet';
import { settingsService } from '@/lib/settings';
import { formatCompactCurrency, isCreditExpense } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { StatTile } from '@/components/ui/m';

interface IncomeModuleProps {
  expenses: Expense[];
  onAddExpense: (e: Expense) => void;
  onUpdateExpense: (e: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: ExpenseStatus) => void;
}

export function IncomeModule({
  expenses,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onDeleteAll,
  onBatchDelete,
  onBatchStatus,
}: IncomeModuleProps) {
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [addIncomeOpen, setAddIncomeOpen] = useState(false);

  const currency = settingsService.get().currency || 'INR';

  const { thisMonthIncome, allTimeIncome, creditCount } = useMemo(() => {
    const now = new Date();
    const credits = expenses.filter(isCreditExpense);
    const monthSum = credits
      .filter((e) => isSameMonth(new Date(e.date), now))
      .reduce((s, e) => s + e.amount, 0);
    const totalSum = credits.reduce((s, e) => s + e.amount, 0);
    return {
      thisMonthIncome: monthSum,
      allTimeIncome: totalSum,
      creditCount: credits.length,
    };
  }, [expenses]);

  return (
    <div className="space-y-4">
      {/* Header Row with Import PDF & Add Income */}
      <div className="flex items-center justify-between gap-2">
        <p className="type-label text-muted-foreground truncate">
          Credits, refunds &amp; income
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
              setAddIncomeOpen(true);
            }}
            className="h-10 px-3.5 rounded-full bg-success/15 text-success type-label font-medium flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Income Summary Tiles */}
      <div className="grid grid-cols-2 gap-3">
        <StatTile
          label="This month"
          value={formatCompactCurrency(thisMonthIncome, currency)}
          icon={ArrowDownLeft}
          tintColor="#36A66B"
        />
        <StatTile
          label={`All credits (${creditCount})`}
          value={formatCompactCurrency(allTimeIncome, currency)}
          icon={TrendingUp}
          tintColor="#39AFA1"
        />
      </div>

      {/* Credits Ledger */}
      <ExpenseList
        expenses={expenses}
        flowFilter="credit"
        showTypeTabs={false}
        onUpdateExpense={onUpdateExpense}
        onDeleteExpense={onDeleteExpense}
        onDeleteAll={onDeleteAll}
        onBatchDelete={onBatchDelete}
        onBatchStatus={onBatchStatus}
        emptyActionLabel="Import PDF"
        onEmptyAction={() => setPdfImportOpen(true)}
      />

      {/* Add Income Form (pre-set to credit) */}
      <ExpenseForm
        open={addIncomeOpen}
        onOpenChange={setAddIncomeOpen}
        defaultType="credit"
        onSubmit={onAddExpense}
        trigger={null}
      />

      {/* Statement PDF Import Sheet */}
      <PdfStatementImportSheet
        open={pdfImportOpen}
        onOpenChange={setPdfImportOpen}
        existingExpenses={expenses}
      />
    </div>
  );
}
