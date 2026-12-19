import { endOfMonth, differenceInCalendarDays, isSameMonth, startOfDay, isAfter, isBefore, addDays } from 'date-fns';
import { Expense, BudgetGoal } from '@/types/expense';
import { recurringService } from '@/lib/recurring';
import { calculateUserShare, isCreditExpense, isDebitExpense } from '@/lib/utils';

export interface SafeToSpendForecast {
  safePerDay: number;
  availablePool: number;
  baselineSource: 'income' | 'budget' | 'none';
  baselineAmount: number;
  monthIncome: number;
  monthSpend: number;
  upcomingRecurring: number;
  upcomingRecurringCount: number;
  pendingClaims: number;
  netSplitsOwedToYou: number;
  netSplitsYouOwe: number;
  daysLeft: number;
}

export function computeSafeToSpend(
  expenses: Expense[],
  budgets: BudgetGoal[] = []
): SafeToSpendForecast {
  const now = new Date();
  const today = startOfDay(now);
  const monthEnd = endOfMonth(now);
  const daysLeft = Math.max(1, differenceInCalendarDays(monthEnd, today) + 1);

  const monthExpenses = expenses.filter((e) => isSameMonth(new Date(e.date), now));

  const monthIncome = monthExpenses
    .filter(isCreditExpense)
    .reduce((s, e) => s + e.amount, 0);

  const monthSpend = monthExpenses
    .filter(isDebitExpense)
    .reduce((s, e) => s + calculateUserShare(e), 0);

  const monthlyBudgetTotal = budgets
    .filter((b) => b.period === 'monthly')
    .reduce((s, b) => s + b.limit, 0);

  let upcomingRecurring = 0;
  let upcomingRecurringCount = 0;
  try {
    const recurring = recurringService.getAll();
    const endWindow = addDays(monthEnd, 1);
    for (const r of recurring) {
      if (!r.isActive) continue;
      const due = startOfDay(new Date(r.nextDue));
      if (!isBefore(due, today) && isBefore(due, endWindow)) {
        upcomingRecurring += r.amount;
        upcomingRecurringCount += 1;
      }
    }
  } catch {
    upcomingRecurring = 0;
  }

  let pendingClaims = 0;
  let netSplitsOwedToYou = 0;
  let netSplitsYouOwe = 0;

  for (const e of expenses) {
    if (e.isReimbursement && (e.status === 'pending' || e.status === 'approved')) {
      pendingClaims += e.amount;
    }
    if (e.split) {
      if (e.paidBy === 'user') {
        for (const m of e.split.members) {
          if (!m.paid && m.contactId !== 'user') {
            netSplitsOwedToYou += m.amount;
          }
        }
      } else if (!e.split.userPaid) {
        netSplitsYouOwe += calculateUserShare(e);
      }
    }
  }

  let baselineSource: 'income' | 'budget' | 'none' = 'none';
  let baselineAmount = 0;
  if (monthIncome > 0) {
    baselineSource = 'income';
    baselineAmount = monthIncome;
  } else if (monthlyBudgetTotal > 0) {
    baselineSource = 'budget';
    baselineAmount = monthlyBudgetTotal;
  }

  const availablePool =
    baselineAmount - monthSpend - upcomingRecurring - netSplitsYouOwe;

  const safePerDay = baselineSource === 'none' ? 0 : Math.max(0, availablePool / daysLeft);

  return {
    safePerDay,
    availablePool,
    baselineSource,
    baselineAmount,
    monthIncome,
    monthSpend,
    upcomingRecurring,
    upcomingRecurringCount,
    pendingClaims,
    netSplitsOwedToYou,
    netSplitsYouOwe,
    daysLeft,
  };
}
