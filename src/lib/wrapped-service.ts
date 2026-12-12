import { isSameMonth, subMonths, format } from 'date-fns';
import { storageService } from '@/lib/storage';
import { gymService } from '@/lib/gym-storage';
import { foodService } from '@/lib/food-service';
import { mediaService } from '@/lib/media-service';
import { fuelService } from '@/lib/modules-storage';
import { settingsService } from '@/lib/settings';
import { categoryService } from '@/lib/category-service';
import { calculateUserShare, isDebitExpense } from '@/lib/utils';

export interface MonthlyWrappedData {
  monthName: string; // e.g., "August 2026"
  monthDate: Date;
  userName: string;
  avatarIcon: string;
  currency: string;
  
  // Financials
  totalSpent: number;
  lastMonthSpent: number;
  spendingTrendPct: number | null; // e.g. +12 or -5
  personalSpent: number;
  reimbursableSpent: number;
  reimbursableRecovered: number;
  topCategory: { name: string; amount: number; percentage: number } | null;
  topVendor: { name: string; count: number; amount: number } | null;
  transactionCount: number;

  // Gym & Fitness
  workoutCount: number;
  totalVolumeKg: number;
  totalVolumeLbs: number;
  totalDurationMinutes: number;
  topMuscle: string | null;
  topExercise: { name: string; count: number } | null;
  elephantEquivalents: number; // 1 elephant ~= 5000 kg

  // Food & Dining
  diningVisitsCount: number;
  topRestaurant: { name: string; visits: number; totalSpent: number } | null;
  favoriteCuisine: string | null;
  totalFoodSpent: number;

  // Media & Entertainment
  mediaWatchedCount: number;
  topRatedMedia: { title: string; rating?: number; posterUrl?: string; type: string } | null;

  // Garage & Fuel
  fuelLogsCount: number;
  totalFuelSpent: number;
  totalDistanceKm: number;

  // Health Score (0-900)
  financialScore: number;
  healthScoreBadge: string;
}

export const wrappedService = {
  getMonthlyWrappedData(explicitDate?: Date): MonthlyWrappedData {
    const now = new Date();
    // If no explicit date is provided, and we are early in the current month (day <= 7), default to recap of the PREVIOUS month (e.g. August recap on Sept 1st)
    let targetDate = explicitDate;
    if (!targetDate) {
      if (now.getDate() <= 7) {
        targetDate = subMonths(now, 1);
      } else {
        targetDate = now;
      }
    }

    const expenses = storageService.getExpenses().filter(isDebitExpense);
    const settings = settingsService.get();
    const userProfile = settings.userProfile;
    const monthlyBudget =
      (settings.budgets || [])
        .filter(b => b.period === 'monthly')
        .reduce((sum, b) => sum + (b.limit || 0), 0) || 50000;
    const currency = settings.currency || 'INR';

    const userName = userProfile?.nickname || userProfile?.name || 'Explorer';
    const avatarIcon = userProfile?.avatarIcon || 'Zap';

    // 1. Financial Filtering
    const thisMonthExpenses = expenses.filter(e => isSameMonth(new Date(e.date), targetDate));
    const lastMonthExpenses = expenses.filter(e => isSameMonth(new Date(e.date), subMonths(targetDate, 1)));

    const totalSpent = thisMonthExpenses.reduce((s, e) => s + calculateUserShare(e), 0);
    const lastMonthSpent = lastMonthExpenses.reduce((s, e) => s + calculateUserShare(e), 0);
    
    let spendingTrendPct: number | null = null;
    if (lastMonthSpent > 0) {
      spendingTrendPct = Math.round(((totalSpent - lastMonthSpent) / lastMonthSpent) * 100);
    }

    const personalSpent = thisMonthExpenses
      .filter(e => !e.isReimbursement)
      .reduce((s, e) => s + calculateUserShare(e), 0);

    const reimbursableSpent = thisMonthExpenses
      .filter(e => e.isReimbursement)
      .reduce((s, e) => s + calculateUserShare(e), 0);

    const reimbursableRecovered = thisMonthExpenses
      .filter(e => e.isReimbursement && e.status === 'reimbursed')
      .reduce((s, e) => s + calculateUserShare(e), 0);

    // Top Category
    const categoryTotals: Record<string, number> = {};
    thisMonthExpenses.forEach(e => {
      const cat = e.category || 'Other';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + calculateUserShare(e);
    });
    let topCatName = '';
    let topCatAmt = 0;
    Object.entries(categoryTotals).forEach(([cat, amt]) => {
      if (amt > topCatAmt) {
        topCatAmt = amt;
        topCatName = cat;
      }
    });

    const allCategories = categoryService.getAll();
    const matchedTopCategory = allCategories.find(c => c.id === topCatName);
    const resolvedTopCatName = matchedTopCategory ? matchedTopCategory.label : topCatName;

    const topCategory = topCatAmt > 0 ? {
      name: resolvedTopCatName,
      amount: topCatAmt,
      percentage: totalSpent > 0 ? Math.round((topCatAmt / totalSpent) * 100) : 0,
    } : null;

    // Top Vendor
    const vendorStats: Record<string, { count: number; amount: number }> = {};
    thisMonthExpenses.forEach(e => {
      const v = e.vendor ? e.vendor.trim() : 'Unknown Vendor';
      if (!vendorStats[v]) vendorStats[v] = { count: 0, amount: 0 };
      vendorStats[v].count += 1;
      vendorStats[v].amount += calculateUserShare(e);
    });

    let topVendorName = '';
    let topVendorCount = 0;
    let topVendorAmt = 0;
    Object.entries(vendorStats).forEach(([v, stat]) => {
      if (stat.amount > topVendorAmt) {
        topVendorName = v;
        topVendorCount = stat.count;
        topVendorAmt = stat.amount;
      }
    });

    const topVendor = topVendorAmt > 0 ? {
      name: topVendorName,
      count: topVendorCount,
      amount: topVendorAmt,
    } : null;

    // 2. Gym & Fitness Stats
    const gymLogs = gymService.getWorkoutLogs ? gymService.getWorkoutLogs() : [];
    const monthlyWorkouts = gymLogs.filter(w => isSameMonth(new Date(w.date), targetDate));
    
    let totalVolumeKg = 0;
    let totalDurationMinutes = 0;
    const muscleCounts: Record<string, number> = {};
    const exerciseCounts: Record<string, number> = {};

    monthlyWorkouts.forEach(w => {
      totalDurationMinutes += w.durationMinutes || 0;
      w.exercises?.forEach(ex => {
        if (ex.primaryMuscle) {
          muscleCounts[ex.primaryMuscle] = (muscleCounts[ex.primaryMuscle] || 0) + 1;
        }
        if (ex.exerciseName) {
          exerciseCounts[ex.exerciseName] = (exerciseCounts[ex.exerciseName] || 0) + 1;
        }
        ex.sets?.forEach(set => {
          if (set.completed && set.weightKg && set.reps) {
            totalVolumeKg += set.weightKg * set.reps;
          }
        });
      });
    });

    let topMuscle: string | null = null;
    let topMuscleCount = 0;
    Object.entries(muscleCounts).forEach(([m, c]) => {
      if (c > topMuscleCount) {
        topMuscleCount = c;
        topMuscle = m;
      }
    });

    let topExName = '';
    let topExCount = 0;
    Object.entries(exerciseCounts).forEach(([e, c]) => {
      if (c > topExCount) {
        topExCount = c;
        topExName = e;
      }
    });

    const topExercise = topExCount > 0 ? { name: topExName, count: topExCount } : null;
    const totalVolumeLbs = Math.round(totalVolumeKg * 2.20462);
    const elephantEquivalents = Number((totalVolumeKg / 5000).toFixed(1));

    // 3. Dining & Food Stats
    const diningExps = foodService.getExperiences();
    const monthlyDining = diningExps.filter(d => {
      const dateStr = d.visitDate || d.createdAt;
      return isSameMonth(new Date(dateStr), targetDate);
    });

    const restaurantStats: Record<string, { visits: number; totalSpent: number }> = {};
    const cuisineCounts: Record<string, number> = {};
    let totalFoodSpent = 0;

    monthlyDining.forEach(d => {
      const rest = d.restaurantName || 'Local Diner';
      if (!restaurantStats[rest]) restaurantStats[rest] = { visits: 0, totalSpent: 0 };
      const experienceSpent = (d.dishes || []).reduce((sum, dish) => sum + (dish.price || 0), 0);
      restaurantStats[rest].visits += 1;
      restaurantStats[rest].totalSpent += experienceSpent;
      totalFoodSpent += experienceSpent;

      if (d.cuisine) {
        cuisineCounts[d.cuisine] = (cuisineCounts[d.cuisine] || 0) + 1;
      }
    });

    // Also factor in Food expenses from main expense ledger if foodService dining is empty
    if (totalFoodSpent === 0) {
      thisMonthExpenses
        .filter(e => {
          const catLabel = (allCategories.find(c => c.id === e.category)?.label || e.category || '').toLowerCase();
          return catLabel.includes('food') || catLabel.includes('dining');
        })
        .forEach(e => {
          totalFoodSpent += calculateUserShare(e);
        });
    }

    let topRestName = '';
    let topRestVisits = 0;
    let topRestSpent = 0;
    Object.entries(restaurantStats).forEach(([r, stat]) => {
      if (stat.visits > topRestVisits) {
        topRestName = r;
        topRestVisits = stat.visits;
        topRestSpent = stat.totalSpent;
      }
    });

    const topRestaurant = topRestVisits > 0 ? {
      name: topRestName,
      visits: topRestVisits,
      totalSpent: topRestSpent,
    } : null;

    let favoriteCuisine: string | null = null;
    let maxCuisineCount = 0;
    Object.entries(cuisineCounts).forEach(([c, count]) => {
      if (count > maxCuisineCount) {
        maxCuisineCount = count;
        favoriteCuisine = c;
      }
    });

    // 4. Media Stats
    const mediaItems = mediaService.getMedia();
    const monthlyMedia = mediaItems.filter(m => isSameMonth(new Date(m.createdAt), targetDate));
    let topMediaItem: { title: string; rating?: number; posterUrl?: string; type: string } | null = null;
    
    if (monthlyMedia.length > 0) {
      const sortedByRating = [...monthlyMedia].sort((a, b) => (b.rating || 0) - (a.rating || 0));
      const top = sortedByRating[0];
      topMediaItem = {
        title: top.title,
        rating: top.rating,
        posterUrl: top.posterUrl,
        type: top.type,
      };
    }

    // 5. Fuel & Garage
    const fuelLogs = fuelService.getLogs();
    const monthlyFuel = fuelLogs.filter(f => isSameMonth(new Date(f.date), targetDate));
    const totalFuelSpent = monthlyFuel.reduce((s, f) => s + (f.totalCost || 0), 0);
    const totalDistanceKm = monthlyFuel.reduce((s, f) => s + (f.distanceSinceLast || 0), 0);

    // 6. Financial Score (Calculated 300 - 900)
    let score = 750;
    if (monthlyBudget > 0) {
      const ratio = totalSpent / monthlyBudget;
      if (ratio <= 0.7) score += 90;
      else if (ratio <= 0.9) score += 50;
      else if (ratio <= 1.0) score += 20;
      else score -= Math.min(150, Math.round((ratio - 1.0) * 200));
    }
    if (monthlyWorkouts.length >= 8) score += 40;
    if (reimbursableRecovered > 0) score += 20;
    score = Math.max(350, Math.min(890, score));

    let healthScoreBadge = 'Budget Mastermind';
    if (score >= 820) healthScoreBadge = 'Financial Prodigy';
    else if (score >= 750) healthScoreBadge = 'Smart Saver';
    else if (score >= 680) healthScoreBadge = 'Steady Optimizer';
    else healthScoreBadge = 'Active Spender';

    return {
      monthName: format(targetDate, 'MMMM yyyy'),
      monthDate: targetDate,
      userName,
      avatarIcon,
      currency,
      totalSpent,
      lastMonthSpent,
      spendingTrendPct,
      personalSpent,
      reimbursableSpent,
      reimbursableRecovered,
      topCategory,
      topVendor,
      transactionCount: thisMonthExpenses.length,

      workoutCount: monthlyWorkouts.length,
      totalVolumeKg,
      totalVolumeLbs,
      totalDurationMinutes,
      topMuscle,
      topExercise,
      elephantEquivalents,

      diningVisitsCount: monthlyDining.length,
      topRestaurant,
      favoriteCuisine,
      totalFoodSpent,

      mediaWatchedCount: monthlyMedia.length,
      topRatedMedia: topMediaItem,

      fuelLogsCount: monthlyFuel.length,
      totalFuelSpent,
      totalDistanceKm,

      financialScore: score,
      healthScoreBadge,
    };
  },

  getTargetMonthKey(explicitDate?: Date): string {
    const now = new Date();
    let targetDate = explicitDate;
    if (!targetDate) {
      if (now.getDate() <= 7) {
        targetDate = subMonths(now, 1);
      } else {
        targetDate = now;
      }
    }
    return format(targetDate, 'yyyy-MM');
  },

  isMonthDismissedOrViewed(explicitDate?: Date): boolean {
    const key = this.getTargetMonthKey(explicitDate);
    try {
      return localStorage.getItem(`pixel_wrapped_seen_${key}`) === 'true';
    } catch {
      return false;
    }
  },

  markMonthAsViewed(explicitDate?: Date): void {
    const key = this.getTargetMonthKey(explicitDate);
    try {
      localStorage.setItem(`pixel_wrapped_seen_${key}`, 'true');
      window.dispatchEvent(new CustomEvent('wrapped-status-changed', { detail: { key, seen: true } }));
    } catch (e) {
      console.error(e);
    }
  },

  resetMonthStatus(explicitDate?: Date): void {
    const key = this.getTargetMonthKey(explicitDate);
    try {
      localStorage.removeItem(`pixel_wrapped_seen_${key}`);
      window.dispatchEvent(new CustomEvent('wrapped-status-changed', { detail: { key, seen: false } }));
    } catch (e) {
      console.error(e);
    }
  }
};

