import { MonthlyWrappedData } from '@/lib/wrapped-service';

export interface WrappedCopyInsights {
  greetingSub: string;
  spendingHeadline: string;
  spendingSub: string;
  fitnessHeadline: string;
  fitnessSub: string;
  foodHeadline: string;
  foodSub: string;
  mobilitySub: string;
  scoreCommentary: string;
}

export function generateWrappedCopy(data: MonthlyWrappedData): WrappedCopyInsights {
  const monthNameStr = data.monthName?.split(' ')[0] || 'This month';

  // 1. Cover Opening
  let greetingSub = `${monthNameStr} was a busy one.`;
  if (data.transactionCount > 50) {
    greetingSub = `${monthNameStr} was full of momentum.`;
  } else if (data.transactionCount < 10) {
    greetingSub = `${monthNameStr} was calm and intentional.`;
  }

  // 2. Spending Story Copy
  let spendingHeadline = `${monthNameStr} had its own financial rhythm.`;
  let spendingSub = 'Your spending stayed steady.';

  if (data.spendingTrendPct !== null) {
    if (data.spendingTrendPct > 15) {
      spendingHeadline = `${monthNameStr} got expensive.`;
      spendingSub = `Spending climbed ${data.spendingTrendPct}% compared to last month.`;
    } else if (data.spendingTrendPct < -15) {
      spendingHeadline = 'You kept things under control.';
      spendingSub = `Spending dropped ${Math.abs(data.spendingTrendPct)}% from last month.`;
    }
  }

  if (data.topCategory) {
    const cat = data.topCategory.name;
    if (cat.toLowerCase().includes('food') || cat.toLowerCase().includes('dining')) {
      spendingHeadline = 'Food quietly became your biggest focus.';
    } else if (cat.toLowerCase().includes('travel') || cat.toLowerCase().includes('transit')) {
      spendingHeadline = 'On the road: travel led your expenses.';
    } else if (cat.toLowerCase().includes('shop') || cat.toLowerCase().includes('lifestyle')) {
      spendingHeadline = 'Lifestyle upgrades took top priority.';
    }
  }

  // 3. Fitness Copy
  let fitnessHeadline = 'You showed up.';
  let fitnessSub = 'Consistency is your superpower.';

  if (data.workoutCount >= 16) {
    fitnessHeadline = 'Absolute power mode.';
    fitnessSub = `${data.workoutCount} sessions logged. Unstoppable momentum.`;
  } else if (data.workoutCount >= 8) {
    fitnessHeadline = 'Solid physical discipline.';
    fitnessSub = 'Strong routine and active recovery.';
  } else if (data.workoutCount > 0) {
    fitnessHeadline = 'Every rep counts.';
    fitnessSub = 'Building habits, one session at a time.';
  } else {
    fitnessHeadline = 'Rest & active recovery.';
    fitnessSub = `${monthNameStr} was a quieter chapter for gym logging.`;
  }

  // 4. Food Copy
  let foodHeadline = "You definitely didn't cook every night.";
  let foodSub = 'Exploring flavor and dining out.';

  if (data.diningVisitsCount >= 12) {
    foodHeadline = 'Connoisseur of fine spots.';
    foodSub = `${data.diningVisitsCount} dining visits recorded this month.`;
  } else if (data.diningVisitsCount === 0) {
    foodHeadline = 'Home-cooked discipline.';
    foodSub = 'Low dining out activity keeping budgets clean.';
  }

  // 5. Mobility Copy
  let mobilitySub = 'Smooth driving and distance covered.';
  if (data.totalDistanceKm >= 500) {
    mobilitySub = 'You covered some serious ground this month.';
  } else if (data.totalDistanceKm === 0) {
    mobilitySub = 'Low mobility footprint this month.';
  }

  // 6. Score Commentary
  let scoreCommentary = "You're spending with intention.";
  if (data.financialScore >= 820) {
    scoreCommentary = "You're in your financial main-character era.";
  } else if (data.financialScore >= 750) {
    scoreCommentary = "You're building seriously good financial habits.";
  } else if (data.financialScore >= 680) {
    scoreCommentary = "Your financial rhythm is getting stronger every month.";
  }

  return {
    greetingSub,
    spendingHeadline,
    spendingSub,
    fitnessHeadline,
    fitnessSub,
    foodHeadline,
    foodSub,
    mobilitySub,
    scoreCommentary,
  };
}
