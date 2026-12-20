import { storageService } from '@/lib/storage';
import { contactService } from '@/lib/contact-service';
import { tripService } from '@/lib/trip-service';
import { mileageService } from '@/lib/modules-storage';
import { foodService } from '@/lib/food-service';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { categoryService } from '@/lib/category-service';
import { cleanAndNormalizeVendor } from '@/lib/vendor-utils';

export interface EntityVocabulary {
  vendors: string[];
  categories: { id: string; label: string; aliases: string[] }[];
  contacts: { id: string; name: string }[];
  trips: { id: string; name: string }[];
  vehicles: string[];
  restaurants: string[];
  cuisines: string[];
  dishes: string[];
  mediaGenres: string[];
  tags: string[];
  vendorToCategory: Map<string, string>;
}

const HINGLISH_CATEGORY_ALIASES: Record<string, string[]> = {
  meals: ['food', 'dining', 'meal', 'meals', 'khana', 'chai', 'coffee', 'snacks', 'lunch', 'dinner', 'breakfast'],
  food: ['food', 'dining', 'meal', 'meals', 'khana', 'chai', 'coffee', 'snacks', 'lunch', 'dinner', 'breakfast'],
  groceries: ['groceries', 'grocery', 'supermarket', 'provisions', 'kirana'],
  transportation: ['transport', 'transportation', 'commute', 'cab', 'taxi', 'auto', 'metro', 'uber', 'ola', 'gaadi', 'fuel', 'petrol', 'diesel'],
  travel: ['travel', 'flight', 'flights', 'hotel', 'hotels', 'stay', 'lodging', 'trip', 'safar'],
  utilities: ['utilities', 'bills', 'bill', 'electricity', 'bijli', 'wifi', 'internet', 'recharge', 'mobile', 'rent', 'gas', 'water'],
  shopping: ['shopping', 'clothes', 'kapde', 'amazon', 'flipkart', 'myntra', 'retail'],
  supplies: ['shopping', 'supplies', 'stationery', 'retail'],
  entertainment: ['entertainment', 'movies', 'cinema', 'games', 'gaming', 'fun'],
  healthcare: ['health', 'healthcare', 'medical', 'doctor', 'pharmacy', 'medicine', 'dawai', 'hospital'],
  office: ['office', 'work', 'software', 'saas', 'stationery', 'supplies'],
};

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function fuzzyMatchScore(needle: string, haystack: string): number {
  const a = needle.toLowerCase().trim();
  const b = haystack.toLowerCase().trim();
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (b.includes(a) || a.includes(b)) {
    return Math.min(a.length, b.length) / Math.max(a.length, b.length) + 0.15;
  }
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  const sim = 1 - dist / maxLen;
  return sim >= 0.72 ? sim : 0;
}

export function buildEntityVocabulary(): EntityVocabulary {
  const expenses = storageService.getExpenses();
  const vendorSet = new Set<string>();
  const tagSet = new Set<string>();
  const vendorCatCounts = new Map<string, Map<string, number>>();

  for (const e of expenses) {
    const norm = cleanAndNormalizeVendor(e.vendor) || e.vendor;
    if (norm) {
      vendorSet.add(norm);
      const lower = norm.toLowerCase();
      const catMap = vendorCatCounts.get(lower) || new Map<string, number>();
      catMap.set(e.category, (catMap.get(e.category) || 0) + 1);
      vendorCatCounts.set(lower, catMap);
    }
    for (const t of e.tags || []) {
      if (t) tagSet.add(t);
    }
  }

  // Learn dominant vendor -> category mapping from user's own history
  const vendorToCategory = new Map<string, string>();
  for (const [v, counts] of vendorCatCounts.entries()) {
    let bestCat = '';
    let bestCount = 0;
    for (const [cat, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestCat = cat;
      }
    }
    if (bestCat) vendorToCategory.set(v, bestCat);
  }

  const allCats = categoryService.getAll();
  const seenCatIds = new Set(allCats.map((c) => c.id.toLowerCase()));
  const extraCats = Array.from(
    new Set(expenses.map((e) => e.category).filter((c) => c && !seenCatIds.has(c.toLowerCase())))
  ).map((id) => ({ id, label: id }));

  const categories = [
    ...extraCats.map((c) => ({
      id: c.id,
      label: c.label,
      aliases: Array.from(
        new Set([c.id.toLowerCase(), ...(HINGLISH_CATEGORY_ALIASES[c.id.toLowerCase()] || [])])
      ),
    })),
    ...allCats.map((c) => ({
      id: c.id,
      label: c.label,
      aliases: Array.from(
        new Set([
          c.id.toLowerCase(),
          c.label.toLowerCase(),
          ...(HINGLISH_CATEGORY_ALIASES[c.id.toLowerCase()] || []),
        ])
      ),
    })),
  ];

  const contacts = contactService.getContacts().map((c) => ({ id: c.id, name: c.name }));
  const trips = (() => {
    try {
      return tripService.getTrips().map((t) => ({ id: t.id, name: t.name }));
    } catch {
      return [];
    }
  })();
  const vehicles = (() => {
    try {
      return mileageService.getVehicles().map((v) => v.name);
    } catch {
      return [];
    }
  })();
  const dining = (() => {
    try {
      return foodService.getExperiences();
    } catch {
      return [];
    }
  })();
  const restaurants = Array.from(new Set(dining.map((d) => d.restaurantName).filter(Boolean)));
  const cuisines = Array.from(new Set(dining.map((d) => d.cuisine || '').filter(Boolean)));
  const dishes = Array.from(
    new Set(dining.flatMap((d) => (d.dishes || []).map((x) => x.name)).filter(Boolean))
  );

  let mediaGenres: string[] = [];
  try {
    gymService.getWorkoutLogs();
    const media = mediaService.getMedia();
    mediaGenres = Array.from(new Set(media.flatMap((m) => m.genres || []).filter(Boolean)));
  } catch {}

  return {
    vendors: Array.from(vendorSet),
    categories,
    contacts,
    trips,
    vehicles,
    restaurants,
    cuisines,
    dishes,
    mediaGenres,
    tags: Array.from(tagSet),
    vendorToCategory,
  };
}
