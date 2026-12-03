import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  LineChart, Line
} from 'recharts';
import {
  format, startOfMonth, eachMonthOfInterval, subMonths, isSameMonth,
  eachDayOfInterval, startOfWeek, endOfWeek, getDay, getDate,
  subDays, isSameDay, parseISO
} from 'date-fns';
import { TrendingUp, TrendingDown, ChevronDown, ChevronUp, Table2 } from 'lucide-react';

import { Expense } from '@/types/expense';
import { categoryService } from '@/lib/category-service';
import { formatCurrency, formatCompactCurrency, cn, calculateUserShare } from '@/lib/utils';

interface ChartsProps {
  expenses: Expense[];
}

/* ────────────────────────────────────────────────────────────────
   Shared custom tooltip
   ──────────────────────────────────────────────────────────────── */
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card rounded-lg px-3 py-2 shadow-md border border-border">
      <p className="text-xs text-muted-foreground mb-1 font-medium">{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} className="text-xs font-medium tabular-nums" style={{ color: entry.color }}>
          {entry.name}: {formatCurrency(entry.value)}
        </p>
      ))}
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────
   Data table toggle wrapper
   ──────────────────────────────────────────────────────────────── */
function DataTableToggle({ children, headers, rows }: {
  children: React.ReactNode;
  headers: string[];
  rows: (string | number)[][];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {children}
      <button
        onClick={() => setOpen(o => !o)}
        className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        aria-expanded={open}
      >
        <Table2 className="h-3.5 w-3.5" strokeWidth={1.6} />
        {open ? 'Hide' : 'View'} data table
        {open ? <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.6} /> : <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.6} />}
      </button>
      {open && (
        <div className="mt-2 overflow-x-auto rounded-xl border border-border/40">
          <table className="w-full text-xs" aria-label="Chart data table">
            <thead>
              <tr className="border-b border-border/40 bg-muted/30">
                {headers.map((h, i) => (
                  <th key={i} className="px-3 py-2 text-left font-bold text-muted-foreground/70 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className="border-b border-border/20 last:border-0 hover:bg-muted/20 transition-colors">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 tabular-nums whitespace-nowrap">
                      {typeof cell === 'number' ? formatCurrency(cell) : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   1. Spending Trend Chart — with time-scale toggle
   ──────────────────────────────────────────────────────────────── */
export function SpendingTrendChart({ expenses }: ChartsProps) {
  const [scale, setScale] = useState<1 | 3 | 6 | 12>(6);

  const data = useMemo(() => {
    const now = new Date();
    if (scale === 1) {
      // Bucket the last 30 days into 5 six-day intervals so 1M renders a true trend line
      const buckets: { month: string; total: number; reimbursed: number; pending: number }[] = [];
      for (let i = 4; i >= 0; i--) {
        const end = subDays(now, i * 6);
        const start = subDays(end, 5);
        const bucketExp = expenses.filter(e => {
          const d = new Date(e.date);
          return d >= start && d <= end;
        });
        buckets.push({
          month: format(end, 'd MMM'),
          total: bucketExp.reduce((s, e) => s + calculateUserShare(e), 0),
          reimbursed: bucketExp.filter(e => e.status === 'reimbursed').reduce((s, e) => s + calculateUserShare(e), 0),
          pending: bucketExp.filter(e => e.status === 'pending').reduce((s, e) => s + calculateUserShare(e), 0),
        });
      }
      return buckets;
    }

    const months = eachMonthOfInterval({
      start: subMonths(startOfMonth(now), scale - 1),
      end: startOfMonth(now),
    });
    return months.map(m => {
      const monthExp = expenses.filter(e => isSameMonth(new Date(e.date), m));
      return {
        month: format(m, scale > 6 ? 'MMM yy' : 'MMM'),
        total: monthExp.reduce((s, e) => s + calculateUserShare(e), 0),
        reimbursed: monthExp.filter(e => e.status === 'reimbursed').reduce((s, e) => s + calculateUserShare(e), 0),
        pending: monthExp.filter(e => e.status === 'pending').reduce((s, e) => s + calculateUserShare(e), 0),
      };
    });
  }, [expenses, scale]);

  const periodTotal = useMemo(
    () => (scale === 1 ? data.reduce((s, d) => s + d.total, 0) : data[data.length - 1]?.total || 0),
    [data, scale]
  );
  const prevTotal = data[data.length - 2]?.total || 0;
  const currentBucket = data[data.length - 1]?.total || 0;
  const delta = prevTotal ? ((currentBucket - prevTotal) / prevTotal) * 100 : 0;

  const tableRows = data.map(d => [d.month, d.total, d.reimbursed, d.pending]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            {scale === 1 ? 'Last 30 days' : 'Total spending'}
          </p>
          <p className="font-display text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatCurrency(periodTotal)}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {prevTotal > 0 && (
            <div className={cn(
              'flex items-center gap-1 text-[11px] font-medium font-mono tabular-nums px-2 py-1 rounded-lg border',
              delta > 0 ? 'bg-destructive/12 text-destructive border-destructive/25' : 'bg-success/12 text-success border-success/25'
            )}>
              {delta > 0 ? <TrendingUp className="h-3 w-3" strokeWidth={1.75} /> : <TrendingDown className="h-3 w-3" strokeWidth={1.75} />}
              {Math.abs(delta).toFixed(1)}%
            </div>
          )}
          {/* Time scale pills */}
          <div className="flex gap-0.5 p-0.5 rounded-[10px] bg-surface-2 border border-border">
            {([1, 3, 6, 12] as const).map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setScale(s)}
                className={cn(
                  'text-[11px] font-semibold px-2.5 py-1 rounded-[7px] transition-colors duration-150 min-h-[28px]',
                  scale === s
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {s}M
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Subtle legend distinguishing actual vs pending */}
      <div className="flex items-center gap-4 px-0.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-primary" />
          Actual spending
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full border-t-2 border-dashed border-warning" />
          Pending claims
        </span>
      </div>

      <DataTableToggle
        headers={[scale === 1 ? 'Period' : 'Month', 'Total', 'Reimbursed', 'Pending']}
        rows={tableRows}
      >
        <div className="h-[205px] sm:h-[225px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.65} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fontWeight: 500, fill: 'hsl(var(--subtle-foreground))' }}
                axisLine={false} tickLine={false} dy={8}
              />
              <YAxis
                tick={{ fontSize: 11, fontWeight: 500, fill: 'hsl(var(--subtle-foreground))' }}
                axisLine={false} tickLine={false}
                tickFormatter={(v) => formatCompactCurrency(v)}
                width={54}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'hsl(var(--primary))', strokeWidth: 1, strokeDasharray: '4 4' }} />
              <Area
                type="monotone" dataKey="total" name="Actual spending"
                stroke="hsl(var(--primary))" strokeWidth={2.25} fill="url(#totalGrad)"
                dot={false} activeDot={{ r: 4.5, fill: 'hsl(var(--primary))', stroke: 'hsl(var(--surface-1))', strokeWidth: 2 }}
                animationDuration={500}
              />
              <Area
                type="monotone" dataKey="pending" name="Pending claims"
                stroke="hsl(var(--warning))" strokeWidth={1.75} strokeDasharray="4 4" fill="transparent"
                dot={false} activeDot={{ r: 4, fill: 'hsl(var(--warning))', stroke: 'hsl(var(--surface-1))', strokeWidth: 2 }}
                animationDuration={600}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </DataTableToggle>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   2. Category Breakdown Chart (Donut + Legend)
   ──────────────────────────────────────────────────────────────── */
export function CategoryBreakdownChart({ expenses }: ChartsProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const data = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    expenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + calculateUserShare(e);
    });
    return Object.entries(categoryTotals)
      .map(([catId, amount]) => {
        const cat = categoryService.getById(catId);
        return {
          name: cat.label || catId,
          value: amount,
          color: cat.gradientFrom || '#888',
          category: catId,
        };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [expenses]);

  const total = data.reduce((s, d) => s + d.value, 0);
  const tableRows = data.map(d => [d.name, d.value, `${total > 0 ? Math.round((d.value / total) * 100) : 0}%`]);

  if (data.length === 0) return (
    <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">No data yet</div>
  );

  return (
    <DataTableToggle headers={['Category', 'Amount', 'Share']} rows={tableRows}>
      <div className="flex flex-col gap-4">
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={85}
              paddingAngle={3}
              dataKey="value"
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {data.map((entry, i) => (
                <Cell
                  key={i}
                  fill={entry.color}
                  opacity={activeIndex === null || activeIndex === i ? 1 : 0.5}
                  stroke={activeIndex === i ? '#fff' : 'none'}
                  strokeWidth={activeIndex === i ? 2 : 0}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="space-y-2">
          {data.map((item, i) => (
              <div
                key={item.name}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-[12px] px-3 py-2 transition-colors",
                  activeIndex === i ? "bg-selected/70" : ""
                )}
                onMouseEnter={() => setActiveIndex(i)}
                onMouseLeave={() => setActiveIndex(null)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-xs font-medium text-foreground truncate">{item.name}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-16 h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${total > 0 ? (item.value / total) * 100 : 0}%`, backgroundColor: item.color }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums w-20 text-right">{formatCompactCurrency(item.value)}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums w-8 text-right">
                    {total > 0 ? Math.round((item.value / total) * 100) : 0}%
                  </span>
                </div>
              </div>
          ))}
        </div>
      </div>
    </DataTableToggle>
  );
}

/* ────────────────────────────────────────────────────────────────
   3. Monthly Breakdown Bar Chart — with drill-down
   ──────────────────────────────────────────────────────────────── */
export function MonthlyBarChart({ expenses }: ChartsProps) {
  const [drillMonth, setDrillMonth] = useState<string | null>(null);

  const monthData = useMemo(() => {
    const now = new Date();
    const months = eachMonthOfInterval({
      start: subMonths(startOfMonth(now), 11),
      end: startOfMonth(now),
    });
    return months.map(m => {
      const monthExp = expenses.filter(e => isSameMonth(new Date(e.date), m));
      return {
        month: format(m, 'MMM'),
        fullMonth: format(m, 'MMMM yyyy'),
        monthKey: format(m, 'yyyy-MM'),
        pending: monthExp.filter(e => e.status === 'pending').reduce((s, e) => s + calculateUserShare(e), 0),
        approved: monthExp.filter(e => e.status === 'approved').reduce((s, e) => s + calculateUserShare(e), 0),
        reimbursed: monthExp.filter(e => e.status === 'reimbursed').reduce((s, e) => s + calculateUserShare(e), 0),
        total: monthExp.reduce((s, e) => s + calculateUserShare(e), 0),
      };
    });
  }, [expenses]);

  const drillData = useMemo(() => {
    if (!drillMonth) return [];
    const filtered = expenses.filter(e => e.date.startsWith(drillMonth));
    if (filtered.length === 0) return [];

    const byDay: Record<string, number> = {};
    filtered.forEach(e => {
      const day = e.date.substring(0, 10);
      byDay[day] = (byDay[day] || 0) + calculateUserShare(e);
    });
    return Object.entries(byDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({
        day: format(new Date(date + 'T00:00:00'), 'd MMM'),
        amount,
      }));
  }, [expenses, drillMonth]);

  const tableRows = monthData.map(d => [d.fullMonth, d.total, d.pending, d.approved, d.reimbursed]);
  const drillRows = drillData.map(d => [d.day, d.amount]);

  if (drillMonth) {
    const selectedLabel = monthData.find(m => m.monthKey === drillMonth)?.fullMonth || drillMonth;
    return (
      <div>
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={() => setDrillMonth(null)}
            className="text-[10px] font-bold uppercase tracking-wider text-primary hover:underline flex items-center gap-1"
          >
            ← All Months
          </button>
          <span className="text-[10px] text-muted-foreground">/</span>
          <span className="text-[10px] font-bold uppercase tracking-wider">{selectedLabel}</span>
        </div>
        <DataTableToggle headers={['Day', 'Amount']} rows={drillRows}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={drillData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }} barSize={18}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.3)" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(v)} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="amount" name="Spent" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </DataTableToggle>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[10px] text-muted-foreground mb-3 px-1">Click a bar to drill into that month's daily breakdown</p>
      <DataTableToggle
        headers={['Month', 'Total', 'Pending', 'Approved', 'Reimbursed']}
        rows={tableRows}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={monthData}
            margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
            barSize={10}
            barCategoryGap="25%"
            onClick={(data) => {
              if (data?.activePayload?.[0]) {
                const monthKey = monthData.find(m => m.month === data.activeLabel)?.monthKey;
                if (monthKey) setDrillMonth(monthKey);
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.4)" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(v)} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--primary) / 0.05)', cursor: 'pointer' }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            <Bar dataKey="pending" name="Pending" fill="#E3A440" radius={[4, 4, 0, 0]} style={{ cursor: 'pointer' }} />
            <Bar dataKey="approved" name="Approved" fill="#36A66B" radius={[4, 4, 0, 0]} style={{ cursor: 'pointer' }} />
            <Bar dataKey="reimbursed" name="Reimbursed" fill="#5659E8" radius={[4, 4, 0, 0]} style={{ cursor: 'pointer' }} />
          </BarChart>
        </ResponsiveContainer>
      </DataTableToggle>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   4. Category × Month Matrix — which category cost what per month
   ──────────────────────────────────────────────────────────────── */
export function CategoryMonthMatrix({ expenses }: ChartsProps) {
  const { data, topCats, months } = useMemo(() => {
    const now = new Date();
    const recentMonths = eachMonthOfInterval({
      start: subMonths(startOfMonth(now), 5),
      end: startOfMonth(now),
    });

    const catTotals: Record<string, number> = {};
    expenses.forEach(e => {
      catTotals[e.category] = (catTotals[e.category] || 0) + calculateUserShare(e);
    });
    const topCats = Object.entries(catTotals)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([cat]) => {
        const cfg = categoryService.getById(cat);
        return { id: cat, label: cfg.label || cat, color: cfg.gradientFrom || '#888' };
      });

    const data = recentMonths.map(m => {
      const monthExp = expenses.filter(e => isSameMonth(new Date(e.date), m));
      const point: any = { month: format(m, 'MMM') };
      topCats.forEach(cat => {
        point[cat.label] = monthExp
          .filter(e => e.category === cat.id)
          .reduce((s, e) => s + calculateUserShare(e), 0);
      });
      return point;
    });

    return { data, topCats, months: recentMonths };
  }, [expenses]);

  if (topCats.length === 0) return (
    <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">No data yet</div>
  );

  const tableHeaders = ['Month', ...topCats.map(c => c.label)];
  const tableRows = data.map(d => [d.month, ...topCats.map(c => d[c.label] || 0)]);

  return (
    <DataTableToggle headers={tableHeaders} rows={tableRows}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }} barSize={12} barCategoryGap="20%">
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.3)" />
          <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(v)} />
          <Tooltip content={<CustomTooltip />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }} />
          {topCats.map(cat => (
            <Bar
              key={cat.id}
              dataKey={cat.label}
              fill={cat.color}
              radius={[3, 3, 0, 0]}
              stackId="stack"
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </DataTableToggle>
  );
}

/* ────────────────────────────────────────────────────────────────
   5. Weekly Spending Heatmap — 12 weeks, tap cell for day detail
   ──────────────────────────────────────────────────────────────── */
export function WeeklyHeatmap({ expenses }: ChartsProps) {
  const [selectedDay, setSelectedDay] = useState<{ date: Date; amount: number; dateStr: string } | null>(null);

  const { weeks, maxAmount } = useMemo(() => {
    const today = new Date();
    const start = subDays(today, 83);
    const dayMap: Record<string, number> = {};
    expenses.forEach(e => {
      const d = e.date.substring(0, 10);
      dayMap[d] = (dayMap[d] || 0) + calculateUserShare(e);
    });
    const weeks: { date: Date; amount: number; dateStr: string }[][] = [];
    let currentWeek: { date: Date; amount: number; dateStr: string }[] = [];
    const allDays = eachDayOfInterval({ start, end: today });
    allDays.forEach(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      const amount = dayMap[dateStr] || 0;
      const dow = getDay(day);
      if (dow === 0 && currentWeek.length > 0) { weeks.push(currentWeek); currentWeek = []; }
      currentWeek.push({ date: day, amount, dateStr });
    });
    if (currentWeek.length > 0) weeks.push(currentWeek);
    const maxAmount = Math.max(...Object.values(dayMap), 1);
    return { weeks, maxAmount };
  }, [expenses]);

  const dayExpenses = useMemo(() => {
    if (!selectedDay) return [];
    return expenses.filter(e => e.date.substring(0, 10) === selectedDay.dateStr);
  }, [expenses, selectedDay]);

  const trendData = useMemo(() => {
    if (!selectedDay) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(selectedDay.date, 6 - i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const amt = expenses.filter(e => e.date.substring(0, 10) === dateStr).reduce((s, e) => s + calculateUserShare(e), 0);
      return { day: format(d, 'EEE'), amount: amt, isSelected: i === 6 };
    });
  }, [expenses, selectedDay]);

  const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const getColor = (amount: number) => {
    if (amount === 0) return 'hsl(var(--muted) / 0.3)';
    const intensity = Math.min(amount / maxAmount, 1);
    if (intensity < 0.25) return 'hsl(262 85% 65% / 0.25)';
    if (intensity < 0.5)  return 'hsl(262 85% 65% / 0.5)';
    if (intensity < 0.75) return 'hsl(262 85% 65% / 0.75)';
    return 'hsl(262 85% 65%)';
  };

  return (
    <div>
      <p className="text-[10px] text-muted-foreground/50 mb-3">Tap any cell to see spending trend & details</p>
      <div className="flex gap-1 overflow-x-auto pb-1" role="grid" aria-label="Weekly spending heatmap">
        <div className="flex flex-col gap-1 mr-1 shrink-0">
          <div className="h-3" />
          {DOW_LABELS.map((d, i) => (
            <div key={i} className="h-[14px] flex items-center text-[8px] text-muted-foreground/50 w-3">{d}</div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1 shrink-0" role="row">
            <div className="h-3 text-[8px] text-muted-foreground/50 text-center">
              {week[0] && getDate(week[0].date) <= 7 ? format(week[0].date, 'MMM') : ''}
            </div>
            {week.map((day, di) => (
              <button
                key={di}
                role="gridcell"
                className={cn(
                  "h-[14px] w-[14px] rounded-[3px] transition-all duration-150 hover:scale-125 active:scale-110",
                  selectedDay?.dateStr === day.dateStr
                    ? "ring-2 ring-primary ring-offset-1 ring-offset-background scale-125"
                    : "hover:ring-1 hover:ring-primary/50"
                )}
                style={{ backgroundColor: getColor(day.amount) }}
                onClick={() => setSelectedDay(selectedDay?.dateStr === day.dateStr ? null : day)}
                aria-label={day.amount > 0 ? `${format(day.date, 'dd MMM')}: ${formatCurrency(day.amount)}` : `${format(day.date, 'dd MMM')}: no spending`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-3">
        <span className="text-[9px] text-muted-foreground/50">Less</span>
        {[0, 0.25, 0.5, 0.75, 1].map((intensity, i) => (
          <div key={i} className="h-3 w-3 rounded-sm" style={{ backgroundColor: intensity === 0 ? 'hsl(var(--muted) / 0.3)' : `hsl(262 85% 65% / ${intensity})` }} />
        ))}
        <span className="text-[9px] text-muted-foreground/50">More</span>
      </div>

      {/* Day Detail Panel */}
      <AnimatePresence>
        {selectedDay && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ type: 'spring', damping: 24, stiffness: 320 }}
            className="mt-4 rounded-2xl border border-border/50 bg-muted/20 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/30">
              <div>
                <p className="text-xs font-black">{format(selectedDay.date, 'EEEE, dd MMMM yyyy')}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {selectedDay.amount > 0 ? `${dayExpenses.length} expense${dayExpenses.length !== 1 ? 's' : ''}` : 'No spending'}
                </p>
              </div>
              <p className="text-lg font-black text-primary">{formatCurrency(selectedDay.amount)}</p>
            </div>
            {selectedDay.amount > 0 ? (
              <>
                {/* 7-day trend mini chart */}
                <div className="px-4 pt-3 pb-1">
                  <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 mb-2">7-Day Trend</p>
                  <div className="flex items-end gap-1 h-14">
                    {trendData.map((d, i) => {
                      const maxTrend = Math.max(...trendData.map(t => t.amount), 1);
                      const pct = d.amount > 0 ? Math.max((d.amount / maxTrend) * 100, 8) : 4;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <div className="w-full flex items-end" style={{ height: '44px' }}>
                            <div
                              className={cn("w-full rounded-t-sm transition-all duration-300", d.isSelected ? "bg-primary" : "bg-primary/30")}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className={cn("text-[8px] font-bold", d.isSelected ? "text-primary" : "text-muted-foreground/50")}>{d.day}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Expense list */}
                <div className="px-4 pb-3 pt-2 space-y-1.5 max-h-40 overflow-y-auto">
                  {dayExpenses.map((e, i) => (
                    <div key={i} className="flex items-center justify-between py-1.5 border-b border-border/20 last:border-0">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{e.vendor || 'Expense'}</p>
                        <p className="text-[10px] text-muted-foreground capitalize">{e.category}</p>
                      </div>
                      <p className="text-xs font-black tabular-nums shrink-0 ml-2">{formatCurrency(calculateUserShare(e))}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-6 text-center">
                <p className="text-xs text-muted-foreground/50">No expenses recorded on this day</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   6. Monthly Calendar Heatmap — month view with daily spend amounts
   ──────────────────────────────────────────────────────────────── */
export function MonthlyCalendarHeatmap({ expenses }: ChartsProps) {
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const { calendarDays, dayMap, maxAmount } = useMemo(() => {
    const dayMap: Record<string, number> = {};
    expenses.forEach(e => {
      const d = e.date.substring(0, 10);
      dayMap[d] = (dayMap[d] || 0) + calculateUserShare(e);
    });
    const firstDay = currentMonth;
    const startGrid = startOfWeek(firstDay, { weekStartsOn: 0 });
    const lastDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const endGrid = endOfWeek(lastDay, { weekStartsOn: 0 });
    const allDays = eachDayOfInterval({ start: startGrid, end: endGrid });
    const monthStr = format(currentMonth, 'yyyy-MM');
    const monthAmounts = Object.entries(dayMap).filter(([k]) => k.startsWith(monthStr)).map(([, v]) => v);
    const maxAmount = Math.max(...monthAmounts, 1);
    return { calendarDays: allDays, dayMap, maxAmount };
  }, [expenses, currentMonth]);

  const monthStr = format(currentMonth, 'yyyy-MM');
  const monthTotal = useMemo(() =>
    Object.entries(dayMap).filter(([k]) => k.startsWith(monthStr)).reduce((s, [, v]) => s + v, 0),
    [dayMap, monthStr]
  );

  const dayExpenses = useMemo(() =>
    selectedDay ? expenses.filter(e => e.date.substring(0, 10) === selectedDay) : [],
    [expenses, selectedDay]
  );

  const getCellBg = (dateStr: string) => {
    const amt = dayMap[dateStr] || 0;
    if (!dateStr.startsWith(monthStr)) return 'transparent';
    if (amt === 0) return 'hsl(var(--muted) / 0.15)';
    const intensity = Math.min(amt / maxAmount, 1);
    if (intensity < 0.2)  return 'hsl(262 85% 65% / 0.15)';
    if (intensity < 0.4)  return 'hsl(262 85% 65% / 0.30)';
    if (intensity < 0.6)  return 'hsl(262 85% 65% / 0.50)';
    if (intensity < 0.8)  return 'hsl(262 85% 65% / 0.70)';
    return 'hsl(262 85% 65%)';
  };

  const today = format(new Date(), 'yyyy-MM-dd');
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const futureMonth = format(subMonths(currentMonth, -1), 'yyyy-MM') > format(new Date(), 'yyyy-MM');

  return (
    <div className="space-y-4">
      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => { setCurrentMonth(m => subMonths(m, 1)); setSelectedDay(null); }}
          className="w-9 h-9 rounded-xl hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground flex items-center justify-center font-bold text-lg"
          aria-label="Previous month"
        >
          ‹
        </button>
        <div className="text-center">
          <p className="font-display font-semibold text-base">{format(currentMonth, 'MMMM yyyy')}</p>
          <p className="text-xs text-muted-foreground">
            Monthly total: <span className="font-mono font-medium text-primary">{formatCurrency(monthTotal)}</span>
          </p>
        </div>
        <button
          onClick={() => { if (!futureMonth) { setCurrentMonth(m => subMonths(m, -1)); setSelectedDay(null); } }}
          disabled={futureMonth}
          className="w-9 h-9 rounded-[10px] hover:bg-surface-2 transition-colors text-muted-foreground hover:text-foreground flex items-center justify-center font-medium text-lg disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 gap-1">
        {DOW.map(d => (
          <div key={d} className="text-center text-[11px] font-medium text-subtle-foreground py-1">{d.slice(0,2)}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map(day => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const isCurrentMonth = dateStr.startsWith(monthStr);
          const amount = dayMap[dateStr] || 0;
          const isToday = dateStr === today;
          const isSelected = selectedDay === dateStr;
          const intensity = isCurrentMonth ? Math.min(amount / maxAmount, 1) : 0;

          return (
            <button
              key={dateStr}
              onClick={() => isCurrentMonth && setSelectedDay(isSelected ? null : dateStr)}
              disabled={!isCurrentMonth}
              className={cn(
                "relative flex flex-col items-center justify-start p-1.5 rounded-[10px] transition-[transform,colors] duration-150 min-h-[52px]",
                isCurrentMonth ? "cursor-pointer" : "opacity-25 cursor-default pointer-events-none",
                isSelected ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : isCurrentMonth && amount > 0 ? "hover:border hover:border-border-strong active:scale-[0.98]" : ""
              )}
              style={{ backgroundColor: getCellBg(dateStr) }}
              aria-label={`${dateStr}: ${amount > 0 ? formatCurrency(amount) : 'no spending'}`}
            >
              <span className={cn(
                "text-[11px] font-semibold leading-none",
                isToday ? "text-primary" : isCurrentMonth ? (intensity > 0.6 ? "text-primary-foreground" : "text-foreground") : "text-muted-foreground/40"
              )}>
                {getDate(day)}
              </span>
              {isToday && <div className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary" />}
              {isCurrentMonth && amount > 0 && (
                <span className={cn(
                  "font-mono text-[9px] font-medium leading-none mt-1 tabular-nums",
                  intensity > 0.6 ? "text-primary-foreground/90" : "text-primary"
                )}>
                  {formatCompactCurrency(amount)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected day panel */}
      <AnimatePresence>
        {selectedDay && dayExpenses.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', damping: 24, stiffness: 320 }}
            className="rounded-2xl border border-border/50 bg-muted/20 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/30">
              <div>
                <p className="text-xs font-black">{format(new Date(selectedDay + 'T12:00:00'), 'EEEE, MMMM d')}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{dayExpenses.length} expense{dayExpenses.length !== 1 ? 's' : ''}</p>
              </div>
              <p className="text-base font-black text-primary">{formatCurrency(dayMap[selectedDay] || 0)}</p>
            </div>
            <div className="divide-y divide-border/20 max-h-48 overflow-y-auto">
              {dayExpenses.map((e, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{e.vendor || 'Expense'}</p>
                    <p className="text-[10px] text-muted-foreground capitalize">{e.category}</p>
                  </div>
                  <p className="text-xs font-black tabular-nums shrink-0 ml-2">{formatCurrency(calculateUserShare(e))}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   6. Vehicle charts (unchanged)
   ──────────────────────────────────────────────────────────────── */
export function VehicleEfficiencyChart({ logs, vehicles }: { logs: any[], vehicles: any[] }) {
  const data = useMemo(() => {
    const dates = Array.from(new Set(logs.filter(l => l.economy).map(l => format(new Date(l.date), 'dd MMM')))).reverse();
    return dates.map(date => {
      const point: any = { date };
      vehicles.forEach(v => {
        const vLog = logs.find(l => l.vehicleId === v.id && format(new Date(l.date), 'dd MMM') === date);
        if (vLog?.economy) {
          point[v.name] = Number(vLog.economy.toFixed(1));
        }
      });
      return point;
    });
  }, [logs, vehicles]);

  if (logs.filter(l => l.economy).length < 2) return (
    <div className="h-48 flex items-center justify-center text-xs text-muted-foreground border border-dashed border-border/40 rounded-2xl">
      Need 2+ logs with economy data to show trend
    </div>
  );

  const COLORS = ['hsl(142 71% 45%)', 'hsl(262 85% 65%)', 'hsl(38 95% 58%)', 'hsl(199 89% 48%)'];

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
        <defs>
          {vehicles.map((v, i) => (
            <linearGradient key={v.id} id={`ecoGrad-${v.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0.2} />
              <stop offset="95%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.4)" />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
        <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
        <Tooltip
          contentStyle={{ backgroundColor: 'hsl(var(--card))', border: 'none', borderRadius: '12px', fontSize: '10px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
        />
        {vehicles.map((v, i) => (
          <Area
            key={v.id}
            type="monotone"
            dataKey={v.name}
            name={v.name}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={3}
            fill={`url(#ecoGrad-${v.id})`}
            dot={{ r: 3, fill: COLORS[i % COLORS.length], strokeWidth: 0 }}
            activeDot={{ r: 5, fill: COLORS[i % COLORS.length] }}
          />
        ))}
        {vehicles.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function FuelCostChart({ logs }: { logs: any[] }) {
  const data = useMemo(() => {
    return [...logs]
      .slice(0, 10)
      .reverse()
      .map(l => ({
        date: format(new Date(l.date), 'dd MMM'),
        cost: l.totalCost
      }));
  }, [logs]);

  return (
    <ResponsiveContainer width="100%" height={120}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.4)" />
        <XAxis dataKey="date" hide />
        <YAxis hide />
        <Tooltip
          contentStyle={{ backgroundColor: 'hsl(var(--card))', border: 'none', borderRadius: '12px', fontSize: '10px' }}
          formatter={(v: number) => `₹${v}`}
        />
        <Bar dataKey="cost" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
