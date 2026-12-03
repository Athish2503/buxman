import { useMemo, useState } from 'react';
import {
  BarChart3, Tag, Briefcase, TrendingUp, TrendingDown, CheckCircle2,
  ArrowRight, Sparkles, Download, Calendar, Flame, Grid3x3, LayoutGrid,
  ChevronRight
} from 'lucide-react';
import { subMonths, startOfMonth, isSameMonth, startOfWeek, endOfWeek, isWithinInterval, subDays, subYears, isAfter } from 'date-fns';
import { Expense } from '@/types/expense';
import { formatCompactCurrency, calculateUserShare } from '@/lib/utils';
import { StatCard } from '@/components/stat-card';
import {
  MonthlyBarChart,
  CategoryBreakdownChart,
  SpendingTrendChart,
  CategoryMonthMatrix,
  WeeklyHeatmap,
  MonthlyCalendarHeatmap,
} from '@/components/analytics-charts';
import { localIntelligence } from '@/lib/intelligence';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { MonthlyWrappedModal } from '@/components/wrapped/MonthlyWrappedModal';

interface AnalyticsModuleProps {
  expenses: Expense[];
  onNavigate: (tab: any) => void;
}

type TimeFilter = 'week' | 'month' | '3m' | '6m' | '1y' | 'all';

const TIME_FILTERS: { id: TimeFilter; label: string }[] = [
  { id: 'week',  label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: '3m',    label: '3M' },
  { id: '6m',    label: '6M' },
  { id: '1y',    label: '1Y' },
  { id: 'all',   label: 'All' },
];

function filterExpenses(expenses: Expense[], filter: TimeFilter): Expense[] {
  const now = new Date();
  switch (filter) {
    case 'week': {
      const start = startOfWeek(now, { weekStartsOn: 1 });
      return expenses.filter(e => isAfter(new Date(e.date), start));
    }
    case 'month':
      return expenses.filter(e => isSameMonth(new Date(e.date), now));
    case '3m':
      return expenses.filter(e => isAfter(new Date(e.date), subMonths(now, 3)));
    case '6m':
      return expenses.filter(e => isAfter(new Date(e.date), subMonths(now, 6)));
    case '1y':
      return expenses.filter(e => isAfter(new Date(e.date), subYears(now, 1)));
    case 'all':
    default:
      return expenses;
  }
}

function exportCSV(expenses: Expense[]) {
  const headers = ['Date', 'Vendor', 'Category', 'Amount', 'Status', 'Reimbursable'];
  const rows = expenses.map(e => [
    e.date, e.vendor, e.category, e.amount.toFixed(2), e.status, e.isReimbursement ? 'Yes' : 'No'
  ]);
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `buxman-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ─── Section Card ──────────────────────────────────────────────── */
function ChartCard({ title, subtitle, icon: Icon, children, className }: {
  title: string;
  subtitle?: string;
  icon?: any;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            {Icon && <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />}
            <h3 className="text-sm font-medium text-foreground">{title}</h3>
          </div>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

/* ─── Main Module ──────────────────────────────────────────────── */
export function AnalyticsModule({ expenses, onNavigate }: AnalyticsModuleProps) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('6m');
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);
  const filteredExpenses = useMemo(() => filterExpenses(expenses, timeFilter), [expenses, timeFilter]);

  const forecast = useMemo(() => localIntelligence.forecastNextMonthSpending(), [expenses]);

  // KPI computations on filtered set
  const totalSpend = useMemo(() => filteredExpenses.reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const personalAmount = useMemo(() => filteredExpenses.filter(e => !e.isReimbursement).reduce((s, e) => s + e.amount, 0), [filteredExpenses]);
  const reimbursableAmount = useMemo(() => filteredExpenses.filter(e => e.isReimbursement).reduce((s, e) => s + e.amount, 0), [filteredExpenses]);
  const pendingAmount = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'pending').reduce((s, e) => s + e.amount, 0), [filteredExpenses]);
  const reimbursedAmount = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'reimbursed').reduce((s, e) => s + e.amount, 0), [filteredExpenses]);

  // This month vs last month
  const now = new Date();
  const thisMonthSpend = useMemo(() =>
    expenses.filter(e => isSameMonth(new Date(e.date), now)).reduce((s, e) => s + calculateUserShare(e), 0),
    [expenses]
  );
  const lastMonthSpend = useMemo(() =>
    expenses.filter(e => isSameMonth(new Date(e.date), subMonths(now, 1))).reduce((s, e) => s + calculateUserShare(e), 0),
    [expenses]
  );
  const momDelta = lastMonthSpend > 0 ? ((thisMonthSpend - lastMonthSpend) / lastMonthSpend) * 100 : 0;

  if (expenses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in duration-500">
        <BarChart3 className="h-12 w-12 text-muted-foreground/40 mb-4" />
        <p className="font-semibold">No data yet</p>
        <p className="text-sm text-muted-foreground mt-1">Add expenses to see your analytics</p>
        <button
          onClick={() => onNavigate('expenses')}
          className="mt-4 text-sm text-primary hover:underline flex items-center gap-1"
        >
          Go to Expenses <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground">Charts</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Spending patterns, category breakdown, and monthly trends</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              haptics.medium();
              audio.shimmer?.();
              setIsWrappedOpen(true);
            }}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-foreground transition-colors"
            title="Open monthly summary reel"
          >
            <span>Monthly reel</span>
          </button>
          <button
            onClick={() => exportCSV(expenses)}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-foreground transition-colors"
            title="Export all data as CSV"
          >
            <Download className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.6} />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      {/* ── Time Filter Bar ── */}
      <div className="flex gap-1 p-1 bg-surface-2 rounded-lg border border-border overflow-x-auto">
        {TIME_FILTERS.map(f => (
          <button
            key={f.id}
            onClick={() => setTimeFilter(f.id)}
            className={cn(
              'flex-1 min-w-[44px] text-xs font-medium py-1.5 px-3 rounded-md whitespace-nowrap transition-colors',
              timeFilter === f.id
                ? 'bg-card text-foreground border border-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* ── KPI Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Personal" value={formatCompactCurrency(personalAmount)} />
        <StatCard label="Reimbursable" value={formatCompactCurrency(reimbursableAmount)} />
        <StatCard label="Pending" value={formatCompactCurrency(pendingAmount)} />
        <StatCard label="Settled" value={formatCompactCurrency(reimbursedAmount)} />
      </div>

      {/* ── Month-over-Month Summary ── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground mb-1">This month</p>
          <p className="text-2xl font-medium tracking-tight tabular-nums text-foreground">{formatCompactCurrency(thisMonthSpend)}</p>
          <div className={cn(
            "flex items-center gap-1 text-xs font-medium mt-1.5 tabular-nums",
            momDelta > 0 ? "text-destructive" : "text-success"
          )}>
            {momDelta > 0 ? <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.6} /> : <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.6} />}
            <span>{Math.abs(momDelta).toFixed(1)}% vs last month</span>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground mb-1">Last month</p>
          <p className="text-2xl font-medium tracking-tight tabular-nums text-foreground">{formatCompactCurrency(lastMonthSpend)}</p>
          <p className="text-xs text-muted-foreground mt-1.5 font-mono tabular-nums">{expenses.length} total records</p>
        </div>
      </div>

       {/* ── Section 2b: Monthly Calendar Heatmap ── */}
      <ChartCard
        title="Calendar View"
        subtitle="Daily spend by month — tap any day to see expenses"
        icon={Calendar}
      >
        <MonthlyCalendarHeatmap expenses={expenses} />
      </ChartCard>

      {/* ── Section 1: Spending Trend ── */}
      <ChartCard
        title="Spending Trend"
        subtitle="Monthly total with time-scale toggle"
        icon={TrendingUp}
      >
        <SpendingTrendChart expenses={filteredExpenses} />
      </ChartCard>

      {/* ── Section 2: Monthly Breakdown (12-month, drill-down) ── */}
      <ChartCard
        title="Monthly Breakdown"
        subtitle="12-month view — tap a bar to drill into daily data"
        icon={Calendar}
      >
        <MonthlyBarChart expenses={expenses} />
      </ChartCard>

     

      {/* ── Section 3 + 4: Category Breakdown & Matrix ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <ChartCard title="By Category" subtitle="Top 7 categories" icon={LayoutGrid} className="lg:col-span-2">
          <CategoryBreakdownChart expenses={filteredExpenses} />
        </ChartCard>
        <ChartCard title="Category × Month" subtitle="Stacked spend per category over 6 months" icon={Grid3x3} className="lg:col-span-3">
          <CategoryMonthMatrix expenses={expenses} />
        </ChartCard>
      </div>

      {/* ── Section 5: Weekly Heatmap ── */}
      <ChartCard
        title="Weekly Heatmap"
        subtitle="12-week intensity — tap a cell to view that day's spending trend"
        icon={Flame}
      >
        <WeeklyHeatmap expenses={expenses} />
      </ChartCard>

      {/* ── Forecast ── */}
      {forecast.predicted > 0 && (
        <div className="p-5 rounded-xl bg-card border border-border">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Next month forecast</p>
              <p className="text-2xl font-medium mt-1 text-foreground tabular-nums">
                ₹{forecast.predicted.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Confidence</p>
                <p className="text-sm font-medium text-primary tabular-nums">{(forecast.confidence * 100).toFixed(0)}%</p>
              </div>
              <div className="h-8 w-px bg-border" />
              <p className="text-xs text-muted-foreground max-w-[220px]">
                Based on your last {expenses.length} records.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Wrapped Story Modal */}
      <MonthlyWrappedModal
        isOpen={isWrappedOpen}
        onClose={() => setIsWrappedOpen(false)}
      />
    </div>
  );
}
