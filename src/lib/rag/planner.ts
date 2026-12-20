import { endOfMonth, format, startOfMonth, subDays, subMonths } from 'date-fns';
import {
  DateRangeSpec,
  FilterClause,
  GroupByField,
  QueryMetric,
  QueryPlan,
  RagModuleName,
  validateQueryPlan,
} from './schema';
import { buildEntityVocabulary, EntityVocabulary, fuzzyMatchScore } from './entity-vocabulary';

export interface ClarificationOption {
  label: string;
  patchedQuery: string;
}

export interface PlanResult {
  plan?: QueryPlan;
  confidence: number; // 0..1
  isLookup?: boolean;
  clarification?: {
    question: string;
    options: ClarificationOption[];
  };
  unanswerableReason?: string;
}

export type OnDeviceLlmHook = (query: string, schemaSummary: string) => Promise<string | null>;
let customLlmHook: OnDeviceLlmHook | null = null;

export function registerOnDeviceLlmPlanner(hook: OnDeviceLlmHook | null) {
  customLlmHook = hook;
}

export async function planWithOptionalLlm(query: string): Promise<QueryPlan | null> {
  if (!customLlmHook) return null;
  try {
    const raw = await customLlmHook(
      query,
      'Modules: expenses, claims, splits, fuel, trips, dining, gym, watchlist, contacts. Metrics: sum, count, avg, min, max, top_n, list, exists, compare, trend, ratio.'
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validateQueryPlan(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const MONTH_SHORT = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function getIstNow(): Date {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 3600 * 1000;
  return new Date(istMs);
}

function fmtDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseDateRange(query: string): DateRangeSpec | undefined {
  const q = query.toLowerCase();
  const now = getIstNow();
  const todayStr = fmtDate(now);

  if (/\btoday\b|\baaj\b/.test(q)) {
    return { start: todayStr, end: todayStr, label: 'Today' };
  }
  if (/\byesterday\b|\bkal\b/.test(q)) {
    const y = fmtDate(subDays(now, 1));
    return { start: y, end: y, label: 'Yesterday' };
  }
  const lastNDays = q.match(/\blast\s+(\d+)\s+days?\b/);
  if (lastNDays) {
    const n = Math.max(1, Math.min(365, Number(lastNDays[1])));
    return {
      start: fmtDate(subDays(now, n - 1)),
      end: todayStr,
      label: `Last ${n} days`,
    };
  }
  if (/\bthis week\b/.test(q)) {
    const dayOfWeek = (now.getUTCDay() + 6) % 7; // Monday = 0
    return {
      start: fmtDate(subDays(now, dayOfWeek)),
      end: todayStr,
      label: 'This week',
    };
  }
  if (/\blast week\b/.test(q)) {
    const dayOfWeek = (now.getUTCDay() + 6) % 7;
    const endLast = subDays(now, dayOfWeek + 1);
    const startLast = subDays(endLast, 6);
    return { start: fmtDate(startLast), end: fmtDate(endLast), label: 'Last week' };
  }
  if (/\bthis month\b/.test(q)) {
    const s = startOfMonth(now);
    const e = endOfMonth(now);
    return { start: format(s, 'yyyy-MM-dd'), end: format(e, 'yyyy-MM-dd'), label: format(now, 'MMM yyyy') };
  }
  if (/\blast month\b/.test(q)) {
    const prev = subMonths(now, 1);
    return {
      start: format(startOfMonth(prev), 'yyyy-MM-dd'),
      end: format(endOfMonth(prev), 'yyyy-MM-dd'),
      label: format(prev, 'MMM yyyy'),
    };
  }

  // Indian Financial Year: FY25, FY2025, FY25-26, this fy, last fy
  if (/\bthis\s+fy\b|\bcurrent\s+fy\b/.test(q)) {
    const yr = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    return { start: `${yr}-04-01`, end: `${yr + 1}-03-31`, label: `FY ${yr}-${String(yr + 1).slice(-2)}` };
  }
  if (/\blast\s+fy\b/.test(q)) {
    const yr = (now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1) - 1;
    return { start: `${yr}-04-01`, end: `${yr + 1}-03-31`, label: `FY ${yr}-${String(yr + 1).slice(-2)}` };
  }
  const fyMatch = q.match(/\bfy\s*(\d{2,4})(?:\s*[-/]\s*(\d{2,4}))?\b/);
  if (fyMatch) {
    let startYr = Number(fyMatch[1]);
    if (startYr < 100) startYr += 2000;
    // Note: in India "FY26" often means FY 2025-26 if no range; if 2nd group exists use startYr..endYr
    if (fyMatch[2]) {
      return { start: `${startYr}-04-01`, end: `${startYr + 1}-03-31`, label: `FY ${startYr}-${String(startYr + 1).slice(-2)}` };
    }
    return { start: `${startYr - 1}-04-01`, end: `${startYr}-03-31`, label: `FY ${startYr - 1}-${String(startYr).slice(-2)}` };
  }

  if (/\bthis year\b/.test(q)) {
    const yr = now.getUTCFullYear();
    return { start: `${yr}-01-01`, end: `${yr}-12-31`, label: String(yr) };
  }
  if (/\blast year\b/.test(q)) {
    const yr = now.getUTCFullYear() - 1;
    return { start: `${yr}-01-01`, end: `${yr}-12-31`, label: String(yr) };
  }

  const qMatch = q.match(/\bq([1-4])\b/);
  if (qMatch) {
    const qNum = Number(qMatch[1]);
    const yrMatch = q.match(/\b(20\d{2})\b/);
    const yr = yrMatch ? Number(yrMatch[1]) : now.getUTCFullYear();
    const startMonth = (qNum - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const s = new Date(Date.UTC(yr, startMonth - 1, 1));
    const e = endOfMonth(new Date(Date.UTC(yr, endMonth - 1, 1)));
    return { start: fmtDate(s), end: format(e, 'yyyy-MM-dd'), label: `Q${qNum} ${yr}` };
  }

  // Explicit single dates: "2026-11-28", "28/11/2026", "Nov 28, 2026", "28 Nov 2026", "Nov 28", "28 Nov"
  const isoMatch = q.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return { start: isoMatch[1], end: isoMatch[1], label: isoMatch[1] };
  }
  const slashMatch = q.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (slashMatch) {
    const dStr = `${slashMatch[3]}-${slashMatch[2].padStart(2, '0')}-${slashMatch[1].padStart(2, '0')}`;
    return { start: dStr, end: dStr, label: dStr };
  }

  for (let i = 0; i < 12; i++) {
    const full = MONTH_NAMES[i];
    const abbr = MONTH_SHORT[i];
    const mPat = `(?:${full}|${abbr})`;
    const mFirst = q.match(new RegExp(`\\b${mPat}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?\\b`, 'i'));
    const dFirst = q.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${mPat}(?:,?\\s+(20\\d{2}))?\\b`, 'i'));
    const hit = mFirst || dFirst;
    if (hit) {
      const dayNum = Number(hit[1]);
      if (dayNum >= 1 && dayNum <= 31) {
        const yr = hit[2] ? Number(hit[2]) : now.getUTCFullYear();
        const mStr = String(i + 1).padStart(2, '0');
        const dStr = `${yr}-${mStr}-${String(dayNum).padStart(2, '0')}`;
        return { start: dStr, end: dStr, label: `${abbr.charAt(0).toUpperCase() + abbr.slice(1)} ${dayNum}, ${yr}` };
      }
    }
  }

  for (let i = 0; i < 12; i++) {
    const full = MONTH_NAMES[i];
    const abbr = MONTH_SHORT[i];
    if (new RegExp(`\\b(${full}|${abbr})\\b`, 'i').test(q)) {
      const yrMatch = q.match(/\b(20\d{2})\b/);
      const yr = yrMatch ? Number(yrMatch[1]) : now.getUTCFullYear();
      const mDate = new Date(Date.UTC(yr, i, 1));
      return {
        start: format(startOfMonth(mDate), 'yyyy-MM-dd'),
        end: format(endOfMonth(mDate), 'yyyy-MM-dd'),
        label: `${full.charAt(0).toUpperCase() + full.slice(1)} ${yr}`,
      };
    }
  }

  return undefined;
}

function detectMetric(q: string): { metric: QueryMetric; orderBy?: 'asc' | 'desc'; limit?: number } {
  if (/\b(vs\.?|versus|compared to|compare)\b/.test(q)) return { metric: 'compare' };
  if (/\b(percent|percentage|% of|share of|ratio)\b/.test(q)) return { metric: 'ratio' };
  if (/\b(trend|by month|monthly breakdown|over time)\b/.test(q)) return { metric: 'trend' };
  if (/\b(how many|count|number of|times did|kitni baar)\b/.test(q)) return { metric: 'count' };
  if (/\b(average|avg|mean|per visit|per ride|per meal|per session)\b/.test(q)) return { metric: 'avg' };
  const topMatch = q.match(/\btop\s+(\d+)\b/);
  if (topMatch || /\b(biggest|largest|highest|most expensive|best|longest)\b/.test(q)) {
    const isPlural = /\b(expenses|spots|restaurants|movies|series|workouts|claims)\b/.test(q);
    const lim = topMatch ? Math.min(15, Math.max(1, Number(topMatch[1]))) : !isPlural ? 1 : 5;
    if (lim === 1 && !topMatch) {
      return { metric: 'max', orderBy: 'desc', limit: 1 };
    }
    return { metric: 'top_n', orderBy: 'desc', limit: lim };
  }
  if (/\b(cheapest|lowest|smallest|minimum|min)\b/.test(q)) {
    return { metric: 'min', orderBy: 'asc', limit: 1 };
  }
  if (/\b(most visited|went to the most|go to the most|visit the most)\b/.test(q) && /\b(restaurant|restaurants|dining|spot|spots|place|places)\b/.test(q)) {
    return { metric: 'count', orderBy: 'desc', limit: 5 };
  }
  if (/\b(spend the most|spent the most|most spent)\b/.test(q)) {
    return { metric: 'sum', orderBy: 'desc', limit: 5 };
  }
  if (/^(did i|have i|any |is there|was there)\b/.test(q)) return { metric: 'exists' };
  if (/^(show|list|which|who|what are|what am i|what did i|where did i|recommend|suggest|find|get)\b/.test(q) && !/\b(total|sum|how much)\b/.test(q)) {
    return { metric: 'list' };
  }
  if (/\b(recommended by|suggested by)\b/.test(q)) return { metric: 'list' };
  return { metric: 'sum' };
}

function detectGroupBy(q: string): GroupByField | undefined {
  if (/\b(most visited|went to the most|go to the most|visit the most)\b/.test(q)) return 'restaurantName';
  if (/\b(spend the most|spent the most|most spent)\b/.test(q)) {
    if (/\b(category|categories)\b/.test(q)) return 'category';
    return 'vendor';
  }
  if (/\b(by|per)\s+category\b|\bcategory breakdown\b/.test(q)) return 'category';
  if (/\b(by|per)\s+(vendor|merchant|store)\b/.test(q)) return 'vendor';
  if (/\b(by|per)\s+month\b|\btrend\b/.test(q)) return 'month';
  if (/\b(by|per)\s+status\b/.test(q)) return 'status';
  if (/\b(by|per)\s+vehicle\b/.test(q)) return 'vehicle';
  if (/\b(by|per)\s+cuisine\b/.test(q)) return 'cuisine';
  if (/\b(by|per)\s+platform\b/.test(q)) return 'platform';
  return undefined;
}

function detectModule(q: string, vocab?: EntityVocabulary): RagModuleName {
  if (/\b(gross|including claims|before reimbursement)\b/.test(q)) return 'expenses';
  if (/\b(claim|claims|reimburse|reimbursement|reimbursements|reimbursable)\b/.test(q)) return 'claims';
  if (/\b(split|splits|owe|owed|owes|iou|ious|udhar|borrow|lent)\b/.test(q)) return 'splits';
  if (/\b(fuel|petrol|diesel|cng|mileage|economy|km\/l|kmpl|odometer|garage|refill|liters?|litres?)\b/.test(q)) return 'fuel';
  if (/\b(trip|trips|vacation|holiday)\b/.test(q)) return 'trips';
  if (/\b(dining|restaurant|restaurants|dish|dishes|cuisine|ate|eat|what did i have|recommend.*place|where should i eat)\b/.test(q)) return 'dining';
  if (vocab && vocab.restaurants.some((r) => q.includes(r.toLowerCase())) && /\b(visit|visited|rating|rate|review|had|have|eat|ate|order|ordered|dish|dishes)\b/.test(q)) {
    return 'dining';
  }
  if (vocab && vocab.dishes.some((d) => d.length >= 3 && q.includes(d.toLowerCase()))) return 'dining';
  if (vocab && vocab.cuisines.some((c) => c && q.includes(c.toLowerCase()))) return 'dining';
  if (/\b(gym|workout|workouts|exercise|exercises|training|fitness)\b/.test(q)) return 'gym';
  if (/\b(watchlist|watch next|watching|watched|recommend.*movie|recommend.*series|recommend.*show|what should i watch|movie|movies|series|tv shows?|shows|film|films)\b/.test(q)) return 'watchlist';
  if (/\b(contacts?|friends?)\b/.test(q) && !/\bowe\b/.test(q)) return 'contacts';
  return 'expenses';
}

function extractFiltersFromFragment(
  frag: string,
  vocab: EntityVocabulary,
  module: RagModuleName
): { filters: FilterClause[]; matchedEntities: string[]; ambiguities: ClarificationOption[] } {
  const q = frag.toLowerCase();
  const filters: FilterClause[] = [];
  const matchedEntities: string[] = [];
  const ambiguities: ClarificationOption[] = [];

  // Negation extraction: "excluding X" / "except X" / "without X"
  const negMatch = q.match(/\b(?:excluding|except|without|not)\s+([a-z0-9\s]+?)(?:\s+(?:in|for|this|last|on)\b|$)/i);
  const negTerm = negMatch ? negMatch[1].trim() : '';

  // Status filters for claims
  if (module === 'claims') {
    if (/\b(unpaid|open|due)\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'unpaid' });
    else if (/\bpending\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'pending' });
    else if (/\bapproved\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'approved' });
    else if (/\breimbursed\b|\bpaid\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'reimbursed' });
    else if (/\brejected\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'rejected' });
  }

  // Splits direction
  if (module === 'splits') {
    if (/\b(owe me|owes me|owed to me|am i owed)\b/.test(q)) {
      filters.push({ field: 'direction', op: 'eq', value: 'owed_to_you' });
    } else if (/\b(i owe|you owe)\b/.test(q)) {
      filters.push({ field: 'direction', op: 'eq', value: 'you_owe' });
    }
  }

  // Income / Credit filter
  if (module === 'expenses' && /\b(income|salary|credit|credits|refund|refunds|earned)\b/.test(q)) {
    filters.push({ field: 'type', op: 'eq', value: 'credit' });
  }

  // Watchlist status / type / genre / recommendedBy
  if (module === 'watchlist') {
    if (/\bmovies?\b/.test(q)) filters.push({ field: 'type', op: 'eq', value: 'movie' });
    if (/\b(series|tv shows?|shows)\b/.test(q)) filters.push({ field: 'type', op: 'eq', value: 'series' });
    if (/\bwatching\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'watching' });
    else if (/\bwatched\b/.test(q)) filters.push({ field: 'status', op: 'eq', value: 'watched' });
    else if (/\b(next|queue|to watch|recommend|suggest|should i watch)\b/.test(q)) {
      filters.push({ field: 'status', op: 'eq', value: 'to_watch' });
    }
    for (const g of vocab.mediaGenres) {
      if (g && q.includes(g.toLowerCase())) {
        filters.push({ field: 'genres', op: 'contains', value: g });
        matchedEntities.push(g);
        break;
      }
    }
    for (const c of vocab.contacts) {
      if (new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(q)) {
        filters.push({ field: 'recommendedBy', op: 'contains', value: c.name });
        matchedEntities.push(c.name);
        break;
      }
    }
  }

  // Match contacts
  if (module === 'splits' || module === 'contacts') {
    for (const c of vocab.contacts) {
      if (new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(q)) {
        filters.push({ field: module === 'splits' ? 'contact' : 'name', op: 'contains', value: c.name });
        matchedEntities.push(c.name);
        break;
      }
    }
  }

  // Match vehicles in fuel
  if (module === 'fuel') {
    for (const v of vocab.vehicles) {
      if (q.includes(v.toLowerCase())) {
        filters.push({ field: 'vehicle', op: 'contains', value: v });
        matchedEntities.push(v);
        break;
      }
    }
  }

  // Match vendors / categories / restaurants / trips via fuzzy resolution
  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  // Check exact/fuzzy vendor match first (for expenses & claims)
  if (module === 'expenses' || module === 'claims') {
    const vendorMatches: { vendor: string; score: number }[] = [];
    for (const v of vocab.vendors) {
      const vl = v.toLowerCase();
      if (q.includes(vl)) {
        vendorMatches.push({ vendor: v, score: 1 });
        continue;
      }
      for (const tok of tokens) {
        if (['spend', 'spent', 'much', 'many', 'this', 'last', 'month', 'year', 'with', 'from', 'total', 'average', 'claims', 'claim', 'expenses'].includes(tok)) continue;
        const s = fuzzyMatchScore(tok, vl);
        if (s >= 0.72) vendorMatches.push({ vendor: v, score: s });
      }
    }
    vendorMatches.sort((a, b) => b.score - a.score);
    if (vendorMatches.length > 0 && (!negTerm || !negTerm.includes(vendorMatches[0].vendor.toLowerCase()))) {
      const best = vendorMatches[0];
      filters.push({ field: 'vendor', op: 'contains', value: best.vendor });
      matchedEntities.push(best.vendor);
    }

    // Category match (only if not already matched as a vendor, or explicitly asked)
    if (vendorMatches.length === 0) {
      for (const cat of vocab.categories) {
        if (cat.aliases.some((a) => new RegExp(`\\b${a}\\b`, 'i').test(q))) {
          if (negTerm && cat.aliases.some((a) => negTerm.includes(a))) {
            filters.push({ field: 'category', op: 'neq', value: cat.id });
          } else {
            filters.push({ field: 'category', op: 'eq', value: cat.id });
            matchedEntities.push(cat.label);
          }
          break;
        }
      }
    } else if (negTerm) {
      for (const cat of vocab.categories) {
        if (cat.aliases.some((a) => negTerm.includes(a))) {
          filters.push({ field: 'category', op: 'neq', value: cat.id });
        }
      }
    }

    // Fallback: if user named a specific unknown vendor ("at Starbucks", "on Swiggy")
    if (filters.length === 0) {
      const prepMatch = frag.match(/\b(?:at|on|from)\s+([a-zA-Z0-9][a-zA-Z0-9\s]{1,24}?)(?:\s+(?:this|last|in|today|yesterday|during|for)\b|[?.!]|$)/i);
      const candidate = prepMatch ? prepMatch[1].trim() : '';
      const stopCandidates = new Set(['all', 'expenses', 'claims', 'this', 'last', 'today', 'yesterday', 'total', 'average', 'month', 'week', 'year', 'day', 'fy']);
      const candWords = candidate.toLowerCase().split(/\s+/);
      if (candidate.length >= 3 && !candWords.every((w) => stopCandidates.has(w))) {
        filters.push({ field: 'vendor', op: 'contains', value: candidate });
      }
    }
  }

  // Dining restaurant / cuisine / dishes / recommendations
  if (module === 'dining') {
    if (/\b(recommend|recommendation|recommendations|saved|try|where should i eat)\b/.test(q)) {
      filters.push({ field: 'isRecommendation', op: 'eq', value: true });
    }
    for (const r of vocab.restaurants) {
      if (q.includes(r.toLowerCase())) {
        filters.push({ field: 'restaurantName', op: 'contains', value: r });
        matchedEntities.push(r);
        break;
      }
    }
    for (const d of vocab.dishes) {
      if (d.length >= 3 && q.includes(d.toLowerCase())) {
        filters.push({ field: 'dishes', op: 'contains', value: d });
        matchedEntities.push(d);
        break;
      }
    }
    for (const c of vocab.cuisines) {
      if (c && q.includes(c.toLowerCase())) {
        filters.push({ field: 'cuisine', op: 'contains', value: c });
        matchedEntities.push(c);
        break;
      }
    }
  }

  // Trips name
  if (module === 'trips') {
    for (const t of vocab.trips) {
      if (q.includes(t.name.toLowerCase())) {
        filters.push({ field: 'name', op: 'contains', value: t.name });
        matchedEntities.push(t.name);
        break;
      }
    }
  }

  return { filters, matchedEntities, ambiguities };
}

function defaultFieldFor(module: RagModuleName, metric: QueryMetric, q: string): string {
  if (module === 'fuel') {
    if (/\b(mileage|economy|km\/l|kmpl)\b/.test(q)) return 'economy';
    if (/\b(liters?|litres?)\b/.test(q)) return 'liters';
    if (/\b(odometer|odo)\b/.test(q)) return 'odometer';
    return 'totalCost';
  }
  if (module === 'dining') return 'overallRating';
  if (module === 'gym') return /\b(volume|kg|weight)\b/.test(q) ? 'totalVolumeKg' : 'durationMinutes';
  if (module === 'watchlist') return 'rating';
  if (module === 'trips') return 'totalSpent';
  if (module === 'splits') return 'netBalance';
  if (module === 'contacts') return 'name';
  return metric === 'count' ? 'amount' : 'amount';
}

const OUT_OF_DOMAIN_RE = /\b(weather|forecast|temperature|stock price|bitcoin|crypto|president|prime minister|write a poem|tell me a joke|recipe for|capital of|translate)\b/i;

export function planQuery(rawQuery: string, prevPlan?: QueryPlan): PlanResult {
  const query = rawQuery.trim();
  const q = query.toLowerCase();

  if (!query) {
    return { confidence: 0, unanswerableReason: 'Please enter a question about your finances or life logs.' };
  }

  if (OUT_OF_DOMAIN_RE.test(q)) {
    return {
      confidence: 0,
      unanswerableReason:
        "I can only answer questions about your local Bux data — expenses, claims, splits, fuel logs, trips, dining, gym workouts, and watchlist.",
    };
  }

  const vocab = buildEntityVocabulary();
  const dateRange = parseDateRange(query);

  // Follow-up slot patching: e.g. "What about last month?", "Only pending", "By category", "Excluding travel"
  const isFollowUpPrefix = /^(what about|how about|and for|and in|only|just|by|excluding|except|now)\b/i.test(q);
  if (prevPlan && (isFollowUpPrefix || (dateRange && query.split(/\s+/).length <= 4))) {
    const patched: QueryPlan = {
      ...prevPlan,
      filters: [...prevPlan.filters],
    };
    if (dateRange) patched.dateRange = dateRange;
    const { filters: newFilters } = extractFiltersFromFragment(query, vocab, prevPlan.module);
    if (newFilters.length > 0) {
      // Replace filters on same field, keep others
      for (const nf of newFilters) {
        patched.filters = patched.filters.filter((f) => f.field !== nf.field);
        patched.filters.push(nf);
      }
    }
    const gb = detectGroupBy(q);
    if (gb) patched.groupBy = gb;
    const m = detectMetric(q);
    if (/\b(average|avg|how many|count|top|list)\b/.test(q)) {
      patched.metric = m.metric;
      patched.limit = m.limit;
      patched.orderBy = m.orderBy;
    }
    return { plan: patched, confidence: 0.9 };
  }

  // Fuzzy lookup mode: "that dinner in Goa", "find note about ..."
  if (/^(that|find note|search notes?|remember)\b/i.test(q)) {
    const mod = detectModule(q);
    return {
      isLookup: true,
      confidence: 0.85,
      plan: {
        module: mod,
        metric: 'list',
        field: defaultFieldFor(mod, 'list', q),
        filters: [],
        dateRange,
        lookupQuery: query,
      },
    };
  }

  const module = detectModule(q, vocab);
  const { metric, orderBy, limit } = detectMetric(q);
  const field = defaultFieldFor(module, metric, q);
  const groupBy = detectGroupBy(q) || (metric === 'trend' ? 'month' : undefined);

  // Comparison ("X vs Y")
  const vsMatch = query.match(/(.+?)\s+(?:vs\.?|versus|compared to)\s+(.+)/i);
  if (vsMatch) {
    const leftFrag = vsMatch[1];
    const rightFrag = vsMatch[2];
    const leftDate = parseDateRange(leftFrag);
    const rightDate = parseDateRange(rightFrag);
    const leftExt = extractFiltersFromFragment(leftFrag, vocab, module);
    const rightExt = extractFiltersFromFragment(rightFrag, vocab, module);

    const plan: QueryPlan = {
      module,
      metric: 'compare',
      field,
      filters: leftExt.filters,
      dateRange: leftDate || dateRange,
      compareTo: {
        label: rightFrag.trim(),
        filters: rightExt.filters.length > 0 ? rightExt.filters : leftExt.filters,
        dateRange: rightDate || dateRange,
      },
    };
    return { plan, confidence: 0.92 };
  }

  const { filters, ambiguities } = extractFiltersFromFragment(query, vocab, module);
  if (ambiguities.length > 1) {
    return {
      confidence: 0.4,
      clarification: {
        question: 'Did you mean one of these?',
        options: ambiguities,
      },
    };
  }

  const includeIncome = module === 'expenses' && /\b(income|salary|credit|credits|refund|refunds|earned)\b/.test(q);
  const grossSpend = module === 'expenses' && /\b(gross|including claims|before reimbursement)\b/.test(q);

  const plan: QueryPlan = {
    module,
    metric,
    field,
    filters,
    dateRange,
    groupBy,
    orderBy,
    limit,
    includeIncome,
    grossSpend,
  };

  return { plan, confidence: 0.92 };
}
