import { useMemo, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Receipt, ChevronRight, ChevronLeft, AlertTriangle, Lightbulb,
  CheckCircle2, Dumbbell, Car, Bike, Clapperboard, Film, Tv, Star,
  PieChart, Briefcase, BarChart3, ArrowRight, Zap,
  Plus, Users, Plane, Bell, TrendingUp, Flame
} from 'lucide-react';
import { Expense } from '@/types/expense';
import { cn, calculateUserShare, formatCurrency } from '@/lib/utils';
import { getCategoryConfig } from '@/lib/categories';
import { ExpenseDetailView } from '@/components/ExpenseDetailView';
import { ExpenseForm } from '@/components/expense-form';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mileageService, fuelService } from '@/lib/modules-storage';
import { CategoryRings } from '@/components/category-rings';
import { SpendingTrendChart, VehicleEfficiencyChart, FuelCostChart } from '@/components/analytics-charts';
import { BudgetTracker } from '@/components/budget-tracker';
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

const DAILY_GREETINGS = [
  'Namaste',
  'Bonjour',
  'Hola',
  'Konnichiwa',
  'Ciao',
  'Olá',
  'Guten Tag',
  'Vanakkam',
  'Annyeong',
  'Sawasdee',
  'Hej',
  'Marhaba',
  'Aloha',
  'Sat Sri Akal',
  'Shalom',
  'Kalispera',
  'Hallo',
  'Cześć',
  'Szia',
  'Selamat',
  'Habari',
  'Zdravstvuyte',
  'Nǐ hǎo',
  'Merhaba',
  'Dia duit',
  'Terve',
  'Bună',
  'Ahoj',
  'Kamusta',
  'Bula',
  'Kia ora',
];

function getDailyGreeting(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return DAILY_GREETINGS[dayOfYear % DAILY_GREETINGS.length];
}

/* ── Compact, Welcoming Dashboard Header ── */
function DashboardHeader({
  timeframe,
  setTimeframe,
  onNavigate,
  onOpenWrapped,
  hasUnreadWrapped,
}: {
  timeframe: 'month' | 'all';
  setTimeframe: (t: 'month' | 'all') => void;
  onNavigate: (t: any) => void;
  onOpenWrapped?: () => void;
  hasUnreadWrapped?: boolean;
}) {
  const userProfile = settingsService.get().userProfile;
  const avatarIcon = userProfile?.avatarIcon || 'Zap';
  const userName = userProfile?.name?.trim();
  const dailyGreeting = getDailyGreeting();
  const periodTitle = timeframe === 'month'
    ? new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'All time';

  return (
    <header className="flex items-center justify-between gap-3 py-1">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            onNavigate('settings');
          }}
          title="Profile & settings"
          aria-label="Profile & settings"
          className="shrink-0 rounded-xl transition-opacity hover:opacity-85 active:scale-95"
        >
          <UserAvatarIcon
            iconId={avatarIcon}
            className="h-10 w-10 rounded-xl bg-surface-2 bg-none border border-border text-foreground shadow-none"
            iconClassName="h-4 w-4 text-muted-foreground"
          />
        </button>

        <div className="min-w-0 select-none">
          <h1
            className="text-[15px] font-semibold text-foreground leading-tight truncate cursor-default"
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
            {userName ? `${dailyGreeting}, ${userName}` : dailyGreeting}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 leading-none truncate">
            {periodTitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div
          role="group"
          aria-label="Timeframe filter"
          className="flex items-center bg-surface-2 p-0.5 rounded-xl border border-border"
        >
          {(['month', 'all'] as const).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => { haptics.selection(); setTimeframe(t); }}
              className={cn(
                'px-3 py-1 rounded-[9px] text-xs font-medium transition-colors duration-150 min-h-[30px]',
                timeframe === t
                  ? 'bg-surface-4 text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t === 'month' ? 'Month' : 'All'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            haptics.medium();
            audio.shimmer?.();
            onOpenWrapped?.();
          }}
          className="relative h-9 w-9 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shrink-0 press-scale"
          title="Monthly recap"
          aria-label="Monthly recap"
        >
          <Bell className="h-4 w-4" strokeWidth={1.65} />
          {hasUnreadWrapped && (
            <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </button>
      </div>
    </header>
  );
}

/* ── Main Financial Overview Card ── */
function BalanceHeroCard({
  filteredExpenses,
  timeframe,
  onNavigate,
}: {
  filteredExpenses: Expense[];
  timeframe: 'month' | 'all';
  onNavigate: (t: any) => void;
}) {
  const total     = useMemo(() => filteredExpenses.reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const personal  = useMemo(() => filteredExpenses.filter(e => !e.isReimbursement).reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const pending   = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'pending').reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);
  const recovered = useMemo(() => filteredExpenses.filter(e => e.isReimbursement && e.status === 'reimbursed').reduce((s, e) => s + calculateUserShare(e), 0), [filteredExpenses]);

  const personalPct  = total > 0 ? (personal / total) * 100 : 0;
  const pendingPct   = total > 0 ? (pending / total) * 100 : 0;
  const recoveredPct = total > 0 ? (recovered / total) * 100 : 0;

  const totalBudget = useMemo(() => {
    const budgets = settingsService.get().budgets || [];
    return budgets.reduce((sum: number, b: any) => sum + (b.limit || 0), 0);
  }, []);
  const budgetPct = totalBudget > 0 ? Math.min(100, Math.round((total / totalBudget) * 100)) : 0;

  return (
    <section
      aria-label="Financial overview"
      className="relative overflow-hidden rounded-[22px] p-5 sm:p-6 flex flex-col justify-between gap-5 text-white shadow-glow bg-indigo-gradient"
    >
      {/* Subtle geometric ring accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full border border-white/15 bg-white/[0.04]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 -top-4 h-24 w-24 rounded-full border border-white/10"
      />

      <div className="relative z-10 space-y-4">
        {/* Top Meta Row */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-white/80">
            {timeframe === 'month' ? 'Total expenses · This month' : 'Total expenses · All time'}
          </span>

          <button
            type="button"
            onClick={() => { haptics.selection(); onNavigate('expenses'); }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium text-white transition-colors shrink-0 press-scale"
          >
            <Receipt className="h-3.5 w-3.5 text-white" strokeWidth={1.75} />
            <span className="tabular-nums">
              {filteredExpenses.length} {filteredExpenses.length === 1 ? 'transaction' : 'transactions'}
            </span>
          </button>
        </div>

        {/* Hero Currency Amount */}
        <div className="font-display text-[36px] sm:text-[42px] font-semibold text-white tracking-tight leading-none tabular-nums">
          ₹<AnimatedNumber value={total} />
        </div>

        {/* Spending Progress Indicator */}
        {totalBudget > 0 && timeframe === 'month' ? (
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs text-white/80 tabular-nums">
              <span>Monthly budget</span>
              <span className="font-medium text-white">
                {budgetPct}% <span className="text-white/75 font-normal">of ₹{totalBudget.toLocaleString('en-IN')}</span>
              </span>
            </div>
            <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
              <div
                style={{ width: `${budgetPct}%` }}
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  budgetPct >= 90 ? 'bg-[#E3A440]' : 'bg-white'
                )}
              />
            </div>
          </div>
        ) : total > 0 ? (
          <div className="space-y-1.5 pt-0.5">
            <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden flex gap-0.5">
              {personalPct > 0 && (
                <div
                  style={{ width: `${personalPct}%` }}
                  className="h-full bg-white/95 rounded-full transition-all duration-300"
                />
              )}
              {pendingPct > 0 && (
                <div
                  style={{ width: `${pendingPct}%` }}
                  className="h-full bg-[#E3A440] rounded-full transition-all duration-300"
                />
              )}
              {recoveredPct > 0 && (
                <div
                  style={{ width: `${recoveredPct}%` }}
                  className="h-full bg-[#36A66B] rounded-full transition-all duration-300"
                />
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Supporting Financial Metrics Strip */}
      <div className="relative z-10 grid grid-cols-3 divide-x divide-white/15 pt-3 border-t border-white/15">
        {[
          { label: 'Personal', value: personal, dot: 'bg-white', tab: 'expenses' },
          { label: 'Pending', value: pending, dot: 'bg-[#E3A440]', tab: 'reimbursements' },
          { label: 'Settled', value: recovered, dot: 'bg-[#36A66B]', tab: 'reimbursements' },
        ].map((stat, idx) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => {
              haptics.selection();
              onNavigate(stat.tab);
            }}
            className={cn(
              'text-left transition-opacity hover:opacity-85 active:opacity-70 py-0.5',
              idx === 0 ? 'pr-2' : idx === 1 ? 'px-3' : 'pl-3'
            )}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', stat.dot)} />
              <span className="text-[11px] font-medium text-white/80 truncate">{stat.label}</span>
            </div>
            <p className="font-display text-[15px] sm:text-base font-semibold text-white tabular-nums leading-tight truncate">
              ₹<AnimatedNumber value={stat.value} />
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ── Monthly Insights Card ── */
function SmartInsightsCard({
  insights,
  onViewInsights,
}: {
  insights: Array<{
    id: string;
    title: string;
    description: string;
    type: 'info' | 'warning' | 'success' | 'fitness';
    actionLabel?: string;
    onClick?: () => void;
  }>;
  onViewInsights: () => void;
}) {
  const [index, setIndex] = useState(0);
  const current = insights[index] || insights[0];

  if (!current) return null;

  const typeConfig = {
    info: { icon: Lightbulb, text: 'text-primary', bg: 'bg-primary/12' },
    warning: { icon: AlertTriangle, text: 'text-warning', bg: 'bg-warning/12' },
    success: { icon: CheckCircle2, text: 'text-success', bg: 'bg-success/12' },
    fitness: { icon: Flame, text: 'text-success', bg: 'bg-success/12' },
  }[current.type];

  const Icon = typeConfig.icon;

  return (
    <section
      aria-label="Monthly insights"
      className="rounded-[20px] border border-border bg-card p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3.5"
    >
      <div className="flex items-start gap-3">
        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5', typeConfig.bg)}>
          <Icon className={cn('h-4 w-4', typeConfig.text)} strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">{current.title}</h3>
            {insights.length > 1 && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => { setIndex((prev) => (prev - 1 + insights.length) % insights.length); haptics.selection(); }}
                  className="h-7 w-7 rounded-lg hover:bg-surface-2 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
                  aria-label="Previous insight"
                >
                  <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
                <span className="text-[11px] font-mono text-muted-foreground px-1 tabular-nums">
                  {index + 1}/{insights.length}
                </span>
                <button
                  type="button"
                  onClick={() => { setIndex((prev) => (prev + 1) % insights.length); haptics.selection(); }}
                  className="h-7 w-7 rounded-lg hover:bg-surface-2 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
                  aria-label="Next insight"
                >
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            )}
          </div>
          <p className="text-[13px] text-foreground leading-relaxed mt-1 line-clamp-2">
            {current.description}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border/70">
        {current.actionLabel && current.onClick ? (
          <button
            type="button"
            onClick={current.onClick}
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors py-1"
          >
            {current.actionLabel}
          </button>
        ) : (
          <span className="text-[11px] text-subtle-foreground">Monthly summary</span>
        )}
        <button
          type="button"
          onClick={() => {
            haptics.medium();
            audio.shimmer?.();
            onViewInsights();
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/15 transition-colors ml-auto"
        >
          <span>View insights</span>
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
    </section>
  );
}

/* ── Quick Actions Strip ── */
function QuickActions({ onNavigate }: { onNavigate: (t: any) => void }) {
  const actions = [
    { label: 'Expenses', icon: Receipt, tab: 'expenses', tone: 'bg-primary/12 text-primary border-primary/20' },
    { label: 'Claims', icon: Briefcase, tab: 'reimbursements', tone: 'bg-warning/12 text-warning border-warning/20' },
    { label: 'Live Gym', icon: Dumbbell, tab: 'gym', tone: 'bg-success/12 text-success border-success/20' },
    { label: 'Splits', icon: Users, tab: 'splits', tone: 'bg-surface-2 text-foreground border-border' },
    { label: 'Charts', icon: BarChart3, tab: 'analytics', tone: 'bg-info/12 text-info border-info/20' },
    { label: 'Garage', icon: Car, tab: 'vehicle', tone: 'bg-surface-2 text-muted-foreground border-border' },
    { label: 'Trips', icon: Plane, tab: 'trips', tone: 'bg-lavender/12 text-lavender border-lavender/20' },
  ];

  return (
    <section aria-label="Quick actions" className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-xs font-semibold text-muted-foreground tracking-wide">Quick actions</h2>
      </div>
      <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        <button
          type="button"
          onClick={() => {
            haptics.medium();
            window.dispatchEvent(new CustomEvent('app-deep-link', { detail: { url: 'add-expense' } }));
          }}
          className="flex flex-col items-center gap-1.5 min-w-[58px] shrink-0 group press-scale"
        >
          <div className="h-12 w-12 rounded-2xl border border-dashed border-primary/50 bg-primary/10 group-hover:bg-primary/15 flex items-center justify-center text-primary transition-colors">
            <Plus className="h-5 w-5" strokeWidth={1.9} />
          </div>
          <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">
            Add New
          </span>
        </button>

        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => {
              haptics.selection();
              if (a.tab === 'gym') {
                sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
                window.dispatchEvent(new CustomEvent('start-live-workout'));
              }
              onNavigate(a.tab);
            }}
            className="flex flex-col items-center gap-1.5 min-w-[58px] shrink-0 group press-scale"
          >
            <div className={cn(
              'h-12 w-12 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-[1.03]',
              a.tone
            )}>
              <a.icon className="h-[19px] w-[19px]" strokeWidth={1.75} />
            </div>
            <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">
              {a.label}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ── Financial Stat Card ── */
function KpiWidget({
  label,
  value,
  prefix = '₹',
  suffix = '',
  decimals = 0,
  accent,
}: {
  label: string;
  value: number;
  icon?: any;
  color?: string;
  delay?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  accent?: 'primary' | 'warning' | 'success';
}) {
  const dotColor = accent === 'warning'
    ? 'bg-warning'
    : accent === 'success'
      ? 'bg-success'
      : accent === 'primary'
        ? 'bg-primary'
        : null;

  return (
    <div className="rounded-[18px] border border-border bg-card p-4 shadow-sm flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        {dotColor && <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotColor)} />}
        <span className="text-xs font-medium text-muted-foreground truncate">{label}</span>
      </div>
      <div className="font-display text-lg sm:text-xl font-semibold tracking-tight text-foreground tabular-nums">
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
    <section
      aria-label="Gym and fitness"
      className="rounded-[20px] border border-border bg-card p-4 sm:p-5 shadow-sm space-y-3.5"
    >
      <div className="flex items-center justify-between border-b border-border/70 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-success/12 flex items-center justify-center">
            <Dumbbell className="w-3.5 h-3.5 text-success" strokeWidth={1.8} />
          </div>
          <h3 className="text-sm font-semibold text-foreground">Gym & fitness</h3>
        </div>
        <button
          type="button"
          onClick={() => { haptics.selection(); onNavigate('gym'); }}
          className="flex items-center gap-0.5 text-xs font-medium text-primary hover:text-primary-hover transition-colors py-1 px-1.5 rounded-md hover:bg-surface-2"
        >
          Open gym <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {activeWorkout ? (
        <div className="bg-surface-2 border border-border rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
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
            type="button"
            onClick={() => {
              haptics.medium();
              sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
              onNavigate('gym');
            }}
            className="w-full sm:w-auto min-h-[44px] bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors text-center press-scale"
          >
            Resume workout
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-surface-2/80 px-3 py-2.5 rounded-xl border border-border/70">
            <div className="text-[11px] font-medium text-muted-foreground">Sessions</div>
            <div className="font-display text-base font-semibold text-foreground tabular-nums mt-0.5">{logs.length}</div>
          </div>
          <div className="bg-surface-2/80 px-3 py-2.5 rounded-xl border border-border/70">
            <div className="text-[11px] font-medium text-muted-foreground">Weight</div>
            <div className="font-display text-base font-semibold text-foreground tabular-nums mt-0.5">
              {latestMetric ? `${latestMetric.weightKg} kg` : '—'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              haptics.medium();
              sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
              onNavigate('gym');
            }}
            className="min-h-[44px] bg-primary/12 hover:bg-primary/20 border border-primary/25 text-primary font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 px-3 transition-colors press-scale"
          >
            <Zap className="w-3.5 h-3.5" strokeWidth={1.8} /> Start workout
          </button>
        </div>
      )}
    </section>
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
      type: 'info' | 'warning' | 'success' | 'fitness';
      actionLabel?: string;
      onClick?: () => void;
    }> = [];

    if (pendingAmount > 2000) {
      insights.push({
        id: 'pending-claims',
        title: 'Pending claims',
        description: `You have ₹${pendingAmount.toLocaleString('en-IN')} awaiting reimbursement settlement.`,
        type: 'warning',
        actionLabel: 'Review claims',
        onClick: () => onNavigate('reimbursements')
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

      if (topCat && topAmount > 0) {
        const catLabel = getCategoryConfig(topCat).label || topCat;
        insights.push({
          id: 'top-spending',
          title: 'Spending pattern',
          description: `${catLabel} leads this period at ₹${topAmount.toLocaleString('en-IN')} across your tracked entries.`,
          type: 'info',
          actionLabel: 'View expenses',
          onClick: () => onNavigate('expenses')
        });
      }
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
            actionLabel: 'Manage budgets',
            onClick: () => onNavigate('settings')
          });
        }
      });
    }

    const gymLogs = gymService.getWorkoutLogs();
    if (gymLogs.length > 0) {
      const now = new Date();
      const thisMonthWorkouts = gymLogs.filter(w => {
        const d = new Date(w.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
      insights.push({
        id: 'gym-highlight',
        title: 'Fitness highlight',
        description: thisMonthWorkouts.length > 0
          ? `${thisMonthWorkouts.length} workout ${thisMonthWorkouts.length === 1 ? 'session' : 'sessions'} logged this month (${gymLogs.length} total).`
          : `${gymLogs.length} total workout ${gymLogs.length === 1 ? 'session' : 'sessions'} tracked. Ready for your next lift.`,
        type: 'fitness',
        actionLabel: 'Open gym',
        onClick: () => onNavigate('gym')
      });
    }

    const watchlist = mediaService.getMedia();
    const watchingCount = watchlist.filter(m => m.status === 'watching').length;
    if (watchingCount > 0) {
      insights.push({
        id: 'lifestyle-watchlist',
        title: 'Lifestyle highlight',
        description: `Currently watching ${watchingCount} ${watchingCount === 1 ? 'title' : 'titles'} in your watchlist.`,
        type: 'info',
        actionLabel: 'Open watchlist',
        onClick: () => onNavigate('media')
      });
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
            actionLabel: 'Open garage',
            onClick: () => onNavigate('vehicle')
          });
        }
      }
    });

    insights.push({
      id: 'monthly-wrapped-story',
      title: 'Monthly summary',
      description: 'Review your monthly spending, workout volume, and lifestyle highlights in a 6-part recap.',
      type: 'info',
    });

    return insights;
  }, [filteredExpenses, pendingAmount, settings.budgets, onNavigate]);

  const [analyticsMode, setAnalyticsMode] = useState<'trends' | 'categories' | 'budgets'>('trends');
  const [selectedRecentExpense, setSelectedRecentExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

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
    <div className="space-y-5">
      {/* Compact Header */}
      <DashboardHeader
        timeframe={timeframe}
        setTimeframe={setTimeframe}
        onNavigate={onNavigate}
        onOpenWrapped={() => setIsWrappedOpen(true)}
        hasUnreadWrapped={isWrappedBannerVisible}
      />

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

      {/* Primary Financial Overview + Monthly Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7">
          <BalanceHeroCard
            filteredExpenses={filteredExpenses}
            timeframe={timeframe}
            onNavigate={onNavigate}
          />
        </div>
        <div className="lg:col-span-5 flex flex-col justify-between">
          <SmartInsightsCard
            insights={smartInsights}
            onViewInsights={() => setIsWrappedOpen(true)}
          />
        </div>
      </div>

      {/* Quick Actions */}
      <QuickActions onNavigate={onNavigate} />

      {/* Main Dashboard Navigation / Categories */}
      <div
        role="tablist"
        aria-label="Dashboard categories"
        className="flex bg-surface-2 p-1 rounded-2xl border border-border gap-1 overflow-x-auto no-scrollbar"
      >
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
              role="tab"
              aria-selected={active}
              onClick={() => { haptics.selection(); setTab(item.id); }}
              className={cn(
                'relative flex-1 min-h-[40px] rounded-xl text-xs font-medium transition-colors duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap px-3',
                active
                  ? 'text-foreground font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {active && (
                <motion.span
                  layoutId="dashboard-subtab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-card border border-border/80 shadow-xs"
                />
              )}
              <Icon className={cn('relative z-10 w-3.5 h-3.5', active ? 'text-primary' : '')} strokeWidth={1.8} />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Overview Tab ── */}
      {tab === 'overview' && (
        <div className="space-y-4">
          {/* Recent Activity */}
          {expenses.length > 0 && (
            <section
              aria-label="Recent activity"
              className="rounded-[20px] border border-border bg-card p-4 sm:p-5 shadow-sm"
            >
              <SectionHeader title="Recent activity" action="View all" onAction={() => onNavigate('expenses')} />
              <div className="divide-y divide-border/60">
                {expenses.slice(0, 5).map((exp) => {
                  const cat = getCategoryConfig(exp.category);
                  const CatIcon = cat.icon;
                  const share = calculateUserShare(exp);
                  const isReimbursed = exp.isReimbursement && exp.status === 'reimbursed';
                  const isPending = exp.isReimbursement && exp.status === 'pending';

                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setSelectedRecentExpense(exp);
                      }}
                      className="w-full flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 hover:bg-surface-2/50 -mx-2 px-2 rounded-xl transition-colors text-left min-h-[56px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={cn('h-10 w-10 rounded-xl flex items-center justify-center shrink-0', cat.bgColor || 'bg-selected')}>
                          <CatIcon className={cn('h-4 w-4', cat.color || 'text-primary')} strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{exp.vendor}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground truncate">
                            <span className="truncate">{cat.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">
                              {new Date(exp.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                            {(isPending || isReimbursed) && (
                              <span
                                className={cn(
                                  'ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium leading-none shrink-0',
                                  isReimbursed
                                    ? 'bg-success/12 text-success'
                                    : 'bg-warning/12 text-warning'
                                )}
                              >
                                {isReimbursed ? 'Settled' : 'Pending'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'font-display text-sm font-semibold tabular-nums shrink-0 text-right',
                          isReimbursed
                            ? 'text-success'
                            : isPending
                              ? 'text-warning'
                              : 'text-foreground'
                        )}
                      >
                        {isReimbursed ? '+' : '-'}{formatCurrency(share)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Financial Statistics: 2-column grid on mobile, 4-column on desktop */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiWidget
              label="Daily average"
              value={filteredExpenses.length > 0 ? Math.round(filteredExpenses.reduce((s, e) => s + calculateUserShare(e), 0) / Math.max(1, timeframe === 'month' ? new Date().getDate() : 30)) : 0}
            />
            <KpiWidget
              label="Largest expense"
              value={filteredExpenses.length > 0 ? Math.max(...filteredExpenses.map(e => calculateUserShare(e))) : 0}
              accent="primary"
            />
            <KpiWidget label="Pending claims" value={pendingAmount} accent="warning" />
            <KpiWidget label="Settled claims" value={reimbursedAmount} accent="success" />
          </div>

          {/* Spending Analytics */}
          <section
            aria-label="Spending analytics"
            className="rounded-[20px] border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border/70 pb-3">
              <h3 className="text-sm font-semibold text-foreground">Spending analytics</h3>
              <div className="flex bg-surface-2 p-0.5 rounded-[10px] border border-border">
                {(['trends', 'categories', 'budgets'] as const).map((mode) => {
                  if (mode === 'budgets' && (settings.budgets || []).length === 0) return null;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => { haptics.selection(); setAnalyticsMode(mode); }}
                      className={cn(
                        'px-2.5 py-1 rounded-[8px] text-xs font-medium transition-colors',
                        analyticsMode === mode
                          ? 'bg-card text-primary font-semibold shadow-xs'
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
              {analyticsMode === 'trends' && <SpendingTrendChart expenses={expenses} />}
              {analyticsMode === 'categories' && <CategoryRings expenses={filteredExpenses} />}
              {analyticsMode === 'budgets' && (
                <BudgetTracker
                  expenses={expenses}
                  budgets={settings.budgets || []}
                  onManage={() => onNavigate('settings')}
                />
              )}
            </div>
          </section>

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

      <ExpenseDetailView
        expense={selectedRecentExpense}
        onClose={() => setSelectedRecentExpense(null)}
        onEdit={(exp) => {
          setEditingExpense(exp);
          setSelectedRecentExpense(null);
        }}
        onDelete={(id) => {
          setSelectedRecentExpense(null);
          onDeleteExpense(id);
        }}
        onUpdateExpense={(updated) => {
          onUpdateExpense(updated);
          if (selectedRecentExpense && selectedRecentExpense.id === updated.id) {
            setSelectedRecentExpense(updated);
          }
        }}
      />

      <Dialog open={!!editingExpense} onOpenChange={(open) => !open && setEditingExpense(null)}>
        <DialogContent className="bg-card w-[95vw] sm:max-w-xl max-h-[92dvh] overflow-y-auto overflow-x-hidden p-0 sm:p-6 rounded-2xl border-border shadow-xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Edit Expense</DialogTitle>
          </DialogHeader>
          {editingExpense && (
            <ExpenseForm
              onSubmit={(exp) => {
                onUpdateExpense(exp);
                setEditingExpense(null);
              }}
              initialData={editingExpense}
              isEdit
              onClose={() => setEditingExpense(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
