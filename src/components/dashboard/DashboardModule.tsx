import { useMemo, useState, useEffect } from 'react';
import { format, isSameMonth, subMonths, isToday, isYesterday, subDays, isSameDay } from 'date-fns';
import {
  Briefcase,
  Wallet,
  TrendingUp,
  Dumbbell,
  Fuel,
  Clapperboard,
  Utensils,
  ChevronRight,
  Receipt,
  Landmark,
  Plus,
  Trash2,
  Lock,
  Fingerprint,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Pin,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { Expense, HomeWidgetConfig, HomeWidgetId } from '@/types/expense';
import { Switch } from '@/components/ui/switch';
import { computeSafeToSpend } from '@/lib/cashflow-forecast';
import { Bux } from '@/components/brand/Bux';
import { SavingsGoalsCard } from '@/components/savings-goals-card';
import {
  cn,
  calculateUserShare,
  formatCompactCurrency,
  formatCurrency,
  isDebitExpense,
} from '@/lib/utils';
import { categoryService, iconMap } from '@/lib/category-service';
import { settingsService, DEFAULT_HOME_WIDGETS } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { UserAvatarIcon } from '@/lib/avatar-icons';
import { fuelService } from '@/lib/modules-storage';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { foodService } from '@/lib/food-service';
import { wrappedService } from '@/lib/wrapped-service';
import { accountBalanceService, AccountBalance } from '@/lib/account-balance-service';
import { toast } from '@/lib/toast';
import { PullToRefresh } from '@/components/pull-to-refresh';
import { CategoryRings } from '@/components/category-rings';
import { ExpenseDetailView } from '@/components/ExpenseDetailView';
import { ExpenseForm } from '@/components/expense-form';
import { MonthlyWrappedBanner } from '@/components/wrapped/MonthlyWrappedBanner';
import { MonthlyWrappedModal } from '@/components/wrapped/MonthlyWrappedModal';
import { MonthlySpendModule } from './MonthlySpendModule';
import {
  HeroCard,
  StatTile,
  SectionHeader,
  ListRow,
  Card,
  EmptyState,
  Sheet,
  BiometricPromptSheet,
  FormField,
  MobileInput,
  getCurrencySymbol,
} from '@/components/ui/m';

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

const DAILY_GREETINGS = [
  'Namaste', 'Bonjour', 'Hola', 'Konnichiwa', 'Ciao', 'Olá', 'Guten Tag',
  'Vanakkam', 'Annyeong', 'Sawasdee', 'Hej', 'Marhaba', 'Aloha', 'Sat Sri Akal',
  'Shalom', 'Kalispera', 'Hallo', 'Cześć', 'Szia', 'Selamat', 'Habari',
  'Nǐ hǎo', 'Merhaba', 'Dia duit', 'Terve', 'Bună', 'Ahoj', 'Kamusta', 'Kia ora',
];

function getDailyGreeting(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return DAILY_GREETINGS[dayOfYear % DAILY_GREETINGS.length];
}

const STATUS_DOT: Record<string, { color: string; label: string }> = {
  pending: { color: '#E3A440', label: 'Pending' },
  approved: { color: '#36A66B', label: 'Approved' },
  reimbursed: { color: '#5659E8', label: 'Reimbursed' },
  rejected: { color: '#DC6666', label: 'Rejected' },
};

function MiniSparkline({ points }: { points: number[] }) {
  const max = Math.max(...points, 1);
  const width = 92;
  const height = 28;
  const coords = points.map((v, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * width;
    const y = height - (v / max) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 opacity-90"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

export function DashboardModule({
  expenses,
  onNavigate,
  onUpdateExpense,
  onDeleteExpense,
  settings,
}: DashboardModuleProps) {
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);
  const [isMonthlyOpen, setIsMonthlyOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [wrappedBannerVisible, setWrappedBannerVisible] = useState(() =>
    !wrappedService.isMonthDismissedOrViewed()
  );
  const [accountBalances, setAccountBalances] = useState<AccountBalance[]>(() =>
    accountBalanceService.getAll()
  );
  const [balanceSheetOpen, setBalanceSheetOpen] = useState(false);
  const [editingBalanceId, setEditingBalanceId] = useState<string | null>(null);
  const [balanceBankInput, setBalanceBankInput] = useState('');
  const [balanceMaskInput, setBalanceMaskInput] = useState('');
  const [balanceAmountInput, setBalanceAmountInput] = useState('');
  const [balancesUnlocked, setBalancesUnlocked] = useState(false);
  const [bioPromptOpen, setBioPromptOpen] = useState(false);
  const [bioPromptContext, setBioPromptContext] = useState<{
    title: string;
    subtitle: string;
    onSuccess: () => void;
  } | null>(null);
  const [safeToSpendOpen, setSafeToSpendOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [homeWidgets, setHomeWidgets] = useState<HomeWidgetConfig[]>(
    () => settings?.homeWidgets || settingsService.get().homeWidgets || DEFAULT_HOME_WIDGETS
  );

  useEffect(() => {
    if (settings?.homeWidgets) {
      setHomeWidgets(settings.homeWidgets);
    }
  }, [settings?.homeWidgets]);

  const safeToSpend = useMemo(
    () => computeSafeToSpend(expenses, settings?.budgets || []),
    [expenses, settings?.budgets, refreshTick]
  );

  const persistWidgets = (next: HomeWidgetConfig[]) => {
    setHomeWidgets(next);
    const curr = settingsService.get();
    settingsService.save({ ...curr, homeWidgets: next });
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= homeWidgets.length) return;
    haptics.selection();
    const copy = [...homeWidgets];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    persistWidgets(copy);
  };

  const pinWidgetToTop = (index: number) => {
    if (index === 0) return;
    haptics.selection();
    const copy = [...homeWidgets];
    const [item] = copy.splice(index, 1);
    copy.unshift({ ...item, visible: true });
    persistWidgets(copy);
  };

  const toggleWidgetVisibility = (id: HomeWidgetId) => {
    haptics.selection();
    const next = homeWidgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    persistWidgets(next);
  };

  const requestBalancesVerification = (
    title: string,
    subtitle: string,
    onSuccess: () => void
  ) => {
    if (balancesUnlocked) {
      onSuccess();
      return;
    }
    haptics.selection();
    setBioPromptContext({ title, subtitle, onSuccess });
    setBioPromptOpen(true);
  };

  useEffect(() => {
    const syncWrapped = () => setWrappedBannerVisible(!wrappedService.isMonthDismissedOrViewed());
    const syncBalances = () => setAccountBalances(accountBalanceService.getAll());
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setBalancesUnlocked(false);
        setBalanceSheetOpen(false);
      }
    };
    window.addEventListener('wrapped-status-changed', syncWrapped);
    window.addEventListener('account-balances-updated', syncBalances);
    window.addEventListener('storage-hydrated', syncBalances);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('wrapped-status-changed', syncWrapped);
      window.removeEventListener('account-balances-updated', syncBalances);
      window.removeEventListener('storage-hydrated', syncBalances);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const userProfile = settings?.userProfile || settingsService.get().userProfile;
  const currency = settings?.currency || 'INR';
  const symbol = getCurrencySymbol(currency);
  const greeting = getDailyGreeting();
  const userName = userProfile?.name?.trim();
  const todayStr = format(new Date(), 'EEEE, MMM d');

  // Monthly & comparison stats
  const {
    thisMonthExpenses,
    thisMonthTotal,
    deltaPct,
    totalBudget,
    budgetPct,
    budgetLeft,
    pendingClaims,
    youAreOwed,
    sparklinePoints,
  } = useMemo(() => {
    const now = new Date();
    const debitExpenses = expenses.filter(isDebitExpense);
    const thisMonth = debitExpenses.filter((e) => isSameMonth(new Date(e.date), now));
    const lastMonth = debitExpenses.filter((e) =>
      isSameMonth(new Date(e.date), subMonths(now, 1))
    );

    const currTotal = thisMonth.reduce((s, e) => s + calculateUserShare(e), 0);
    const prevTotal = lastMonth.reduce((s, e) => s + calculateUserShare(e), 0);
    const delta = prevTotal > 0 ? Math.round(((currTotal - prevTotal) / prevTotal) * 100) : null;

    const budgets = (settings?.budgets || settingsService.get().budgets || []) as any[];
    const budgetSum = budgets.reduce((s, b) => s + (b.limit || 0), 0);
    const bPct = budgetSum > 0 ? Math.min(100, Math.round((currTotal / budgetSum) * 100)) : 0;
    const bLeft = Math.max(0, budgetSum - currTotal);

    const claims = debitExpenses
      .filter((e) => e.isReimbursement && e.status === 'pending')
      .reduce((s, e) => s + calculateUserShare(e), 0);

    // Owed to user across unsettled splits
    let owed = 0;
    for (const e of debitExpenses) {
      if (e.split && (!e.paidBy || e.paidBy === 'user')) {
        for (const m of e.split.members) {
          if (!m.paid && m.contactId !== 'user') {
            owed += m.amount;
          }
        }
      }
    }

    // 10-day sparkline
    const pts: number[] = [];
    for (let i = 9; i >= 0; i--) {
      const d = subDays(now, i);
      const daySum = debitExpenses
        .filter((e) => isSameDay(new Date(e.date), d))
        .reduce((s, e) => s + calculateUserShare(e), 0);
      pts.push(daySum);
    }

    return {
      thisMonthExpenses: thisMonth,
      thisMonthTotal: currTotal,
      deltaPct: delta,
      totalBudget: budgetSum,
      budgetPct: bPct,
      budgetLeft: bLeft,
      pendingClaims: claims,
      youAreOwed: owed,
      sparklinePoints: pts,
    };
  }, [expenses, settings]);

  // Recent 5 grouped as Today / Yesterday / Earlier
  const recentGroups = useMemo(() => {
    const sorted = [...expenses]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);

    const groups: { label: string; items: Expense[] }[] = [];
    for (const exp of sorted) {
      const d = new Date(exp.date);
      const label = isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'MMM d');
      const existing = groups.find((g) => g.label === label);
      if (existing) existing.items.push(exp);
      else groups.push({ label, items: [exp] });
    }
    return groups;
  }, [expenses]);

  // Life glance metrics
  const lifeGlance = useMemo(() => {
    const workouts = gymService.getWorkoutLogs();
    const fuelLogs = fuelService.getLogs();
    const media = mediaService.getMedia();
    const dining = foodService.getExperiences();

    const nextWatch = media.find((m) => m.status === 'watching' || m.status === 'to_watch');
    const lastFuel = fuelLogs[0];
    const lastDining = dining[0];

    return [
      {
        id: 'gym',
        title: 'Gym',
        stat: workouts.length > 0 ? `${workouts.length} sessions` : 'Start training',
        sub: workouts[0]?.name || 'No workouts yet',
        icon: Dumbbell,
        color: '#5659E8',
      },
      {
        id: 'vehicle',
        title: 'Garage',
        stat: lastFuel?.economy ? `${lastFuel.economy.toFixed(1)} km/L` : `${fuelLogs.length} logs`,
        sub: lastFuel ? format(new Date(lastFuel.date), 'MMM d') : 'Log fuel fill-up',
        icon: Fuel,
        color: '#657FAD',
      },
      {
        id: 'media',
        title: 'Watchlist',
        stat: nextWatch ? nextWatch.title : `${media.length} titles`,
        sub: nextWatch ? (nextWatch.status === 'watching' ? 'Watching now' : 'Up next') : 'Add a movie or show',
        icon: Clapperboard,
        color: '#9255D8',
      },
      {
        id: 'food',
        title: 'Dining',
        stat: lastDining ? lastDining.restaurantName : `${dining.length} spots`,
        sub: lastDining ? `${lastDining.overallRating || 5}★ · ${lastDining.cuisine || 'Dining'}` : 'Log a restaurant',
        icon: Utensils,
        color: '#E9A13B',
      },
    ];
  }, [refreshTick]);

  const handleRefresh = async () => {
    setRefreshTick((t) => t + 1);
    window.dispatchEvent(new CustomEvent('expenses-updated'));
    await new Promise((r) => setTimeout(r, 350));
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="flex flex-col gap-6 pb-2">
        {/* 1. Top Row: Greeting + Date (left), Avatar -> You (right) */}
        <header className="flex items-center justify-between gap-3 pt-1">
          <div
            className="min-w-0 select-none"
            onClick={() => {
              const now = Date.now();
              const last = (window as any)._lastTap || 0;
              const count = (window as any)._tapCount || 0;
              (window as any)._tapCount = now - last < 500 ? count + 1 : 1;
              (window as any)._lastTap = now;
              if ((window as any)._tapCount >= 3) {
                (window as any)._tapCount = 0;
                window.location.href = '/diagnostics';
              }
            }}
          >
            <h1 className="type-title-l text-foreground truncate">
              {userName ? `${greeting}, ${userName}` : greeting}
            </h1>
            <p className="type-label text-muted-foreground mt-0.5">{todayStr}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                window.dispatchEvent(new Event('open-ask-bux'));
              }}
              aria-label="Ask Bux Copilot"
              className="h-10 px-3 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold flex items-center gap-1.5 active:scale-95 transition-transform shadow-xs dark:shadow-none"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ask Bux</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setCustomizeOpen(true);
              }}
              aria-label="Customize Home widgets"
              className="h-10 w-10 rounded-full bg-surface-1 flex items-center justify-center text-muted-foreground hover:text-foreground active:scale-95 transition-transform shadow-xs dark:shadow-none"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                onNavigate('settings');
              }}
              aria-label="Open You & Settings"
              className="h-12 w-12 rounded-full bg-surface-1 flex items-center justify-center shrink-0 active:scale-95 transition-transform shadow-xs dark:shadow-none"
            >
              <UserAvatarIcon
                iconId={userProfile?.avatarIcon || 'Zap'}
                className="h-10 w-10 rounded-full bg-primary-container text-primary-on-container shadow-none"
                iconClassName="h-5 w-5"
              />
            </button>
          </div>
        </header>

        {homeWidgets
          .filter((w) => w.visible)
          .map((w) => {
            switch (w.id) {
              case 'hero':
                return (
        <HeroCard
          key="hero"
          role="button"
          tabIndex={0}
          aria-label="Open monthly spending breakdown"
          onClick={() => {
            haptics.selection();
            setIsMonthlyOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              haptics.selection();
              setIsMonthlyOpen(true);
            }
          }}
          className="cursor-pointer active:scale-[0.985] transition-transform duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="type-label text-white/80 inline-flex items-center gap-1">
              <span>This month</span>
              <ChevronRight className="h-3.5 w-3.5 text-white/65" strokeWidth={1.75} />
            </span>
            {deltaPct !== null && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 type-micro font-mono tabular-nums text-white">
                {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs last mo
              </span>
            )}
          </div>

          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="type-title-m font-mono text-white/75 font-normal">
                {symbol}
              </span>
              <span className="type-display font-mono tabular-nums truncate">
                {Math.round(thisMonthTotal).toLocaleString('en-IN')}
              </span>
            </div>
            <MiniSparkline points={sparklinePoints} />
          </div>

          {totalBudget > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <Bux
                pose={budgetPct >= 85 ? 'error' : 'idle'}
                size={40}
                surface="indigo"
                interactive
                decorative
                className="shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between type-micro text-white/75 font-mono tabular-nums">
                  <span>{budgetPct}% of budget used</span>
                  <span>{formatCompactCurrency(totalBudget, currency)} limit</span>
                </div>
              </div>
            </div>
          )}
        </HeroCard>
                );

              case 'safe_to_spend':
                return (
                  <Card
                    key="safe_to_spend"
                    interactive
                    onClick={() => {
                      haptics.selection();
                      setSafeToSpendOpen(true);
                    }}
                    className="flex items-center justify-between gap-3 bg-surface-1"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-10 w-10 rounded-tile flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: safeToSpend.availablePool < 0 ? '#DC66661F' : '#36A66B1F',
                          color: safeToSpend.availablePool < 0 ? '#DC6666' : '#36A66B',
                        }}
                      >
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="type-micro text-muted-foreground flex items-center gap-1.5">
                          <span>Safe to spend today</span>
                          <span className="px-1.5 py-0.5 rounded-full bg-surface-2 text-[10px] font-mono">
                            {safeToSpend.daysLeft}d left
                          </span>
                        </p>
                        {safeToSpend.baselineSource === 'none' ? (
                          <p className="type-label font-semibold text-foreground mt-0.5 truncate">
                            Add income or monthly budget to forecast
                          </p>
                        ) : (
                          <p className="type-title-m font-mono tabular-nums text-foreground mt-0.5 truncate">
                            {formatCurrency(safeToSpend.safePerDay, currency)}
                            <span className="type-micro text-muted-foreground font-sans font-normal ml-1">
                              / day
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {safeToSpend.baselineSource !== 'none' && (
                        <p
                          className={cn(
                            'type-micro font-mono tabular-nums font-semibold',
                            safeToSpend.availablePool < 0 ? 'text-destructive' : 'text-success'
                          )}
                        >
                          {safeToSpend.availablePool < 0
                            ? `Over ${formatCompactCurrency(Math.abs(safeToSpend.availablePool), currency)}`
                            : `${formatCompactCurrency(safeToSpend.availablePool, currency)} pool`}
                        </p>
                      )}
                      <p className="type-micro text-subtle-foreground flex items-center justify-end gap-0.5 mt-0.5">
                        <span>Breakdown</span>
                        <ChevronRight className="h-3 w-3" />
                      </p>
                    </div>
                  </Card>
                );

              case 'quick_stats':
                return (
        <div key="quick_stats" className="flex gap-3 overflow-x-auto no-scrollbar -mx-5 px-5">
          <StatTile
            label="Pending claims"
            value={formatCompactCurrency(pendingClaims, currency)}
            icon={Briefcase}
            tintColor="#E3A440"
            onClick={() => onNavigate('reimbursements')}
          />
          <StatTile
            label="You're owed"
            value={formatCompactCurrency(youAreOwed, currency)}
            icon={Wallet}
            tintColor="#39AFA1"
            onClick={() => onNavigate('splits')}
          />
          <StatTile
            label="Budget left"
            value={totalBudget > 0 ? formatCompactCurrency(budgetLeft, currency) : 'No limit'}
            icon={TrendingUp}
            tintColor="#5659E8"
            delta={totalBudget > 0 ? `${100 - budgetPct}%` : undefined}
            onClick={() => onNavigate('analytics')}
          />
        </div>
                );

              case 'balances':
                return (
        <section key="balances" className="space-y-2.5">
          <SectionHeader
            title="Account balances"
            actionLabel={
              accountBalances.length > 0
                ? balancesUnlocked
                  ? 'Add / Edit'
                  : 'Unlock'
                : 'Add account'
            }
            onAction={() => {
              if (accountBalances.length > 0 && !balancesUnlocked) {
                requestBalancesVerification(
                  'Unlock account balances',
                  'Verify your fingerprint to view your available balances.',
                  () => setBalancesUnlocked(true)
                );
                return;
              }
              requestBalancesVerification(
                'Verify to manage accounts',
                'Confirm your fingerprint to add or edit account balances.',
                () => {
                  setBalancesUnlocked(true);
                  setEditingBalanceId(null);
                  setBalanceBankInput('');
                  setBalanceMaskInput('');
                  setBalanceAmountInput('');
                  setBalanceSheetOpen(true);
                }
              );
            }}
          />
          {accountBalances.length === 0 ? (
            <Card className="p-3.5 bg-surface-1 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
                  <Landmark className="h-4 w-4" />
                </div>
                <p className="type-micro text-muted-foreground">
                  Balances auto-update from bank SMS/alerts. Fingerprint required to view or add.
                </p>
              </div>
              <button
                type="button"
                aria-label="Add account balance"
                onClick={() => {
                  requestBalancesVerification(
                    'Verify to add account',
                    'Confirm your fingerprint to add an account balance.',
                    () => {
                      setBalancesUnlocked(true);
                      setEditingBalanceId(null);
                      setBalanceBankInput('');
                      setBalanceMaskInput('');
                      setBalanceAmountInput('');
                      setBalanceSheetOpen(true);
                    }
                  );
                }}
                className="h-9 w-9 rounded-full bg-surface-2 flex items-center justify-center shrink-0 text-foreground active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </Card>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-5 px-5">
                {accountBalances.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      if (!balancesUnlocked) {
                        requestBalancesVerification(
                          `Unlock ${acc.bankName} ${acc.accountMask}`,
                          'Verify your fingerprint to view your account balances.',
                          () => setBalancesUnlocked(true)
                        );
                        return;
                      }
                      haptics.selection();
                      setEditingBalanceId(acc.id);
                      setBalanceBankInput(acc.bankName);
                      setBalanceMaskInput(acc.accountMask);
                      setBalanceAmountInput(String(acc.balance));
                      setBalanceSheetOpen(true);
                    }}
                    className="min-w-[156px] p-3.5 rounded-card bg-surface-1 border border-border/60 text-left shrink-0 active:scale-[0.98] transition-transform"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="type-micro font-semibold text-foreground truncate">
                        {acc.bankName}
                      </span>
                      <span className="type-micro font-mono text-muted-foreground shrink-0">
                        {acc.accountMask}
                      </span>
                    </div>
                    {balancesUnlocked ? (
                      <div className="type-title-s font-mono tabular-nums text-foreground">
                        {formatCurrency(acc.balance, acc.currency || currency)}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="type-title-s font-mono tracking-wider select-none">
                          {symbol} ••••••
                        </span>
                        <Fingerprint className="h-3.5 w-3.5 text-primary shrink-0" />
                      </div>
                    )}
                    <div className="type-micro text-subtle-foreground mt-0.5">
                      {format(new Date(acc.lastUpdated), 'MMM d, h:mm a')}
                    </div>
                  </button>
                ))}
              </div>
              {balancesUnlocked && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setBalancesUnlocked(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-2 type-micro text-muted-foreground active:scale-95"
                  >
                    <Lock className="h-3 w-3" />
                    Hide balances
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
                );

              case 'categories':
                return (
        <CategoryRings
          key="categories"
          expenses={thisMonthExpenses.length > 0 ? thisMonthExpenses : expenses}
          onSeeAll={() => onNavigate('analytics')}
          limit={3}
        />
                );

              case 'savings':
                return <SavingsGoalsCard key="savings" />;

              case 'activity':
                return (
        <section key="activity" className="space-y-3">
          <SectionHeader
            title="Recent activity"
            actionLabel="See all"
            onAction={() => onNavigate('expenses')}
          />

          {recentGroups.length === 0 ? (
            <EmptyState
              icon={Receipt}
              mascot
              message="No expenses logged yet. Tap + below to add your first entry."
            />
          ) : (
            <div className="space-y-4">
              {recentGroups.map((group) => (
                <div key={group.label} className="space-y-2">
                  <p className="type-micro text-subtle-foreground px-1 uppercase tracking-wider">
                    {group.label}
                  </p>
                  <div className="space-y-2">
                    {group.items.map((exp) => {
                      const cfg = categoryService.getById(exp.category);
                      const Icon = iconMap[cfg.iconName] || Receipt;
                      const share = calculateUserShare(exp);
                      const dot = exp.isReimbursement ? STATUS_DOT[exp.status] : undefined;

                      return (
                        <ListRow
                          key={exp.id}
                          icon={Icon}
                          iconColor={cfg.gradientFrom}
                          title={exp.vendor}
                          subtitle={`${cfg.label} · ${format(new Date(exp.date), 'h:mm a')}`}
                          amount={`${exp.type === 'credit' ? '+' : ''}${formatCurrency(share, exp.currency)}`}
                          amountTone={exp.type === 'credit' ? 'positive' : 'default'}
                          statusDotColor={dot?.color}
                          statusLabel={dot?.label}
                          onClick={() => setSelectedExpense(exp)}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
                );

              case 'life_glance':
                return (
        <section key="life_glance" className="space-y-3">
          <SectionHeader
            title="Life glance"
            actionLabel="Explore"
            onAction={() => onNavigate('gym')}
          />
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5">
            {lifeGlance.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.id}
                  interactive
                  onClick={() => onNavigate(item.id)}
                  className="snap-start shrink-0 w-[168px] flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="h-9 w-9 rounded-tile flex items-center justify-center"
                      style={{
                        backgroundColor: `${item.color}1F`,
                        color: item.color,
                      }}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2} />
                    </div>
                    <ChevronRight className="h-4 w-4 text-subtle-foreground" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-micro text-muted-foreground">{item.title}</p>
                    <p className="type-title-s text-foreground truncate mt-0.5">
                      {item.stat}
                    </p>
                    <p className="type-micro text-subtle-foreground truncate mt-0.5">
                      {item.sub}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
                );

              default:
                return null;
            }
          })}

        {/* 7. Monthly Wrapped Banner */}
        {wrappedBannerVisible && (
          <MonthlyWrappedBanner
            onOpenWrapped={() => setIsWrappedOpen(true)}
            onDismiss={() => setWrappedBannerVisible(false)}
          />
        )}
      </div>

      <MonthlySpendModule
        open={isMonthlyOpen}
        onOpenChange={setIsMonthlyOpen}
        expenses={expenses}
        currency={currency}
        totalBudget={totalBudget}
        onSelectExpense={(exp) => setSelectedExpense(exp)}
      />

      <MonthlyWrappedModal
        isOpen={isWrappedOpen}
        onClose={() => setIsWrappedOpen(false)}
      />

      <ExpenseDetailView
        expense={selectedExpense}
        onClose={() => setSelectedExpense(null)}
        onEdit={(exp) => {
          setEditingExpense(exp);
          setSelectedExpense(null);
        }}
        onDelete={(id) => {
          setSelectedExpense(null);
          onDeleteExpense(id);
        }}
        onUpdateExpense={(updated) => {
          onUpdateExpense(updated);
          if (selectedExpense && selectedExpense.id === updated.id) {
            setSelectedExpense(updated);
          }
        }}
      />

      {editingExpense && (
        <ExpenseForm
          open={!!editingExpense}
          onOpenChange={(open) => !open && setEditingExpense(null)}
          onSubmit={(exp) => {
            onUpdateExpense(exp);
            setEditingExpense(null);
          }}
          initialData={editingExpense}
          isEdit
          trigger={null}
        />
      )}

      <Sheet
        open={balanceSheetOpen}
        onOpenChange={setBalanceSheetOpen}
        title={editingBalanceId ? 'Update account balance' : 'Add account balance'}
        subtitle="Auto-updated when bank SMS/alerts include available balance."
        footer={
          <div className="flex gap-2.5">
            {editingBalanceId && (
              <button
                type="button"
                aria-label="Remove account"
                onClick={() => {
                  accountBalanceService.remove(editingBalanceId);
                  setBalanceSheetOpen(false);
                  haptics.medium();
                  toast.success('Account removed');
                }}
                className="min-h-[48px] px-4 rounded-tile bg-destructive/15 text-destructive flex items-center justify-center"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setBalanceSheetOpen(false)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const amt = parseFloat(balanceAmountInput);
                const bank = balanceBankInput.trim();
                if (!bank) {
                  toast.error('Enter bank or wallet name');
                  return;
                }
                if (isNaN(amt) || amt < 0) {
                  toast.error('Enter a valid balance');
                  return;
                }
                accountBalanceService.upsert({
                  id: editingBalanceId || undefined,
                  bankName: bank,
                  accountMask: balanceMaskInput.trim() || 'Primary',
                  balance: amt,
                  currency,
                  lastUpdated: new Date().toISOString(),
                });
                setBalanceSheetOpen(false);
                haptics.success();
                toast.success('Account balance saved');
              }}
              className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
            >
              Save
            </button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <FormField label="Bank / Wallet Name">
            <MobileInput
              value={balanceBankInput}
              onChange={(e) => setBalanceBankInput(e.target.value)}
              placeholder="e.g. HDFC, SBI, Cash"
            />
          </FormField>
          <FormField label="Account Last 4 Digits (Optional)">
            <MobileInput
              value={balanceMaskInput}
              onChange={(e) => setBalanceMaskInput(e.target.value)}
              placeholder="e.g. ••1234"
            />
          </FormField>
          <FormField label={`Available Balance (${symbol})`}>
            <MobileInput
              type="number"
              inputMode="decimal"
              value={balanceAmountInput}
              onChange={(e) => setBalanceAmountInput(e.target.value)}
              placeholder="0.00"
            />
          </FormField>
        </div>
      </Sheet>

      <BiometricPromptSheet
        open={bioPromptOpen}
        onOpenChange={setBioPromptOpen}
        title={bioPromptContext?.title}
        subtitle={bioPromptContext?.subtitle}
        onVerified={() => {
          setBalancesUnlocked(true);
          bioPromptContext?.onSuccess();
          setBioPromptContext(null);
        }}
      />

      {/* Safe to Spend Breakdown Sheet */}
      <Sheet
        open={safeToSpendOpen}
        onOpenChange={setSafeToSpendOpen}
        title="Safe to spend today"
        subtitle={
          safeToSpend.baselineSource === 'none'
            ? 'Add monthly income or a budget limit to enable daily forecasting'
            : `Based on ${safeToSpend.daysLeft} day${safeToSpend.daysLeft === 1 ? '' : 's'} remaining this month`
        }
      >
        <div className="space-y-4 py-2">
          <Card tonal="surface-2" className="space-y-2.5">
            <div className="flex justify-between type-label">
              <span className="text-muted-foreground">
                {safeToSpend.baselineSource === 'income'
                  ? 'Monthly income (credits)'
                  : safeToSpend.baselineSource === 'budget'
                  ? 'Monthly budget limit'
                  : 'Baseline (Income or Budget)'}
              </span>
              <span className="font-mono tabular-nums font-semibold text-foreground">
                {formatCurrency(safeToSpend.baselineAmount, currency)}
              </span>
            </div>
            <div className="flex justify-between type-label">
              <span className="text-muted-foreground">Spent this month</span>
              <span className="font-mono tabular-nums text-destructive">
                −{formatCurrency(safeToSpend.monthSpend, currency)}
              </span>
            </div>
            <div className="flex justify-between type-label">
              <span className="text-muted-foreground">
                Upcoming recurring ({safeToSpend.upcomingRecurringCount})
              </span>
              <span className="font-mono tabular-nums text-warning">
                −{formatCurrency(safeToSpend.upcomingRecurring, currency)}
              </span>
            </div>
            <div className="flex justify-between type-label">
              <span className="text-muted-foreground">Splits you owe</span>
              <span className="font-mono tabular-nums text-warning">
                −{formatCurrency(safeToSpend.netSplitsYouOwe, currency)}
              </span>
            </div>
            <div className="flex justify-between type-label pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground">Remaining pool</span>
              <span
                className={cn(
                  'font-mono tabular-nums font-bold',
                  safeToSpend.availablePool < 0 ? 'text-destructive' : 'text-success'
                )}
              >
                {formatCurrency(safeToSpend.availablePool, currency)}
              </span>
            </div>
          </Card>

          {(safeToSpend.pendingClaims > 0 || safeToSpend.netSplitsOwedToYou > 0) && (
            <Card tonal="surface-2" className="space-y-1.5">
              <p className="type-micro text-muted-foreground uppercase tracking-wider">
                Expected inflows (excluded for safety)
              </p>
              {safeToSpend.pendingClaims > 0 && (
                <div className="flex justify-between type-label">
                  <span className="text-muted-foreground">Pending / approved claims</span>
                  <span className="font-mono tabular-nums text-primary">
                    +{formatCurrency(safeToSpend.pendingClaims, currency)}
                  </span>
                </div>
              )}
              {safeToSpend.netSplitsOwedToYou > 0 && (
                <div className="flex justify-between type-label">
                  <span className="text-muted-foreground">Splits owed to you</span>
                  <span className="font-mono tabular-nums text-primary">
                    +{formatCurrency(safeToSpend.netSplitsOwedToYou, currency)}
                  </span>
                </div>
              )}
            </Card>
          )}
        </div>
      </Sheet>

      {/* Customize Home Bento Sheet */}
      <Sheet
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        title="Customize Home"
        subtitle="Pin, reorder, or hide widgets on your Home feed"
        snap="75%"
        footer={
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              persistWidgets(DEFAULT_HOME_WIDGETS);
              toast.success('Home layout reset');
            }}
            className="w-full min-h-[44px] rounded-tile bg-surface-2 text-foreground type-label font-semibold flex items-center justify-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset to default</span>
          </button>
        }
      >
        <div className="space-y-2 py-2">
          {homeWidgets.map((w, idx) => {
            const labels: Record<HomeWidgetId, { title: string; desc: string }> = {
              hero: { title: 'Monthly Spend Hero', desc: 'Total spend, sparkline & budget bar' },
              safe_to_spend: { title: 'Safe to Spend Forecast', desc: 'Daily allowance from income & bills' },
              quick_stats: { title: 'Quick Stats Row', desc: 'Pending claims, splits & budget left' },
              balances: { title: 'Account Balances', desc: 'Biometric-protected bank balances' },
              categories: { title: 'Top Categories', desc: 'Monthly category ring breakdown' },
              savings: { title: 'Savings Goals', desc: 'Sinking funds & target progress' },
              activity: { title: 'Recent Activity', desc: 'Latest 5 transactions' },
              life_glance: { title: 'Life Glance', desc: 'Gym, Garage, Watchlist & Dining' },
            };
            const meta = labels[w.id];
            return (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 p-3 rounded-tile bg-surface-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="type-label font-semibold text-foreground truncate">{meta.title}</p>
                  <p className="type-micro text-muted-foreground truncate">{meta.desc}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Pin ${meta.title} to top`}
                    disabled={idx === 0}
                    onClick={() => pinWidgetToTop(idx)}
                    className="h-8 w-8 rounded-lg bg-surface-3 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${meta.title} up`}
                    disabled={idx === 0}
                    onClick={() => moveWidget(idx, -1)}
                    className="h-8 w-8 rounded-lg bg-surface-3 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${meta.title} down`}
                    disabled={idx === homeWidgets.length - 1}
                    onClick={() => moveWidget(idx, 1)}
                    className="h-8 w-8 rounded-lg bg-surface-3 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <Switch
                    checked={w.visible}
                    onCheckedChange={() => toggleWidgetVisibility(w.id)}
                    className="ml-1"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Sheet>
    </PullToRefresh>
  );
}
