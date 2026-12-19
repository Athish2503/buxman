import { Expense } from '@/types/expense';
import { PriceRange } from '@/types/food';
import { cleanAndNormalizeVendor } from '@/lib/vendor-utils';

const DINING_KEYWORDS = [
  'restaurant',
  'cafe',
  'coffee',
  'bistro',
  'kitchen',
  'dine',
  'dining',
  'grill',
  'pizza',
  'burger',
  'biryani',
  'sushi',
  'bakery',
  'bar',
  'pub',
  'brewery',
  'hotel',
  'dhaba',
  'starbucks',
  'third wave',
  'blue tokai',
  'mcdonald',
  'domino',
  'kfc',
  'haldiram',
  'saravana',
  'barbeque',
];

const FUEL_KEYWORDS = [
  'fuel',
  'petrol',
  'diesel',
  'cng',
  'pump',
  'filling',
  'indianoil',
  'indian oil',
  'iocl',
  'bharat petroleum',
  'bpcl',
  'hindustan petroleum',
  'hpcl',
  'hp petrol',
  'jio-bp',
  'jiobp',
  'nayara',
  'shell',
  'reliance',
  'essar',
  'service center',
  'garage',
];

const STATION_MATCHERS: { match: string[]; station: string }[] = [
  { match: ['indianoil', 'indian oil', 'iocl'], station: 'IndianOil' },
  { match: ['bharat petroleum', 'bpcl'], station: 'Bharat Petroleum' },
  { match: ['hindustan petroleum', 'hpcl', 'hp petrol'], station: 'Hindustan Petroleum' },
  { match: ['jio-bp', 'jiobp', 'jio bp'], station: 'Jio-bp' },
  { match: ['nayara', 'essar'], station: 'Nayara Energy' },
  { match: ['shell'], station: 'Shell' },
  { match: ['reliance'], station: 'Reliance' },
];

export function isDiningNudgeCandidate(expense: Expense): boolean {
  if (expense.type === 'credit') return false;
  const text = `${expense.vendor} ${expense.description || ''} ${(expense.tags || []).join(' ')}`.toLowerCase();
  const cat = (expense.category || '').toLowerCase();

  if (DINING_KEYWORDS.some((kw) => text.includes(kw))) return true;
  if ((cat === 'food' || cat === 'dining' || cat === 'meals') && expense.amount >= 250) {
    return true;
  }
  return false;
}

export function isGarageFuelNudgeCandidate(expense: Expense): boolean {
  if (expense.type === 'credit') return false;
  const text = `${expense.vendor} ${expense.description || ''} ${(expense.tags || []).join(' ')}`.toLowerCase();
  if (FUEL_KEYWORDS.some((kw) => text.includes(kw))) return true;
  return false;
}

export function inferPriceRange(amount: number): PriceRange {
  if (amount < 400) return 'budget';
  if (amount < 1500) return 'mid';
  if (amount < 4000) return 'premium';
  return 'luxury';
}

export function inferFuelStation(expense: Expense): string {
  const text = `${expense.vendor} ${expense.description || ''}`.toLowerCase();
  for (const m of STATION_MATCHERS) {
    if (m.match.some((kw) => text.includes(kw))) return m.station;
  }
  return 'IndianOil';
}

export function getDiningPrefillFromExpense(expense: Expense) {
  return {
    restaurantName: cleanAndNormalizeVendor(expense.vendor) || expense.vendor,
    visitDate: expense.date.slice(0, 10),
    priceRange: inferPriceRange(expense.amount),
    disableExpenseSync: true,
  };
}

export function getGaragePrefillFromExpense(expense: Expense) {
  return {
    totalCost: expense.amount,
    date: expense.date.slice(0, 10),
    station: inferFuelStation(expense),
    expenseId: expense.id,
    disableExpenseSync: true,
  };
}
