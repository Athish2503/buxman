import React, { Suspense } from 'react';
import { Expense, ExpenseStatus } from '@/types/expense';
import { MoneySubTab, MONEY_SUB_TABS, Tab } from '@/lib/nav-config';
import { Screen, SegmentedControl } from '@/components/ui/m';

const ExpensesModule = React.lazy(() =>
  import('@/components/dashboard/ExpensesModule').then((m) => ({ default: m.ExpensesModule }))
);
const IncomeModule = React.lazy(() =>
  import('@/components/dashboard/IncomeModule').then((m) => ({ default: m.IncomeModule }))
);
const ReimbursementsModule = React.lazy(() =>
  import('@/components/dashboard/ReimbursementsModule').then((m) => ({ default: m.ReimbursementsModule }))
);
const SplitsModule = React.lazy(() =>
  import('@/components/dashboard/SplitsModule').then((m) => ({ default: m.SplitsModule }))
);
const AnalyticsModule = React.lazy(() =>
  import('@/components/dashboard/AnalyticsModule').then((m) => ({ default: m.AnalyticsModule }))
);

interface MoneySpaceProps {
  activeSubTab: MoneySubTab;
  onSubTabChange: (tab: MoneySubTab) => void;
  expenses: Expense[];
  onAddExpense: (expense: Expense) => void;
  onUpdateExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: ExpenseStatus) => void;
  onNavigate: (tab: Tab) => void;
  onScrollDirection?: (dir: 'up' | 'down', y: number) => void;
}

export function MoneySpace({
  activeSubTab,
  onSubTabChange,
  expenses,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onDeleteAll,
  onBatchDelete,
  onBatchStatus,
  onNavigate,
  onScrollDirection,
}: MoneySpaceProps) {
  const [selectedCategoryFilter, setSelectedCategoryFilter] = React.useState<string | undefined>(undefined);

  return (
    <Screen
      title="Money"
      onScrollDirection={onScrollDirection}
      pinned={
        <SegmentedControl
          value={activeSubTab}
          onChange={onSubTabChange}
          options={MONEY_SUB_TABS.map((t) => ({ value: t.id, label: t.label }))}
        />
      }
    >
      <Suspense
        fallback={
          <div className="py-20 flex justify-center">
            <div className="h-6 w-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        }
      >
        {activeSubTab === 'expenses' && (
          <ExpensesModule
            expenses={expenses}
            initialCategoryFilter={selectedCategoryFilter}
            onAddExpense={onAddExpense}
            onUpdateExpense={onUpdateExpense}
            onDeleteExpense={onDeleteExpense}
            onDeleteAll={onDeleteAll}
            onBatchDelete={onBatchDelete}
            onBatchStatus={onBatchStatus}
          />
        )}
        {activeSubTab === 'income' && (
          <IncomeModule
            expenses={expenses}
            onAddExpense={onAddExpense}
            onUpdateExpense={onUpdateExpense}
            onDeleteExpense={onDeleteExpense}
            onDeleteAll={onDeleteAll}
            onBatchDelete={onBatchDelete}
            onBatchStatus={onBatchStatus}
          />
        )}
        {activeSubTab === 'claims' && (
          <ReimbursementsModule
            expenses={expenses}
            onAddExpense={onAddExpense}
            onUpdateExpense={onUpdateExpense}
            onDeleteExpense={onDeleteExpense}
            onDeleteAll={onDeleteAll}
            onBatchDelete={onBatchDelete}
            onBatchStatus={onBatchStatus}
          />
        )}
        {activeSubTab === 'splits' && <SplitsModule />}
        {activeSubTab === 'charts' && (
          <AnalyticsModule
            expenses={expenses}
            onNavigate={onNavigate}
            onSelectCategory={(catId) => {
              setSelectedCategoryFilter(catId);
              onSubTabChange('expenses');
            }}
          />
        )}
      </Suspense>
    </Screen>
  );
}
