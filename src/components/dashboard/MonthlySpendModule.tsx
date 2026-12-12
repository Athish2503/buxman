import { useMemo, useState } from 'react';
import {
  format,
  isSameMonth,
  subMonths,
  getDaysInMonth,
  getDate,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { Expense } from '@/types/expense';
import { FullScreenSheet, getCurrencySymbol } from '@/components/ui/m';
import { categoryService } from '@/lib/category-service';
import { haptics } from '@/lib/haptics';
import { cn, calculateUserShare, formatCompactCurrency, isDebitExpense } from '@/lib/utils';

interface MonthlySpendModuleProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expenses: Expense[];
  currency: string;
  totalBudget: number;
  onSelectExpense: (expense: Expense) => void;
}

export function MonthlySpendModule({
  open,
  onOpenChange,
  expenses,
  currency,
  totalBudget,
  onSelectExpense,
}: MonthlySpendModuleProps) {
  const [monthOffset, setMonthOffset] = useState(0);
  const symbol = getCurrencySymbol(currency);

  const selectedMonth = useMemo(() => {
    const base = new Date();
    return monthOffset === 0 ? base : subMonths(base, monthOffset);
  }, [monthOffset]);

  const {
    monthExpenses,
    monthTotal,
    deltaPct,
    dailyTotals,
    peakDay,
    dailyAvg,
    topExpense,
    categoryBreakdown,
    budgetPct,
  } = useMemo(() => {
    const prevMonth = subMonths(selectedMonth, 1);
    const debitExpenses = expenses.filter(isDebitExpense);

    const current = debitExpenses
      .filter((e) => isSameMonth(new Date(e.date), selectedMonth))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const previous = debitExpenses.filter((e) => isSameMonth(new Date(e.date), prevMonth));

    const currTotal = current.reduce((s, e) => s + calculateUserShare(e), 0);
    const prevTotal = previous.reduce((s, e) => s + calculateUserShare(e), 0);
    const delta =
      prevTotal > 0 ? Math.round(((currTotal - prevTotal) / prevTotal) * 100) : null;

    const totalDays = getDaysInMonth(selectedMonth);
    const days = Array.from({ length: totalDays }, () => 0);
    current.forEach((e) => {
      const dayIdx = getDate(new Date(e.date)) - 1;
      if (dayIdx >= 0 && dayIdx < totalDays) {
        days[dayIdx] += calculateUserShare(e);
      }
    });

    let maxVal = 0;
    let maxDay = 1;
    days.forEach((val, idx) => {
      if (val > maxVal) {
        maxVal = val;
        maxDay = idx + 1;
      }
    });

    const elapsedDays =
      monthOffset === 0 ? Math.max(getDate(new Date()), 1) : totalDays;
    const avg = currTotal / elapsedDays;

    const highest =
      current.length > 0
        ? [...current].sort(
            (a, b) => calculateUserShare(b) - calculateUserShare(a)
          )[0]
        : null;

    const catMap = new Map<string, number>();
    current.forEach((e) => {
      const share = calculateUserShare(e);
      catMap.set(e.category, (catMap.get(e.category) || 0) + share);
    });

    const breakdown = Array.from(catMap.entries())
      .map(([catId, amount]) => {
        const cfg = categoryService.getById(catId);
        return {
          id: catId,
          label: cfg.label,
          amount,
          pct: currTotal > 0 ? Math.round((amount / currTotal) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const bPct =
      totalBudget > 0 ? Math.min(100, Math.round((currTotal / totalBudget) * 100)) : 0;

    return {
      monthExpenses: current,
      monthTotal: currTotal,
      deltaPct: delta,
      dailyTotals: days,
      peakDay: maxVal > 0 ? { day: maxDay, amount: maxVal } : null,
      dailyAvg: avg,
      topExpense: highest,
      categoryBreakdown: breakdown,
      budgetPct: bPct,
    };
  }, [expenses, selectedMonth, monthOffset, totalBudget]);

  const maxDaily = Math.max(...dailyTotals, 1);

  return (
    <FullScreenSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setMonthOffset(0);
        onOpenChange(next);
      }}
      navigationStyle="back"
      title={format(selectedMonth, 'MMMM yyyy')}
      subtitle="Monthly spending breakdown"
      className="bg-hero-surface text-white"
      headerRight={
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => {
              haptics.light();
              setMonthOffset((m) => m + 1);
            }}
            className="h-9 w-9 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center active:scale-95 transition-[transform,background-color]"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={monthOffset === 0}
            onClick={() => {
              haptics.light();
              setMonthOffset((m) => Math.max(0, m - 1));
            }}
            className="h-9 w-9 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center active:scale-95 transition-[transform,background-color] disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-10 pt-2">
        {/* Hero Summary */}
        <div className="rounded-card bg-white/12 border border-white/15 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="type-label text-white/80">
              {monthOffset === 0 ? 'This month' : format(selectedMonth, 'MMMM')}
            </span>
            {deltaPct !== null && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 type-micro font-mono tabular-nums text-white">
                {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs prev mo
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-1">
            <span className="type-title-m font-mono text-white/75 font-normal">
              {symbol}
            </span>
            <span className="type-display font-mono tabular-nums text-white">
              {Math.round(monthTotal).toLocaleString('en-IN')}
            </span>
          </div>

          {/* Daily Spend Bar Chart */}
          <div className="space-y-1.5 pt-1">
            <div className="h-16 flex items-end gap-[2px]" aria-hidden="true">
              {dailyTotals.map((val, idx) => {
                const heightPct = val > 0 ? Math.max(12, Math.round((val / maxDaily) * 100)) : 4;
                const isPeak = peakDay?.day === idx + 1;
                return (
                  <div
                    key={idx}
                    className={cn(
                      'flex-1 rounded-t-sm transition-[height] duration-200',
                      val === 0
                        ? 'bg-white/15'
                        : isPeak
                          ? 'bg-white'
                          : 'bg-white/60'
                    )}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/75">
              <span>1 {format(selectedMonth, 'MMM')}</span>
              {peakDay && (
                <span>
                  Peak {peakDay.day} {format(selectedMonth, 'MMM')} ·{' '}
                  {formatCompactCurrency(peakDay.amount, currency)}
                </span>
              )}
              <span>
                {dailyTotals.length} {format(selectedMonth, 'MMM')}
              </span>
            </div>
          </div>

          {totalBudget > 0 && (
            <div className="pt-3 border-t border-white/15 space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-300"
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between type-micro text-white/80 font-mono tabular-nums">
                <span>{budgetPct}% of budget used</span>
                <span>{formatCompactCurrency(totalBudget, currency)} limit</span>
              </div>
            </div>
          )}
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-tile bg-white/12 border border-white/15 p-3.5 space-y-1">
            <p className="text-[11px] text-white/75">Daily avg</p>
            <p className="text-sm font-medium font-mono tabular-nums text-white truncate">
              {formatCompactCurrency(dailyAvg, currency)}
            </p>
          </div>
          <div className="rounded-tile bg-white/12 border border-white/15 p-3.5 space-y-1">
            <p className="text-[11px] text-white/75">Entries</p>
            <p className="text-sm font-medium font-mono tabular-nums text-white">
              {monthExpenses.length}
            </p>
          </div>
          <div className="rounded-tile bg-white/12 border border-white/15 p-3.5 space-y-1 min-w-0">
            <p className="text-[11px] text-white/75">Largest</p>
            <p className="text-sm font-medium font-mono tabular-nums text-white truncate">
              {topExpense
                ? formatCompactCurrency(calculateUserShare(topExpense), currency)
                : '—'}
            </p>
          </div>
        </div>

        {/* Category Breakdown */}
        {categoryBreakdown.length > 0 && (
          <section className="rounded-card bg-white/12 border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="type-label font-medium text-white">By category</h3>
              <span className="text-xs text-white/75 tabular-nums">
                {categoryBreakdown.length}{' '}
                {categoryBreakdown.length === 1 ? 'category' : 'categories'}
              </span>
            </div>
            <div className="space-y-3">
              {categoryBreakdown.map((cat, idx) => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-white truncate">
                      {cat.label}
                    </span>
                    <span className="font-mono tabular-nums text-white/75 shrink-0">
                      <span className="text-white font-medium">
                        {formatCompactCurrency(cat.amount, currency)}
                      </span>{' '}
                      · {cat.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width] duration-300',
                        idx === 0 ? 'bg-white' : 'bg-white/55'
                      )}
                      style={{ width: `${Math.max(cat.pct, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Transactions List */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="type-label font-medium text-white">Transactions</h3>
            <span className="text-xs text-white/75 tabular-nums">
              {monthExpenses.length}
            </span>
          </div>

          {monthExpenses.length === 0 ? (
            <div className="rounded-card bg-white/10 border border-dashed border-white/20 py-10 px-4 text-center">
              <Receipt
                className="h-7 w-7 text-white/60 mx-auto mb-2"
                strokeWidth={1.5}
              />
              <p className="text-sm font-medium text-white">No expenses recorded</p>
              <p className="text-xs text-white/70 mt-1">
                Nothing logged for {format(selectedMonth, 'MMMM yyyy')}
              </p>
            </div>
          ) : (
            <div className="rounded-card bg-white/12 border border-white/15 divide-y divide-white/10 overflow-hidden">
              {monthExpenses.map((exp) => {
                const cat = categoryService.getById(exp.category);
                const share = calculateUserShare(exp);
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      onSelectExpense(exp);
                    }}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/15 active:bg-white/20 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white truncate">
                        {exp.vendor}
                      </p>
                      <p className="text-xs text-white/70 tabular-nums mt-0.5 truncate">
                        {cat.label} · {format(new Date(exp.date), 'dd MMM')}
                      </p>
                    </div>
                    <span className="text-sm font-medium font-mono tabular-nums text-white shrink-0">
                      {symbol}
                      {Math.round(share).toLocaleString('en-IN')}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </FullScreenSheet>
  );
}
