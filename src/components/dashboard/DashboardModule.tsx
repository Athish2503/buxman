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
} from 'lucide-react';
import { Expense } from '@/types/expense';
import {
  cn,
  calculateUserShare,
  formatCompactCurrency,
  formatCurrency,
} from '@/lib/utils';
import { categoryService, iconMap } from '@/lib/category-service';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { UserAvatarIcon } from '@/lib/avatar-icons';
import { fuelService } from '@/lib/modules-storage';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { foodService } from '@/lib/food-service';
import { wrappedService } from '@/lib/wrapped-service';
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

  useEffect(() => {
    const syncWrapped = () => setWrappedBannerVisible(!wrappedService.isMonthDismissedOrViewed());
    window.addEventListener('wrapped-status-changed', syncWrapped);
    return () => window.removeEventListener('wrapped-status-changed', syncWrapped);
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
    const thisMonth = expenses.filter((e) => isSameMonth(new Date(e.date), now));
    const lastMonth = expenses.filter((e) =>
      isSameMonth(new Date(e.date), subMonths(now, 1))
    );

    const currTotal = thisMonth.reduce((s, e) => s + calculateUserShare(e), 0);
    const prevTotal = lastMonth.reduce((s, e) => s + calculateUserShare(e), 0);
    const delta = prevTotal > 0 ? Math.round(((currTotal - prevTotal) / prevTotal) * 100) : null;

    const budgets = (settings?.budgets || settingsService.get().budgets || []) as any[];
    const budgetSum = budgets.reduce((s, b) => s + (b.limit || 0), 0);
    const bPct = budgetSum > 0 ? Math.min(100, Math.round((currTotal / budgetSum) * 100)) : 0;
    const bLeft = Math.max(0, budgetSum - currTotal);

    const claims = expenses
      .filter((e) => e.isReimbursement && e.status === 'pending')
      .reduce((s, e) => s + calculateUserShare(e), 0);

    // Owed to user across unsettled splits
    let owed = 0;
    for (const e of expenses) {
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
      const daySum = expenses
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
        </header>

        {/* 2. Hero Card */}
        <HeroCard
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
            <div className="mt-4 space-y-1.5">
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
          )}
        </HeroCard>

        {/* 3. Quick Stats Row */}
        <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-5 px-5">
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

        {/* 4. Category Rings */}
        <CategoryRings
          expenses={thisMonthExpenses.length > 0 ? thisMonthExpenses : expenses}
          onSeeAll={() => onNavigate('analytics')}
          limit={3}
        />

        {/* 5. Recent Activity */}
        <section className="space-y-3">
          <SectionHeader
            title="Recent activity"
            actionLabel="See all"
            onAction={() => onNavigate('expenses')}
          />

          {recentGroups.length === 0 ? (
            <EmptyState
              icon={Receipt}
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

        {/* 6. Life Glance Carousel */}
        <section className="space-y-3">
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
    </PullToRefresh>
  );
}
