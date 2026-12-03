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
  let greetingSub = `${monthNameStr} financial summary`;
  if (data.transactionCount > 50) {
    greetingSub = `${monthNameStr} was a high-activity month`;
  } else if (data.transactionCount < 10) {
    greetingSub = `${monthNameStr} was a quiet month`;
  }

  // 2. Spending Story Copy
  let spendingHeadline = `${monthNameStr} spending breakdown`;
  let spendingSub = 'Your spending stayed steady compared to last month.';

  if (data.spendingTrendPct !== null) {
    if (data.spendingTrendPct > 15) {
      spendingHeadline = `Spending rose ${data.spendingTrendPct}% in ${monthNameStr}`;
      spendingSub = `Up ${data.spendingTrendPct}% compared to last month.`;
    } else if (data.spendingTrendPct < -15) {
      spendingHeadline = `Spending dropped ${Math.abs(data.spendingTrendPct)}% in ${monthNameStr}`;
      spendingSub = `Down ${Math.abs(data.spendingTrendPct)}% from last month.`;
    }
  }

  if (data.topCategory) {
    const cat = data.topCategory.name;
    if (cat.toLowerCase().includes('food') || cat.toLowerCase().includes('dining')) {
      spendingHeadline = 'Food led your spending this month';
    } else if (cat.toLowerCase().includes('travel') || cat.toLowerCase().includes('transit')) {
      spendingHeadline = 'Travel led your expenses this month';
    } else if (cat.toLowerCase().includes('shop') || cat.toLowerCase().includes('lifestyle')) {
      spendingHeadline = 'Shopping led your expenses this month';
    }
  }

  // 3. Fitness Copy
  let fitnessHeadline = 'Training summary';
  let fitnessSub = 'Consistency over time';

  if (data.workoutCount >= 16) {
    fitnessHeadline = 'High-frequency training month';
    fitnessSub = `${data.workoutCount} sessions logged this month`;
  } else if (data.workoutCount >= 8) {
    fitnessHeadline = 'Steady training routine';
    fitnessSub = `${data.workoutCount} sessions logged this month`;
  } else if (data.workoutCount > 0) {
    fitnessHeadline = 'Light training month';
    fitnessSub = `${data.workoutCount} sessions logged this month`;
  } else {
    fitnessHeadline = 'Rest month';
    fitnessSub = `No gym sessions logged in ${monthNameStr}`;
  }

  // 4. Food Copy
  let foodHeadline = 'Dining & meals';
  let foodSub = 'Logged restaurant visits and dishes';

  if (data.diningVisitsCount >= 12) {
    foodHeadline = 'Frequent dining out';
    foodSub = `${data.diningVisitsCount} dining visits recorded`;
  } else if (data.diningVisitsCount === 0) {
    foodHeadline = 'No dining out logged';
    foodSub = 'All meals kept off the dining ledger';
  }

  // 5. Mobility Copy
  let mobilitySub = 'Distance and fuel logs for the month';
  if (data.totalDistanceKm >= 500) {
    mobilitySub = `${data.totalDistanceKm} km covered across your logged trips`;
  } else if (data.totalDistanceKm === 0) {
    mobilitySub = 'No vehicle distance logged this month';
  }

  // 6. Score Commentary
  let scoreCommentary = 'Steady spending and tracking habits.';
  if (data.financialScore >= 820) {
    scoreCommentary = 'Strong budget adherence and consistent tracking.';
  } else if (data.financialScore >= 750) {
    scoreCommentary = 'Healthy balance between spending and savings.';
  } else if (data.financialScore >= 680) {
    scoreCommentary = 'Your financial tracking is building momentum.';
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
