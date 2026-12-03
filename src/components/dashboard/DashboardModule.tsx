import { useMemo, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Receipt, ChevronRight, ChevronLeft, Clock, AlertTriangle, Lightbulb,
  CheckCircle2, Dumbbell, Car, Bike, Clapperboard, Film, Tv, Star,
  PieChart, Briefcase, BarChart3, ArrowRight, Play, Zap
} from 'lucide-react';
import { Expense } from '@/types/expense';
import { cn, calculateUserShare } from '@/lib/utils';
import { mileageService, fuelService } from '@/lib/modules-storage';
import { CategoryRings } from '@/components/category-rings';
import { SpendingTrendChart, VehicleEfficiencyChart, FuelCostChart } from '@/components/analytics-charts';
import { BudgetTracker } from '@/components/budget-tracker';
import { ExpenseList } from '@/components/expense-list';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { mediaService } from '@/lib/media-service';
import { UserAvatarIcon } from '@/lib/avatar-icons.tsx';
import { GymDashboard } from '@/components/gym/GymDashboard';
import { gymService } from '@/lib/gym-storage';
import { MonthlyWrappedBanner } from '@/components/wrapped/MonthlyWrappedBanner';
import { MonthlyWrappedModal } from '@/components/wrapped/MonthlyWrappedModal';
import { wrappedService } from '@/lib/wrapped-service';
import { audio } from '@/lib/audio';

interface DashboardModuleProps {
  expenses: Expense[];
  onNavigate: (tab: any) => void;
  onUpdateExpense: (e: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: any) => void;
  settings: any;
}

/* ── Animated Number Counter ── */
function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 0 }: {
  value: number; prefix?: string; suffix?: string; decimals?: number;
}) {
  const [displayed, setDisplayed] = useState(value);
  const rafRef = useRef<number>();
  const prevRef = useRef(value);

  useEffect(() => {
    const duration = 360;
    const start = performance.now();
    const from = prevRef.current;
    const to = value;
    prevRef.current = value;

    if (from === to) {
      setDisplayed(to);
      return;
    }

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayed(from + (to - from) * eased);
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [value]);

  const formatted = decimals > 0
    ? displayed.toFixed(decimals)
    : Math.round(displayed).toLocaleString('en-IN');

  return (
    <span className="tabular-nums">
      {prefix}{formatted}{suffix}
    </span>
  );
}

/* ── Balance Ledger Card ── */
function BalanceHeroCard({
  filteredExpenses,
  timeframe,
  setTimeframe,
  onNavigate,
  onOpenWrapped,
}: {
  filteredExpenses: Expense[];
  timeframe: 'month' | 'all';
  setTimeframe: (t: 'month' | 'all') => void;
  onNavigate: (t: any) => void;
  onOpenWrapped?: () => void;
}) {
  const total     = useMemo(() => filteredExpenses.reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const personal  = useMemo(() => filteredExpenses.filter(e => !e.isReimbursement).reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const pending   = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'pending').reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const recovered = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'reimbursed').reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);

  const personalPct  = total > 0 ? (personal / total) * 100 : 0;
  const pendingPct   = total > 0 ? (pending / total) * 100 : 0;
  const recoveredPct = total > 0 ? (recovered / total) * 100 : 0;

  const userProfile = settingsService.get().userProfile;
  const avatarIcon = userProfile?.avatarIcon || 'Zap';
  const periodLabel = timeframe === 'month'
    ? new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'All time';

  return (
    <div className="rounded-[14px] border border-border bg-card p-5 flex flex-col justify-between gap-5">
      <div>
        {/* Top Row */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => onNavigate('settings')}
              title="Profile & settings"
              className="shrink-0 rounded-lg hover:opacity-85 transition-opacity"
            >
              <UserAvatarIcon iconId={avatarIcon} className="h-8 w-8 rounded-lg border border-border" iconClassName="h-4 w-4" />
            </button>
            <div
              className="min-w-0 select-none"
              onClick={() => {
                const now = Date.now();
                const last = (window as any)._lastTap || 0;
                const count = (window as any)._tapCount || 0;
                if (now - last < 500) {
                  (window as any)._tapCount = count + 1;
                } else {
                  (window as any)._tapCount = 1;
                }
                (window as any)._lastTap = now;
                if ((window as any)._tapCount >= 3) {
                  (window as any)._tapCount = 0;
                  window.location.href = '/diagnostics';
                }
              }}
            >
              <h2 className="text-sm font-medium text-foreground leading-none">Overview</h2>
              <p className="text-xs text-muted-foreground mt-1 leading-none">{periodLabel}</p>
            </div>
          </div>

          <div className="flex items-center bg-surface-2 p-0.5 rounded-lg border border-border shrink-0">
            {(['month', 'all'] as const).map(t => (
              <button
                key={t}
                onClick={() => { haptics.selection(); setTimeframe(t); }}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150',
                  timeframe === t
                    ? 'bg-card text-foreground border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t === 'month' ? 'Month' : 'All'}
              </button>
            ))}
          </div>
        </div>

        {/* Main Spend Figure */}
        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {timeframe === 'month' ? 'Spent this month' : 'Total spent'}
            </span>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {filteredExpenses.length} {filteredExpenses.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="font-mono text-3xl font-medium text-foreground tracking-tight tabular-nums">
              ₹<AnimatedNumber value={total} />
            </div>

            {onOpenWrapped && (
              <button
                onClick={() => {
                  haptics.medium();
                  audio.shimmer?.();
                  onOpenWrapped();
                }}
                className="px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium text-foreground transition-colors shrink-0"
                title="View monthly summary reel"
              >
                Monthly reel
              </button>
            )}
          </div>

          {/* Continuous Distribution Bar */}
          {total > 0 && (
            <div className="mt-4">
              <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden flex gap-0.5">
                {personalPct > 0 && (
                  <div
                    style={{ width: `${personalPct}%` }}
                    className="h-full bg-primary rounded-full transition-all duration-300"
                  />
                )}
                {pendingPct > 0 && (
                  <div
                    style={{ width: `${pendingPct}%` }}
                    className="h-full bg-warning rounded-full transition-all duration-300"
                  />
                )}
                {recoveredPct > 0 && (
                  <div
                    style={{ width: `${recoveredPct}%` }}
                    className="h-full bg-success rounded-full transition-all duration-300"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Breakdown Strip */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Personal', value: personal, dot: 'bg-primary', tab: 'expenses' },
          { label: 'Pending', value: pending, dot: 'bg-warning', tab: 'reimbursements' },
          { label: 'Settled', value: recovered, dot: 'bg-success', tab: 'reimbursements' },
        ].map((stat) => (
          <button
            key={stat.label}
            onClick={() => {
              haptics.selection();
              onNavigate(stat.tab);
            }}
            className="rounded-lg p-2.5 border border-border bg-surface-2/50 hover:bg-surface-2 text-left transition-colors"
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', stat.dot)} />
              <span className="text-xs text-muted-foreground">{stat.label}</span>
            </div>
            <p className="font-mono text-sm font-medium text-foreground tabular-nums leading-none">
              ₹<AnimatedNumber value={stat.value} />
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Smart Insights Card ── */
function SmartInsightsCard({
  insights,
}: {
  insights: Array<{
    id: string;
    title: string;
    description: string;
    type: 'info' | 'warning' | 'success';
    actionLabel?: string;
    onClick?: () => void;
  }>;
}) {
  const [index, setIndex] = useState(0);
  const current = insights[index] || insights[0];

  if (!current) return null;

  const typeConfig = {
    info: { icon: Lightbulb, text: 'text-primary', bg: 'bg-primary/10' },
    warning: { icon: AlertTriangle, text: 'text-warning', bg: 'bg-warning/10' },
    success: { icon: CheckCircle2, text: 'text-success', bg: 'bg-success/10' },
  }[current.type];

  const Icon = typeConfig.icon;

  return (
    <div className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between min-h-[200px]">
      <div className="flex items-start gap-3">
        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', typeConfig.bg)}>
          <Icon className={cn('h-4 w-4', typeConfig.text)} strokeWidth={1.6} />
        </div>
        <div className="space-y-1 min-w-0">
          <h4 className="text-xs font-medium text-muted-foreground">{current.title}</h4>
          <p className="text-sm text-foreground leading-relaxed">{current.description}</p>
        </div>
      </div>

      <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
        <div className="flex items-center gap-1">
          {insights.length > 1 && (
            <>
              <button
                onClick={() => { setIndex((prev) => (prev - 1 + insights.length) % insights.length); haptics.selection(); }}
                className="p-1.5 rounded-md hover:bg-surface-2 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Previous insight"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <span className="text-xs font-mono text-muted-foreground px-1.5 tabular-nums">
                {index + 1}/{insights.length}
              </span>
              <button
                onClick={() => { setIndex((prev) => (prev + 1) % insights.length); haptics.selection(); }}
                className="p-1.5 rounded-md hover:bg-surface-2 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Next insight"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </>
          )}
        </div>
        {current.actionLabel && current.onClick && (
          <button
            onClick={current.onClick}
            className="text-xs font-medium text-primary hover:text-primary-hover px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 transition-colors"
          >
            {current.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Quick Actions ── */
function QuickActions({ onNavigate }: { onNavigate: (t: any) => void }) {
  const actions = [
    { label: 'Expenses', icon: Receipt, tab: 'expenses' },
    { label: 'Claims', icon: Briefcase, tab: 'reimbursements' },
    { label: 'Live gym', icon: Dumbbell, tab: 'gym' },
    { label: 'Charts', icon: BarChart3, tab: 'analytics' },
  ];

  return (
    <div className="grid grid-cols-4 gap-2.5">
      {actions.map((a) => (
        <button
          key={a.label}
          onClick={() => {
            haptics.selection();
            if (a.tab === 'gym') {
              sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
              window.dispatchEvent(new CustomEvent('start-live-workout'));
            }
            onNavigate(a.tab);
          }}
          className="flex flex-col sm:flex-row items-center justify-center gap-2 p-3 rounded-xl border border-border bg-card hover:bg-surface-2 transition-colors press-scale"
        >
          <a.icon className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.6} />
          <span className="text-xs font-medium text-foreground">{a.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ── Compact Stat Card ── */
function KpiWidget({
  label,
  value,
  prefix = '₹',
  suffix = '',
  decimals = 0,
}: {
  label: string;
  value: number;
  icon?: any;
  color?: string;
  delay?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="text-xl font-medium tracking-tight text-foreground tabular-nums">
        {prefix}<AnimatedNumber value={value} decimals={decimals} />
        {suffix && <span className="text-xs font-normal text-muted-foreground ml-1">{suffix}</span>}
      </div>
    </div>
  );
}

/* ── Section Header ── */
function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-sm font-medium text-foreground">{title}</h2>
      {action && (
        <button
          onClick={onAction}
          className="flex items-center gap-0.5 text-xs font-medium text-primary hover:text-primary-hover transition-colors px-2 py-1 rounded-md hover:bg-surface-2"
        >
          {action} <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.6} />
        </button>
      )}
    </div>
  );
}

/* ── Gym Summary Widget ── */
function GymSummaryWidget({ onNavigate }: { onNavigate: (t: any) => void }) {
  const [activeWorkout, setActiveWorkout] = useState(() => gymService.getActiveWorkout());
  const [logs, setLogs] = useState(() => gymService.getWorkoutLogs());
  const [metrics, setMetrics] = useState(() => gymService.getBodyMetrics());

  useEffect(() => {
    const handleUpdate = () => {
      setActiveWorkout(gymService.getActiveWorkout());
      setLogs(gymService.getWorkoutLogs());
      setMetrics(gymService.getBodyMetrics());
    };
    window.addEventListener('gym-updated', handleUpdate);
    return () => window.removeEventListener('gym-updated', handleUpdate);
  }, []);

  const latestMetric = metrics[0];

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <div className="flex items-center gap-2">
          <Dumbbell className="w-4 h-4 text-muted-foreground" strokeWidth={1.6} />
          <h3 className="text-sm font-medium text-foreground">Gym & fitness</h3>
        </div>
        <button
          onClick={() => { haptics.selection(); onNavigate('gym'); }}
          className="flex items-center gap-0.5 text-xs font-medium text-primary hover:text-primary-hover transition-colors"
        >
          Open gym <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>
      </div>

      {activeWorkout ? (
        <div className="bg-surface-2 border border-border rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-success shrink-0" />
            <div>
              <div className="text-xs font-medium text-success flex items-center gap-2">
                <span>Workout in progress</span>
                <span className="text-muted-foreground font-mono">
                  {activeWorkout.exercises.length} exercises
                </span>
              </div>
              <div className="text-sm font-medium text-foreground mt-0.5">{activeWorkout.name}</div>
            </div>
          </div>
          <button
            onClick={() => {
              haptics.medium();
              sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
              onNavigate('gym');
            }}
            className="w-full sm:w-auto bg-primary hover:bg-primary-hover text-primary-foreground font-medium text-xs px-3.5 py-2 rounded-lg transition-colors text-center"
          >
            Resume workout
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-surface-2/60 p-2.5 rounded-lg border border-border">
            <div className="text-xs text-muted-foreground">Sessions</div>
            <div className="text-sm font-medium text-foreground tabular-nums mt-0.5">{logs.length}</div>
          </div>
          <div className="bg-surface-2/60 p-2.5 rounded-lg border border-border">
            <div className="text-xs text-muted-foreground">Weight</div>
            <div className="text-sm font-medium text-foreground tabular-nums mt-0.5">
              {latestMetric ? `${latestMetric.weightKg} kg` : '—'}
            </div>
          </div>
          <button
            onClick={() => {
              haptics.medium();
              sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
              onNavigate('gym');
            }}
            className="bg-surface-2 hover:bg-surface-3 border border-border text-foreground font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 p-2 transition-colors press-scale"
          >
            <Zap className="w-3.5 h-3.5 text-primary" strokeWidth={1.6} /> Start
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Main Dashboard ── */
export function DashboardModule({
  expenses, onNavigate, onUpdateExpense, onDeleteExpense, onDeleteAll, onBatchDelete, onBatchStatus, settings
}: DashboardModuleProps) {
  const [tab, setTab] = useState<'overview' | 'gym' | 'vehicle' | 'watchlist'>('overview');
  const [timeframe, setTimeframe] = useState<'month' | 'all'>('month');
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);
  const [isWrappedBannerVisible, setIsWrappedBannerVisible] = useState(() => !wrappedService.isMonthDismissedOrViewed());

  useEffect(() => {
    const handleStatus = () => {
      setIsWrappedBannerVisible(!wrappedService.isMonthDismissedOrViewed());
    };
    window.addEventListener('wrapped-status-changed', handleStatus);
    return () => window.removeEventListener('wrapped-status-changed', handleStatus);
  }, []);

  const filteredExpenses = useMemo(() => {
    if (timeframe === 'all') return expenses;
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth();
    return expenses.filter(e => {
      if (!e.date) return false;
      const match = e.date.match(/^(\d{4})-(\d{2})/);
      if (match) {
        const y = parseInt(match[1], 10);
        const m = parseInt(match[2], 10) - 1;
        return y === currYear && m === currMonth;
      }
      const d = new Date(e.date);
      return d.getFullYear() === currYear && d.getMonth() === currMonth;
    });
  }, [expenses, timeframe]);

  const personalAmount   = useMemo(() => filteredExpenses.filter(e => !e.isReimbursement).reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const reimbursableAmt  = useMemo(() => filteredExpenses.filter(e => e.isReimbursement).reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const pendingAmount    = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'pending').reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const reimbursedAmount = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'reimbursed').reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);

  const vehicleSummaries = useMemo(() => {
    const vList = mileageService.getVehicles();
    const fLogs = fuelService.getLogs();
    return vList.map(v => {
      const vLogs     = fLogs.filter(l => l.vehicleId === v.id);
      const economies = vLogs.filter(l => l.economy).map(l => l.economy!);
      const avgEco    = economies.length > 0 ? economies.reduce((s, e) => s + e, 0) / economies.length : 0;
      const totalDist = vLogs.reduce((s, l) => s + (l.distanceSinceLast || 0), 0);
      const totalCost = vLogs.reduce((s, l) => s + l.totalCost, 0);
      return { ...v, avgEco, trend: vLogs[0]?.economyTrend || 0, totalDist, totalCost };
    }).sort((a, b) => b.totalDist - a.totalDist);
  }, [expenses]);

  const vehicleStats = useMemo(() => {
    const totalDist = vehicleSummaries.reduce((s, v) => s + v.totalDist, 0);
    const totalCost = vehicleSummaries.reduce((s, v) => s + v.totalCost, 0);
    const overallEco = vehicleSummaries.filter(v => v.avgEco > 0).reduce((s, v) => s + v.avgEco, 0)
      / Math.max(1, vehicleSummaries.filter(v => v.avgEco > 0).length);
    return { totalDist, totalCost, overallEco, costPerKm: totalDist > 0 ? totalCost / totalDist : 0 };
  }, [vehicleSummaries]);

  const smartInsights = useMemo(() => {
    const insights: Array<{
      id: string;
      title: string;
      description: string;
      type: 'info' | 'warning' | 'success';
      actionLabel?: string;
      onClick?: () => void;
    }> = [];

    insights.push({
      id: 'monthly-wrapped-story',
      title: 'Monthly summary',
      description: 'Review your monthly spending, workout volume, and lifestyle highlights in a 6-part recap.',
      type: 'info',
      actionLabel: 'Open reel',
      onClick: () => {
        haptics.medium();
        audio.shimmer?.();
        setIsWrappedOpen(true);
      }
    });

    if (pendingAmount > 2000) {
      insights.push({
        id: 'pending-claims',
        title: 'Pending claims',
        description: `You have ₹${pendingAmount.toLocaleString('en-IN')} in pending reimbursement claims.`,
        type: 'warning',
        actionLabel: 'View claims',
        onClick: () => onNavigate('reimbursements')
      });
    }

    const budgets = settings.budgets || [];
    if (budgets.length > 0) {
      const spentByCategory: Record<string, number> = {};
      filteredExpenses.forEach(e => {
        const cat = e.category || 'Other';
        spentByCategory[cat] = (spentByCategory[cat] || 0) + calculateUserShare(e);
      });

      budgets.forEach((b: any) => {
        const spent = spentByCategory[b.category] || 0;
        const limit = b.limit || 1;
        const pct = (spent / limit) * 100;
        if (pct >= 85) {
          insights.push({
            id: `budget-${b.category}`,
            title: 'Budget alert',
            description: `${b.category} budget is at ${Math.round(pct)}% (₹${spent.toLocaleString('en-IN')} of ₹${limit.toLocaleString('en-IN')}).`,
            type: 'warning',
            actionLabel: 'Manage',
            onClick: () => onNavigate('settings')
          });
        }
      });
    }

    if (filteredExpenses.length > 0) {
      const spentByCategory: Record<string, number> = {};
      filteredExpenses.forEach(e => {
        const cat = e.category || 'Other';
        spentByCategory[cat] = (spentByCategory[cat] || 0) + calculateUserShare(e);
      });

      let topCat = '';
      let topAmount = 0;
      Object.entries(spentByCategory).forEach(([cat, amt]) => {
        if (amt > topAmount) {
          topAmount = amt;
          topCat = cat;
        }
      });

      if (topCat && topAmount > 1000) {
        insights.push({
          id: 'top-spending',
          title: 'Top category',
          description: `Highest spend is in ${topCat} at ₹${topAmount.toLocaleString('en-IN')}.`,
          type: 'info',
          actionLabel: 'Details',
          onClick: () => onNavigate('expenses')
        });
      }
    }

    const vehicles = mileageService.getVehicles();
    const logs = fuelService.getLogs();
    vehicles.forEach(v => {
      if (v.serviceInterval && v.lastServiceOdo) {
        const vLogs = logs.filter(l => l.vehicleId === v.id);
        const latestOdo = vLogs.length > 0 ? vLogs[0].odometer : 0;
        const kms = latestOdo - v.lastServiceOdo;
        if (kms >= v.serviceInterval * 0.9) {
          insights.push({
            id: `vehicle-service-${v.id}`,
            title: 'Service due',
            description: `${v.name} is approaching service (${kms.toLocaleString()} km since last service).`,
            type: 'warning',
            actionLabel: 'Garage',
            onClick: () => onNavigate('vehicle')
          });
        }
      }
    });

    if (insights.length === 0) {
      insights.push({
        id: 'no-alerts',
        title: 'All clear',
        description: 'Budgets and claims are up to date.',
        type: 'success'
      });
    }

    return insights;
  }, [filteredExpenses, pendingAmount, settings.budgets, onNavigate]);

  const [analyticsMode, setAnalyticsMode] = useState<'trends' | 'categories' | 'budgets'>('trends');

  const mediaStats = useMemo(() => {
    const all = mediaService.getMedia();
    const toWatch  = all.filter(m => m.status === 'to_watch');
    const watching = all.filter(m => m.status === 'watching');
    const watched  = all.filter(m => m.status === 'watched');
    const rated    = all.filter(m => m.rating);
    const avgRating = rated.length
      ? rated.reduce((s, m) => s + (m.rating ?? 0), 0) / rated.length
      : 0;
    const genreCounts: Record<string, number> = {};
    all.forEach(m => m.genres.forEach(g => { genreCounts[g] = (genreCounts[g] || 0) + 1; }));
    const topGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const platformCounts: Record<string, number> = {};
    all.forEach(m => {
      const p = m.platform || 'none';
      platformCounts[p] = (platformCounts[p] || 0) + 1;
    });
    const topPlatforms = Object.entries(platformCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topRated = [...watched].filter(m => m.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 3);
    return { all, toWatch, watching, watched, rated, avgRating, topGenres, topPlatforms, topRated };
  }, [tab]);

  return (
    <div className="space-y-4">

      <AnimatePresence>
        {isWrappedBannerVisible && (
          <motion.div
            initial={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <MonthlyWrappedBanner
              onOpenWrapped={() => {
                setIsWrappedBannerVisible(false);
                setIsWrappedOpen(true);
              }}
              onDismiss={() => setIsWrappedBannerVisible(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Row: Balance Ledger + Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <BalanceHeroCard
          filteredExpenses={filteredExpenses}
          timeframe={timeframe}
          setTimeframe={setTimeframe}
          onNavigate={onNavigate}
          onOpenWrapped={() => setIsWrappedOpen(true)}
        />
        <SmartInsightsCard insights={smartInsights} />
      </div>

      {/* Quick Actions */}
      <QuickActions onNavigate={onNavigate} />

      {/* Sub-view Switcher */}
      <div className="flex bg-surface-2 p-1 rounded-xl border border-border gap-1 overflow-x-auto no-scrollbar">
        {([
          { id: 'overview', label: 'Overview', icon: PieChart },
          { id: 'gym', label: 'Gym', icon: Dumbbell },
          { id: 'vehicle', label: 'Vehicle', icon: Car },
          { id: 'watchlist', label: 'Watchlist', icon: Clapperboard },
        ] as const).map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => { haptics.selection(); setTab(item.id); }}
              className={cn(
                'flex-1 h-8 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap px-3',
                active
                  ? 'bg-card text-foreground border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Overview Tab ── */}
      {tab === 'overview' && (
        <div className="space-y-4">
          {/* 4-column compact KPI row on desktop, 2x2 on mobile */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiWidget label="Personal" value={personalAmount} />
            <KpiWidget label="Claims" value={reimbursableAmt} />
            <KpiWidget label="Pending" value={pendingAmount} />
            <KpiWidget label="Settled" value={reimbursedAmount} />
          </div>

          {/* Main Analytics Chart */}
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-medium text-foreground">Spending</h3>
              <div className="flex bg-surface-2 p-0.5 rounded-lg border border-border">
                {(['trends', 'categories', 'budgets'] as const).map((mode) => {
                  if (mode === 'budgets' && (settings.budgets || []).length === 0) return null;
                  return (
                    <button
                      key={mode}
                      onClick={() => { haptics.selection(); setAnalyticsMode(mode); }}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                        analyticsMode === mode
                          ? 'bg-card text-foreground border border-border'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {mode === 'trends' ? 'Trend' : mode === 'categories' ? 'Category' : 'Budgets'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-[220px] flex flex-col justify-center">
              {analyticsMode === 'trends' && <SpendingTrendChart expenses={filteredExpenses} />}
              {analyticsMode === 'categories' && <CategoryRings expenses={filteredExpenses} />}
              {analyticsMode === 'budgets' && (
                <BudgetTracker
                  expenses={expenses}
                  budgets={settings.budgets || []}
                  onManage={() => onNavigate('settings')}
                />
              )}
            </div>
          </div>

          {/* Recent Expenses */}
          {expenses.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <SectionHeader title="Recent activity" action="See all" onAction={() => onNavigate('expenses')} />
              <ExpenseList
                expenses={expenses.slice(0, 5)}
                showTypeTabs={false}
                onUpdateExpense={onUpdateExpense}
                onDeleteExpense={onDeleteExpense}
                onDeleteAll={onDeleteAll}
                onBatchDelete={onBatchDelete}
                onBatchStatus={onBatchStatus}
              />
            </div>
          )}

          {/* Empty state */}
          {expenses.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-10 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-surface-2 border border-border flex items-center justify-center">
                <Receipt className="h-5 w-5 text-muted-foreground" strokeWidth={1.6} />
              </div>
              <div>
                <h3 className="font-medium text-sm text-foreground">No expenses yet</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Add your first expense to start tracking spending and reimbursements.
                </p>
              </div>
            </div>
          )}

          <GymSummaryWidget onNavigate={onNavigate} />
        </div>
      )}

      {/* ── Gym Tab ── */}
      {tab === 'gym' && (
        <div className="space-y-4">
          <GymDashboard />
        </div>
      )}

      {/* ── Vehicle Tab ── */}
      {tab === 'vehicle' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiWidget label="Distance" value={vehicleStats.totalDist} prefix="" suffix="km" />
            <KpiWidget label="Fuel spend" value={vehicleStats.totalCost} />
            <KpiWidget label="Avg economy" value={vehicleStats.overallEco} prefix="" suffix="km/l" decimals={1} />
            <KpiWidget label="Cost per km" value={vehicleStats.costPerKm} decimals={2} />
          </div>

          {vehicleSummaries.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <SectionHeader title="Vehicle efficiency" action="Garage" onAction={() => onNavigate('vehicle')} />
              <div className="space-y-4">
                {vehicleSummaries.map(v => (
                  <div key={v.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {v.icon === 'car'
                          ? <Car className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
                          : <Bike className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />}
                        <span className="text-sm font-medium text-foreground">{v.name}</span>
                      </div>
                      <span className="text-sm font-medium tabular-nums text-foreground">
                        {v.avgEco.toFixed(1)} <span className="text-xs text-muted-foreground font-normal">km/l</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${Math.min(100, (v.avgEco / 20) * 100)}%` }}
                        className={cn('h-full rounded-full transition-all duration-300', v.trend >= 0 ? 'bg-success' : 'bg-warning')}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <SectionHeader title="Economy trend" />
            <VehicleEfficiencyChart logs={fuelService.getLogs()} vehicles={mileageService.getVehicles()} />
          </div>

          <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <SectionHeader title="Fuel spend" />
            <FuelCostChart logs={fuelService.getLogs()} />
          </div>

          <button
            onClick={() => onNavigate('vehicle')}
            className="w-full py-3 rounded-xl bg-surface-2 border border-border hover:bg-surface-3 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-foreground"
          >
            <span>Open garage</span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* ── Watchlist Tab ── */}
      {tab === 'watchlist' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiWidget label="Total" value={mediaStats.all.length} prefix="" />
            <KpiWidget label="To watch" value={mediaStats.toWatch.length} prefix="" />
            <KpiWidget label="Watching" value={mediaStats.watching.length} prefix="" />
            <KpiWidget label="Watched" value={mediaStats.watched.length} prefix="" />
          </div>

          {mediaStats.all.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Average rating</span>
                <div className="flex items-center gap-1.5">
                  <Star className="h-4 w-4 text-warning fill-warning" />
                  <span className="text-xl font-medium tabular-nums text-foreground">
                    {mediaStats.avgRating > 0 ? mediaStats.avgRating.toFixed(1) : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground">/ 5</span>
                </div>
                <span className="text-xs text-muted-foreground font-mono">{mediaStats.rated.length} rated</span>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">Completion</span>
                <div className="text-xl font-medium tabular-nums text-foreground">
                  {mediaStats.all.length > 0
                    ? Math.round((mediaStats.watched.length / mediaStats.all.length) * 100)
                    : 0}%
                </div>
                <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${mediaStats.all.length > 0 ? (mediaStats.watched.length / mediaStats.all.length) * 100 : 0}%` }}
                    className="h-full rounded-full bg-primary transition-all duration-300"
                  />
                </div>
              </div>
            </div>
          )}

          {mediaStats.topGenres.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3">
              <SectionHeader title="Top genres" />
              <div className="space-y-2.5">
                {mediaStats.topGenres.map(([genre, count]) => (
                  <div key={genre} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{genre}</span>
                      <span className="font-mono text-muted-foreground tabular-nums">{count}</span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${(count / mediaStats.all.length) * 100}%` }}
                        className="h-full rounded-full bg-primary transition-all duration-300"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mediaStats.topPlatforms.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3">
              <SectionHeader title="By platform" />
              <div className="flex flex-wrap gap-2">
                {mediaStats.topPlatforms.map(([platform, count]) => (
                  <div key={platform} className="flex items-center gap-2 bg-surface-2 border border-border rounded-lg px-3 py-2">
                    <span className="text-xs font-medium capitalize text-foreground">
                      {platform === 'none' ? 'Unknown' : platform}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mediaStats.all.length > 0 && (() => {
            const movies = mediaStats.all.filter(m => m.type === 'movie').length;
            const series = mediaStats.all.filter(m => m.type === 'series').length;
            const moviePct = Math.round((movies / mediaStats.all.length) * 100);
            return (
              <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3">
                <SectionHeader title="Movies vs series" />
                <div className="flex items-center gap-3">
                  <Film className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.6} />
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-medium mb-1.5">
                      <span className="text-foreground tabular-nums">{movies} Movies</span>
                      <span className="text-muted-foreground tabular-nums">{series} Series</span>
                    </div>
                    <div className="h-2 w-full bg-surface-2 rounded-full overflow-hidden flex gap-0.5">
                      <div style={{ width: `${moviePct}%` }} className="h-full bg-primary rounded-l-full" />
                      <div style={{ width: `${100 - moviePct}%` }} className="h-full bg-surface-4 rounded-r-full" />
                    </div>
                  </div>
                  <Tv className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.6} />
                </div>
              </div>
            );
          })()}

          {mediaStats.topRated.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3">
              <SectionHeader title="Top rated" action="Watchlist" onAction={() => onNavigate('media')} />
              <div className="space-y-2.5">
                {mediaStats.topRated.map((m, i) => (
                  <div key={m.id} className="flex items-center gap-3">
                    <span className="text-xs font-mono text-muted-foreground w-5 shrink-0 tabular-nums">#{i + 1}</span>
                    {m.posterUrl
                      ? <img src={m.posterUrl} alt={m.title} className="h-10 w-7 object-cover rounded shrink-0 border border-border" />
                      : <div className="h-10 w-7 rounded bg-surface-2 border border-border flex items-center justify-center text-muted-foreground shrink-0">{m.type === 'movie' ? <Film className="h-3.5 w-3.5" /> : <Tv className="h-3.5 w-3.5" />}</div>
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate text-foreground">{m.title}</p>
                      <div className="flex gap-0.5 mt-0.5">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star key={idx} className={cn('h-3 w-3', idx < (m.rating ?? 0) ? 'text-warning fill-warning' : 'text-muted-foreground/25')} />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mediaStats.all.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-10 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-surface-2 border border-border flex items-center justify-center">
                <Clapperboard className="h-5 w-5 text-muted-foreground" strokeWidth={1.6} />
              </div>
              <div>
                <h3 className="font-medium text-sm text-foreground">No watchlist items</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Add movies or series in the Watchlist tab to track what you want to watch.
                </p>
              </div>
            </div>
          )}

          <button
            onClick={() => onNavigate('media')}
            className="w-full py-3 rounded-xl bg-surface-2 border border-border hover:bg-surface-3 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-foreground"
          >
            <span>Open watchlist</span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
          </button>
        </div>
      )}

      <MonthlyWrappedModal
        isOpen={isWrappedOpen}
        onClose={() => setIsWrappedOpen(false)}
      />
    </div>
  );
}
