import { Expense, ExpenseCategory } from '@/types/expense';
import { storageService } from './storage';

/**
 * Local Intelligence Module
 * Handles auto-categorization, recurring detection, and spending forecasts
 * aligned with categoryService IDs:
 * meals | travel | fuel | lodging | supplies | communication | healthcare | entertainment | home | clothing | other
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
    ],
    category: 'meals',
    priority: 2,
  },
  {
    keywords: [
      'petrol', 'diesel', 'fuel', 'cng', 'shell', 'hpcl', 'bpcl', 'iocl',
      'indianoil', 'indian oil', 'bharat petroleum', 'hindustan petroleum', 'jio-bp', 'nayara',
      'pump', 'refill', 'ev charge',
    ],
    category: 'fuel',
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
    category: 'lodging',
    priority: 2,
  },
  {
    keywords: [
      'amazon', 'flipkart', 'myntra', 'blinkit', 'zepto', 'instamart',
      'bigbasket', 'dmart', 'grocery', 'supermarket', 'nykaa', 'decathlon',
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
      'cinema', 'pvr', 'inox', 'bookmyshow', 'theatre', 'netflix', 'spotify',
      'prime video', 'hotstar', 'youtube', 'gaming', 'steam', 'playstation',
      'concert', 'pub', 'club', 'movie',
    ],
    category: 'entertainment',
    priority: 2,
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
    const query = (merchantOrDesc || '').toLowerCase().trim();
    if (!query) return 'other';

    // 1. Check historical expenses first (exact or substring vendor match)
    try {
      const history = storageService.getExpenses();
      const exactVendor = history.find(
        (e) => e.vendor?.toLowerCase().trim() === query && e.category && e.category !== 'other'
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

    // 2. Keyword pattern matching (highest priority wins)
    let bestMatch: KeywordPattern | null = null;
    for (const pattern of DEFAULT_PATTERNS) {
      if (pattern.keywords.some((k) => query.includes(k))) {
        if (!bestMatch || pattern.priority > bestMatch.priority) {
          bestMatch = pattern;
        }
      }
    }
    if (bestMatch) return bestMatch.category;

    return 'other';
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
    const history = storageService.getExpenses();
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
    const history = storageService.getExpenses();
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
