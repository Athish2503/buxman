import { useState } from 'react';
import { PiggyBank, Plus, Trash2 } from 'lucide-react';
import { Card, Sheet, FormField, MobileInput, SectionHeader } from '@/components/ui/m';
import { formatCurrency } from '@/lib/utils';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { triggerBuxMilestone } from '@/lib/bux-milestone';

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  color: string;
  createdAt: string;
}

const STORAGE_KEY = 'buxman_savings_goals_v1';
const GOAL_COLORS = ['#5659E8', '#36A66B', '#E3A440', '#EC4899', '#0EA5E9'];

function loadGoals(): SavingsGoal[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavingsGoal[]) : [];
  } catch {
    return [];
  }
}

function saveGoals(goals: SavingsGoal[]) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(goals));
  } catch {
    // Ignore storage errors
  }
}

export function SavingsGoalsCard() {
  const [goals, setGoals] = useState<SavingsGoal[]>(loadGoals);
  const [createOpen, setCreateOpen] = useState(false);
  const [fundGoal, setFundGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [fundStr, setFundStr] = useState('');

  const currency = settingsService.get().currency || 'INR';

  const handleCreateGoal = () => {
    const target = parseFloat(targetStr);
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) {
      toast.error('Enter a goal name and positive target amount');
      return;
    }
    const next: SavingsGoal = {
      id: crypto.randomUUID(),
      name: goalName.trim(),
      targetAmount: target,
      savedAmount: 0,
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
      createdAt: new Date().toISOString(),
    };
    const updated = [next, ...goals];
    setGoals(updated);
    saveGoals(updated);
    haptics.success();
    toast.success(`Goal "${next.name}" created`);
    setGoalName('');
    setTargetStr('');
    setCreateOpen(false);
  };

  const handleAddFunds = () => {
    if (!fundGoal) return;
    const addAmt = parseFloat(fundStr);
    if (!Number.isFinite(addAmt) || addAmt <= 0) {
      toast.error('Enter an amount to add');
      return;
    }
    const prevPct = (fundGoal.savedAmount / fundGoal.targetAmount) * 100;
    const nextSaved = fundGoal.savedAmount + addAmt;
    const nextPct = (nextSaved / fundGoal.targetAmount) * 100;

    const updated = goals.map((g) =>
      g.id === fundGoal.id ? { ...g, savedAmount: nextSaved } : g
    );
    setGoals(updated);
    saveGoals(updated);
    haptics.success();
    toast.success(`Added ${formatCurrency(addAmt, currency)} to ${fundGoal.name}`);

    if (prevPct < 100 && nextPct >= 100) {
      triggerBuxMilestone({
        type: 'goal-milestone',
        title: `${fundGoal.name} funded!`,
        subtitle: '100% of your savings goal reached.',
        confetti: true,
        repeat: true,
      });
    } else if (prevPct < 50 && nextPct >= 50) {
      triggerBuxMilestone({
        type: 'goal-milestone',
        title: `Halfway to ${fundGoal.name}!`,
        subtitle: '50% saved—keep the momentum going.',
        confetti: true,
        repeat: true,
      });
    }

    setFundGoal(null);
    setFundStr('');
  };

  const handleDeleteGoal = (id: string) => {
    haptics.light();
    const updated = goals.filter((g) => g.id !== id);
    setGoals(updated);
    saveGoals(updated);
  };

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Savings goals"
        actionLabel="New goal"
        onAction={() => {
          haptics.selection();
          setCreateOpen(true);
        }}
      />

      {goals.length === 0 ? (
        <Card
          interactive
          onClick={() => {
            haptics.selection();
            setCreateOpen(true);
          }}
          className="flex items-center gap-3.5 border border-dashed border-border"
        >
          <div className="h-11 w-11 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="type-label font-semibold text-foreground">Create a sinking fund</p>
            <p className="type-micro text-muted-foreground">
              Save for Emergency Fund, Vacation, or Gadgets
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100));
            const r = 18;
            const c = 2 * Math.PI * r;
            const offset = c - (pct / 100) * c;

            return (
              <Card key={g.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
                    <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
                      <circle
                        cx="22"
                        cy="22"
                        r={r}
                        fill="none"
                        stroke="hsl(var(--surface-3))"
                        strokeWidth="4"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r={r}
                        fill="none"
                        stroke={g.color}
                        strokeWidth="4"
                        strokeDasharray={c}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-[10px] font-mono font-bold text-foreground">
                      {pct}%
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="type-label font-semibold text-foreground truncate">{g.name}</p>
                    <p className="type-micro font-mono tabular-nums text-muted-foreground truncate">
                      {formatCurrency(g.savedAmount, currency)} /{' '}
                      {formatCurrency(g.targetAmount, currency)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Add funds to ${g.name}`}
                    onClick={() => {
                      haptics.selection();
                      setFundGoal(g);
                      setFundStr('');
                    }}
                    className="h-9 px-2.5 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold flex items-center gap-1 active:scale-95 transition-transform"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${g.name}`}
                    onClick={() => handleDeleteGoal(g.id)}
                    className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Goal Sheet */}
      <Sheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New savings goal"
        subtitle="Track a sinking fund or target bucket"
        footer={
          <button
            type="button"
            onClick={handleCreateGoal}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Create goal
          </button>
        }
      >
        <div className="space-y-4 py-1">
          <FormField label="Goal name" htmlFor="goal-name">
            <MobileInput
              id="goal-name"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="e.g. Emergency Fund, Japan Trip"
            />
          </FormField>
          <FormField label="Target amount" htmlFor="goal-target">
            <MobileInput
              id="goal-target"
              type="number"
              inputMode="decimal"
              value={targetStr}
              onChange={(e) => setTargetStr(e.target.value)}
              placeholder="e.g. 50000"
            />
          </FormField>
        </div>
      </Sheet>

      {/* Add Funds Sheet */}
      <Sheet
        open={!!fundGoal}
        onOpenChange={(o) => !o && setFundGoal(null)}
        title={fundGoal ? `Add to ${fundGoal.name}` : 'Add funds'}
        subtitle={
          fundGoal
            ? `${formatCurrency(fundGoal.savedAmount, currency)} of ${formatCurrency(fundGoal.targetAmount, currency)} saved`
            : undefined
        }
        footer={
          <button
            type="button"
            onClick={handleAddFunds}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Add funds
          </button>
        }
      >
        <div className="space-y-4 py-1">
          <FormField label="Amount to add" htmlFor="goal-fund">
            <MobileInput
              id="goal-fund"
              type="number"
              inputMode="decimal"
              value={fundStr}
              onChange={(e) => setFundStr(e.target.value)}
              placeholder="e.g. 2500"
            />
          </FormField>
        </div>
      </Sheet>
    </section>
  );
}
