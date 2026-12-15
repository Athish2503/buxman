import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Sparkles,
  TrendingDown,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import {
  subDays,
  subMonths,
  subYears,
  isSameMonth,
  isAfter,
} from 'date-fns';
import { Expense } from '@/types/expense';
import {
  formatCompactCurrency,
  formatCurrency,
  calculateUserShare,
  isDebitExpense,
  isCreditExpense,
} from '@/lib/utils';
import { categoryService } from '@/lib/category-service';
import {
  MonthlyBarChart,
  SpendingTrendChart,
  WeeklyHeatmap,
} from '@/components/analytics-charts';
import { localIntelligence } from '@/lib/intelligence';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { MonthlyWrappedModal } from '@/components/wrapped/MonthlyWrappedModal';
import {
  Card,
  StatTile,
  SegmentedControl,
  SectionHeader,
  EmptyState,
} from '@/components/ui/m';

interface AnalyticsModuleProps {
  expenses: Expense[];
  onNavigate: (tab: any) => void;
  onSelectCategory?: (categoryId: string) => void;
}

type PeriodFilter = 'W' | 'M' | '3M' | 'Y';

function filterByPeriod(expenses: Expense[], period: PeriodFilter): Expense[] {
  const now = new Date();
  switch (period) {
    case 'W':
      return expenses.filter((e) => isAfter(new Date(e.date), subDays(now, 7)));
    case 'M':
      return expenses.filter((e) => isSameMonth(new Date(e.date), now));
    case '3M':
      return expenses.filter((e) => isAfter(new Date(e.date), subMonths(now, 3)));
    case 'Y':
      return expenses.filter((e) => isAfter(new Date(e.date), subYears(now, 1)));
  }
}

function exportCSV(expenses: Expense[]) {
  const headers = ['Date', 'Vendor', 'Category', 'Amount', 'Status', 'Reimbursable'];
  const rows = expenses.map((e) => [
    e.date,
    e.vendor,
    e.category,
    e.amount.toFixed(2),
    e.status,
    e.isReimbursement ? 'Yes' : 'No',
  ]);
  const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `buxman-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function AnalyticsModule({ expenses, onNavigate, onSelectCategory }: AnalyticsModuleProps) {
  const [period, setPeriod] = useState<PeriodFilter>('M');
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);

  const debitExpenses = useMemo(() => expenses.filter(isDebitExpense), [expenses]);
  const filtered = useMemo(() => filterByPeriod(debitExpenses, period), [debitExpenses, period]);
  const periodIncome = useMemo(
    () =>
      filterByPeriod(expenses.filter(isCreditExpense), period).reduce(
        (s, e) => s + e.amount,
        0
      ),
    [expenses, period]
  );
  const forecast = useMemo(() => localIntelligence.forecastNextMonthSpending(), [debitExpenses]);

  const totalSpend = useMemo(
    () => filtered.reduce((s, e) => s + calculateUserShare(e), 0),
    [filtered]
  );

  const { thisMonthSpend, lastMonthSpend, momDelta, topCatInsight, categoryBars } = useMemo(() => {
    const now = new Date();
    const thisM = debitExpenses.filter((e) => isSameMonth(new Date(e.date), now));
    const lastM = debitExpenses.filter((e) => isSameMonth(new Date(e.date), subMonths(now, 1)));

    const currSum = thisM.reduce((s, e) => s + calculateUserShare(e), 0);
    const prevSum = lastM.reduce((s, e) => s + calculateUserShare(e), 0);
    const delta = prevSum > 0 ? Math.round(((currSum - prevSum) / prevSum) * 100) : 0;

    // Horizontal category bars on filtered
    const catMap: Record<string, number> = {};
    for (const e of filtered) {
      catMap[e.category] = (catMap[e.category] || 0) + calculateUserShare(e);
    }
    const maxCat = Math.max(...Object.values(catMap), 1);
    const bars = Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, amt]) => ({
        id,
        amt,
        pct: Math.round((amt / maxCat) * 100),
        cfg: categoryService.getById(id),
      }));

    // Category MoM insight
    let insight = 'Track spending across categories to unlock comparisons.';
    if (bars.length > 0) {
      const topId = bars[0].id;
      const currCat = thisM
        .filter((e) => e.category === topId)
        .reduce((s, e) => s + calculateUserShare(e), 0);
      const prevCat = lastM
        .filter((e) => e.category === topId)
        .reduce((s, e) => s + calculateUserShare(e), 0);
      if (prevCat > 0) {
        const diff = Math.round(((currCat - prevCat) / prevCat) * 100);
        const dir = diff <= 0 ? `${Math.abs(diff)}% less` : `${diff}% more`;
        insight = `You spent ${dir} on ${bars[0].cfg.label} than last month.`;
      } else {
        insight = `${bars[0].cfg.label} is your top category (${formatCompactCurrency(bars[0].amt)}).`;
      }
    }

    return {
      thisMonthSpend: currSum,
      lastMonthSpend: prevSum,
      momDelta: delta,
      topCatInsight: insight,
      categoryBars: bars,
    };
  }, [debitExpenses, filtered]);

  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        mascot
        message="Add a few expenses to unlock spending charts and insights."
        ctaLabel="Go to Expenses"
        onCta={() => onNavigate('expenses')}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Period Selector + Quick Actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 max-w-[240px]">
          <SegmentedControl<PeriodFilter>
            size="md"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'W', label: 'W' },
              { value: 'M', label: 'M' },
              { value: '3M', label: '3M' },
              { value: 'Y', label: 'Y' },
            ]}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              haptics.medium();
              audio.shimmer?.();
              setIsWrappedOpen(true);
            }}
            className="min-h-[44px] px-3.5 rounded-full bg-primary-container text-primary-on-container type-label font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
          >
            <Sparkles className="h-4 w-4" />
            <span>Wrapped</span>
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.light();
              exportCSV(filtered);
            }}
            aria-label="Export CSV"
            className="h-11 w-11 rounded-full bg-surface-2 text-foreground flex items-center justify-center active:scale-95 transition-transform"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Tiles */}
      <div className="grid grid-cols-2 gap-3">
        <StatTile
          label="Period spend"
          value={formatCompactCurrency(totalSpend)}
          icon={momDelta <= 0 ? TrendingDown : TrendingUp}
          tintColor={momDelta <= 0 ? '#36A66B' : '#E3A440'}
          delta={lastMonthSpend > 0 ? `${momDelta > 0 ? '+' : ''}${momDelta}%` : undefined}
          deltaTone={momDelta <= 0 ? 'positive' : 'negative'}
        />
        <StatTile
          label={periodIncome > 0 ? 'Period income' : 'Next mo forecast'}
          value={formatCompactCurrency(
            periodIncome > 0 ? periodIncome : forecast.predicted || thisMonthSpend
          )}
          icon={ArrowRight}
          tintColor={periodIncome > 0 ? '#36A66B' : '#5659E8'}
          onClick={periodIncome > 0 ? () => onNavigate('income') : undefined}
        />
      </div>

      {/* Spending Trend Chart */}
      <Card className="space-y-3">
        <SectionHeader title="Spending trend" />
        <SpendingTrendChart expenses={filtered} />
        <p className="type-label text-muted-foreground pt-1">
          {momDelta < 0
            ? `Down ${Math.abs(momDelta)}% compared to last month.`
            : momDelta > 0
            ? `Up ${momDelta}% compared to last month.`
            : 'Steady pace compared to last month.'}
        </p>
      </Card>

      {/* Category Comparison Horizontal Bars */}
      <Card className="space-y-4">
        <SectionHeader title="Category comparison" />
        {categoryBars.length === 0 ? (
          <p className="type-label text-muted-foreground">No expenses in this period.</p>
        ) : (
          <div className="space-y-3">
            {categoryBars.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  haptics.selection();
                  if (onSelectCategory) onSelectCategory(b.id);
                  else onNavigate('expenses');
                }}
                className="w-full text-left space-y-1.5 rounded-tile p-1.5 -mx-1.5 hover:bg-surface-2/60 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center justify-between type-label">
                  <span className="text-foreground font-medium truncate">
                    {b.cfg.label}
                  </span>
                  <span className="font-mono tabular-nums text-foreground font-semibold">
                    {formatCurrency(b.amt)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${b.pct}%`,
                      backgroundColor: b.cfg.gradientFrom,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        )}
        <p className="type-label text-muted-foreground pt-1">{topCatInsight}</p>
      </Card>

      {/* Monthly Comparison Bar Chart */}
      <Card className="space-y-3">
        <SectionHeader title="Monthly overview" />
        <MonthlyBarChart expenses={debitExpenses} />
        <p className="type-label text-muted-foreground pt-1">
          Tap any bar to inspect monthly totals.
        </p>
      </Card>

      {/* Weekly Activity Heatmap */}
      <Card className="space-y-3">
        <SectionHeader title="Weekly cadence" />
        <WeeklyHeatmap expenses={filtered} />
        <p className="type-label text-muted-foreground pt-1">
          Shows which days of the week carry the highest spend.
        </p>
      </Card>

      <MonthlyWrappedModal
        isOpen={isWrappedOpen}
        onClose={() => setIsWrappedOpen(false)}
      />
    </div>
  );
}
