import { Expense, ExpenseCategory } from '@/types/expense';
import { storageService } from './storage';
import { cleanAndNormalizeVendor, assessVendorQuality } from './vendor-utils';

/**
 * Local Intelligence Module
 * Handles auto-categorization, recurring detection, spending forecasts, and data quality checks
 * aligned with categoryService IDs:
 * meals | groceries | travel | transportation | accommodation | supplies | communication | healthcare | entertainment | home | clothing | other
 */

interface KeywordPattern {
  keywords: string[];
  category: ExpenseCategory;
  priority: number;
}

const DEFAULT_PATTERNS: KeywordPattern[] = [
  {
    keywords: [
      'zomato', 'swiggy', 'uber eats', 'eats', 'restaurant', 'cafe', 'coffee',
      'starbucks', 'third wave', 'blue tokai', 'mcdonalds', 'kfc', 'burger',
      'pizza', 'dominos', 'biryani', 'bakery', 'lunch', 'dinner', 'breakfast',
      'tea', 'chai', 'bistro', 'bar', 'kitchen', 'dhaba', 'canteen', 'haldiram',
      'snacks', 'snack', '7 eleven', '7-eleven', 'food', 'brunch', 'dessert', 'ice cream',
      'bhavan', 'mess', 'darshini', 'sweets', 'tiffin',
    ],
    category: 'meals',
    priority: 2,
  },
  {
    keywords: [
      'vasantham', 'velan', 'super market', 'supermarket', 'supermart', 'grocery',
      'groceries', 'sugar', 'honey', 'provision', 'provisions', 'kirana',
      'blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'd-mart',
      'more supermarket', 'reliance fresh', 'spar', 'nilgiris', 'vegetables',
      'fruits', 'dairy', 'milk', 'departmental store',
    ],
    category: 'groceries',
    priority: 3,
  },
  {
    keywords: [
      'petrol', 'diesel', 'fuel', 'cng', 'shell', 'hpcl', 'bpcl', 'iocl',
      'indianoil', 'indian oil', 'bharat petroleum', 'hindustan petroleum', 'jio-bp', 'nayara',
      'pump', 'refill', 'ev charge',
    ],
    category: 'transportation',
    priority: 3,
  },
  {
    keywords: [
      'uber', 'ola', 'rapido', 'taxi', 'cab', 'metro', 'auto', 'rickshaw',
      'flight', 'indigo', 'air india', 'vistara', 'akasa', 'spicejet',
      'train', 'irctc', 'bus', 'redbus', 'parking', 'fastag', 'toll',
    ],
    category: 'travel',
    priority: 2,
  },
  {
    keywords: [
      'hotel', 'stay', 'airbnb', 'oyo', 'resort', 'hostel', 'makemytrip',
      'goibibo', 'booking.com', 'taj', 'marriott', 'hyatt', 'itc',
    ],
    category: 'accommodation',
    priority: 2,
  },
  {
    keywords: [
      'amazon', 'flipkart', 'myntra', 'nykaa', 'decathlon',
      'stationery', 'supplies', 'apple store', 'croma', 'reliance digital',
    ],
    category: 'supplies',
    priority: 1,
  },
  {
    keywords: [
      'jio', 'airtel', 'vi', 'vodafone', 'bsnl', 'recharge', 'broadband',
      'wifi', 'act fibernet', 'internet', 'mobile', 'postpaid', 'prepaid',
    ],
    category: 'communication',
    priority: 2,
  },
  {
    keywords: [
      'hospital', 'pharmacy', 'medicine', 'clinic', 'doctor', 'apollo',
      '1mg', 'pharmeasy', 'netmeds', 'dental', 'lab', 'diagnostics', 'health',
    ],
    category: 'healthcare',
    priority: 2,
  },
  {
    keywords: [
      'cinema', 'pvr', 'inox', 'pvr inox', 'bookmyshow', 'theatre', 'netflix', 'spotify',
      'prime video', 'hotstar', 'youtube', 'gaming', 'steam', 'playstation',
      'concert', 'pub', 'club', 'movie',
    ],
    category: 'entertainment',
    priority: 3,
  },
  {
    keywords: [
      'rent', 'electricity', 'bescom', 'tata power', 'water', 'gas bill',
      'maintenance', 'urban company', 'plumber', 'electrician', 'cleaning',
      'furniture', 'appliance', 'society', 'ikea', 'lamp',
    ],
    category: 'home',
    priority: 1,
  },
  {
    keywords: [
      'zara', 'h&m', 'uniqlo', 'nike', 'adidas', 'puma', 'levis', 'salon',
      'haircut', 'grooming', 'shirt', 'shoes', 'apparel', 'fashion',
    ],
    category: 'clothing',
    priority: 1,
  },
];

export const localIntelligence = {
  /**
   * Predicts the category for an expense based on merchant/description and past history.
   */
  predictCategory(merchantOrDesc: string, _amount: number): ExpenseCategory {
    const rawQuery = (merchantOrDesc || '').toLowerCase().trim();
    const normalizedQuery = cleanAndNormalizeVendor(merchantOrDesc || '').toLowerCase().trim();
    const query = normalizedQuery || rawQuery;
    if (!query) return 'other';

    // 1. Check keyword patterns first for high-confidence known vendors (e.g. Swiggy, PVR INOX, Vasantham, Sugar)
    let bestMatch: KeywordPattern | null = null;
    for (const pattern of DEFAULT_PATTERNS) {
      if (pattern.keywords.some((k) => query.includes(k) || rawQuery.includes(k))) {
        if (!bestMatch || pattern.priority > bestMatch.priority) {
          bestMatch = pattern;
        }
      }
    }
    if (bestMatch && bestMatch.priority >= 2) return bestMatch.category;

    // 2. Check historical expenses (exact or substring vendor match)
    try {
      const history = storageService.getExpenses();
      const exactVendor = history.find(
        (e) =>
          (e.vendor?.toLowerCase().trim() === rawQuery ||
            cleanAndNormalizeVendor(e.vendor || '').toLowerCase() === query) &&
          e.category &&
          e.category !== 'other'
      );
      if (exactVendor) return exactVendor.category;

      const partialVendor = history.find(
        (e) =>
          e.vendor &&
          e.category &&
          e.category !== 'other' &&
          (query.includes(e.vendor.toLowerCase()) || e.vendor.toLowerCase().includes(query))
      );
      if (partialVendor) return partialVendor.category;
    } catch {
      // Ignore storage errors in isolated test environments
    }

    if (bestMatch) return bestMatch.category;

    return 'other';
  },

  /**
   * Resolves the best category for an expense, upgrading 'other' when localIntelligence recognizes the vendor.
   */
  resolveCategory(expense: Pick<Expense, 'vendor' | 'description' | 'category' | 'amount'>): ExpenseCategory {
    if (expense.category && expense.category !== 'other') {
      return expense.category;
    }
    const predicted = this.predictCategory(`${expense.vendor || ''} ${expense.description || ''}`, expense.amount);
    return predicted || expense.category || 'other';
  },

  /**
   * Pre-export data quality assessment for a list of expenses.
   * Returns flagged items with low-confidence vendor names or uncategorized ('other') entries.
   */
  assessExportQuality(expenses: Expense[]): {
    id: string;
    vendor: string;
    cleanedVendor: string;
    amount: number;
    issues: string[];
  }[] {
    const flagged: {
      id: string;
      vendor: string;
      cleanedVendor: string;
      amount: number;
      issues: string[];
    }[] = [];

    for (const exp of expenses) {
      const issues: string[] = [];
      const vendorCheck = assessVendorQuality(exp.vendor);
      if (vendorCheck.suspicious && vendorCheck.reason) {
        issues.push(vendorCheck.reason);
      }
      const resolvedCat = this.resolveCategory(exp);
      if (resolvedCat === 'other') {
        issues.push('Category is "Other"');
      }
      if (issues.length > 0) {
        flagged.push({
          id: exp.id,
          vendor: exp.vendor,
          cleanedVendor: cleanAndNormalizeVendor(exp.vendor),
          amount: exp.amount,
          issues,
        });
      }
    }
    return flagged;
  },

  /**
   * Suggests recurring expenses based on frequency.
   */
  detectRecurringPotential(): {
    description: string;
    category: ExpenseCategory;
    frequency: 'monthly' | 'weekly';
    confidence: number;
  }[] {
    const history = storageService.getExpenses().filter((e) => e.type !== 'credit');
    const suggestions: any[] = [];

    const groups: Record<string, Expense[]> = {};
    history.forEach((e) => {
      const key = (e.vendor || e.description || '').toLowerCase().trim();
      if (!key) return;
      if (!groups[key]) groups[key] = [];
      groups[key].push(e);
    });

    Object.entries(groups).forEach(([, items]) => {
      if (items.length < 3) return;
      items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      const intervals: number[] = [];
      for (let i = 1; i < items.length; i++) {
        const d1 = new Date(items[i - 1].date).getTime();
        const d2 = new Date(items[i].date).getTime();
        intervals.push((d2 - d1) / (1000 * 60 * 60 * 24));
      }

      const avgInterval = intervals.reduce((s, i) => s + i, 0) / intervals.length;
      const variance =
        intervals.reduce((s, i) => s + Math.pow(i - avgInterval, 2), 0) / intervals.length;

      if (variance < 50) {
        if (avgInterval >= 25 && avgInterval <= 35) {
          suggestions.push({
            description: items[0].vendor || items[0].description,
            category: items[0].category,
            frequency: 'monthly',
            confidence: Math.max(0, 1 - variance / 100),
          });
        } else if (avgInterval >= 5 && avgInterval <= 9) {
          suggestions.push({
            description: items[0].vendor || items[0].description,
            category: items[0].category,
            frequency: 'weekly',
            confidence: Math.max(0, 1 - variance / 100),
          });
        }
      }
    });

    return suggestions;
  },

  /**
   * Forecasts total spending for the next month based on historical average.
   */
  forecastNextMonthSpending(): { predicted: number; confidence: number } {
    const history = storageService.getExpenses().filter((e) => e.type !== 'credit');
    if (history.length === 0) return { predicted: 0, confidence: 0 };

    const monthlyTotals: Record<string, number> = {};
    history.forEach((e) => {
      const month = e.date.slice(0, 7);
      monthlyTotals[month] = (monthlyTotals[month] || 0) + e.amount;
    });

    const totals = Object.values(monthlyTotals);
    if (totals.length === 0) return { predicted: 0, confidence: 0 };

    const avg = totals.reduce((s, t) => s + t, 0) / totals.length;
    const confidence = Math.min(0.9, totals.length / 6);

    return { predicted: Math.round(avg), confidence };
  },
};
