import { format, isAfter, isSameMonth, subDays, subMonths } from 'date-fns';
import { BuxPose } from '@/components/brand/Bux';
import { Expense } from '@/types/expense';
import { settingsService } from '@/lib/settings';
import { storageService } from '@/lib/storage';
import { contactService } from '@/lib/contact-service';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { foodService } from '@/lib/food-service';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { nlpEngine } from '@/lib/nlp-engine';
import { inferFuelStation } from '@/lib/cross-module-nudges';
import { computeSafeToSpend } from '@/lib/cashflow-forecast';
import { calculateUserShare, formatCurrency, isDebitExpense } from '@/lib/utils';
import { buildSemanticChunks, RagChunk } from './semantic-chunker';
import { OfflineHybridIndex } from './hybrid-search';

export interface AskBuxExpenseDraft {
  kind: 'expense';
  amount: number;
  vendor: string;
  category: string;
  date: string;
  description?: string;
  isReimbursement: boolean;
  currency: string;
  paidBy?: string;
  split?: Expense['split'];
}

export interface AskBuxFuelDraft {
  kind: 'fuel';
  totalCost: number;
  liters?: number;
  odometer?: number;
  station: string;
  date: string;
  vehicleId: string;
  vehicleName: string;
  currency: string;
}

export type AskBuxActionDraft = AskBuxExpenseDraft | AskBuxFuelDraft;

export interface AskBuxCitation {
  id: string;
  title: string;
  subtitle: string;
  amount?: number;
  currency?: string;
  kind: RagChunk['kind'];
  expenseRef?: Expense;
}

export interface AskBuxResponse {
  answer: string;
  pose: BuxPose;
  citations: AskBuxCitation[];
  stats?: { label: string; value: string }[];
  actionDraft?: AskBuxActionDraft;
  retrievalMeta: string;
}

interface TimeScope {
  label: string;
  predicate: (dateStr?: string, monthKey?: string, quarterKey?: string) => boolean;
}

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const MONTH_SHORT = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function parseTimeScope(query: string): TimeScope | null {
  const q = query.toLowerCase();
  const now = new Date();

  if (q.includes('this month')) {
    const key = format(now, 'yyyy-MM');
    return {
      label: format(now, 'MMMM yyyy'),
      predicate: (d, mk) => mk === key || (!!d && isSameMonth(new Date(d), now)),
    };
  }
  if (q.includes('last month')) {
    const prev = subMonths(now, 1);
    const key = format(prev, 'yyyy-MM');
    return {
      label: format(prev, 'MMMM yyyy'),
      predicate: (d, mk) => mk === key || (!!d && isSameMonth(new Date(d), prev)),
    };
  }
  if (q.includes('last 7 days') || q.includes('this week')) {
    const cutoff = subDays(now, 7);
    return {
      label: 'Last 7 days',
      predicate: (d) => !!d && isAfter(new Date(d), cutoff),
    };
  }
  if (q.includes('this year')) {
    const yr = String(now.getFullYear());
    return {
      label: yr,
      predicate: (d, mk) => (mk ? mk.startsWith(yr) : !!d && d.startsWith(yr)),
    };
  }

  const qMatch = q.match(/\bq([1-4])\b/);
  if (qMatch) {
    const qNum = qMatch[1];
    const yrMatch = q.match(/\b(20\d{2})\b/);
    const yr = yrMatch ? yrMatch[1] : String(now.getFullYear());
    const targetQ = `${yr}-Q${qNum}`;
    return {
      label: `Q${qNum} ${yr}`,
      predicate: (_, __, qk) => qk === targetQ,
    };
  }

  for (let i = 0; i < 12; i++) {
    const full = MONTH_NAMES[i];
    const abbr = MONTH_SHORT[i];
    if (new RegExp(`\\b(${full}|${abbr})\\b`, 'i').test(q)) {
      const mStr = String(i + 1).padStart(2, '0');
      const yrMatch = q.match(/\b(20\d{2})\b/);
      const yr = yrMatch ? yrMatch[1] : String(now.getFullYear());
      const targetKey = `${yr}-${mStr}`;
      return {
        label: `${full.charAt(0).toUpperCase() + full.slice(1)} ${yr}`,
        predicate: (d, mk) => mk === targetKey || (!!d && d.startsWith(targetKey)),
      };
    }
  }

  return null;
}

function stripTimePhrases(query: string): string {
  return query
    .replace(/\b(in|for|during|from)?\s*(this month|last month|this week|last 7 days|this year|q[1-4]|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\s*(20\d{2})?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeCitations(list: AskBuxCitation[]): AskBuxCitation[] {
  const seen = new Set<string>();
  return list.filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
}

function toCitation(c: RagChunk): AskBuxCitation {
  return {
    id: c.id,
    title: c.title,
    subtitle: c.subtitle,
    amount: c.amount,
    currency: c.currency,
    kind: c.kind,
    expenseRef: c.expenseRef,
  };
}

let cachedChunks: RagChunk[] = [];
let cachedIndex = new OfflineHybridIndex();
let cachedFingerprint = '';
let lastSubjectQuery = '';

function getDataFingerprint(): string {
  const exps = storageService.getExpenses();
  const latest = exps[0]?.updatedAt || exps[0]?.date || '';
  return `${exps.length}:${latest}`;
}

export function invalidateAskBuxIndex() {
  cachedFingerprint = '';
}

export function resetAskBuxContext() {
  lastSubjectQuery = '';
}

function getIndex(currency: string) {
  const fp = getDataFingerprint();
  if (fp !== cachedFingerprint || cachedChunks.length === 0) {
    cachedChunks = buildSemanticChunks(currency);
    cachedIndex = new OfflineHybridIndex();
    cachedIndex.build(cachedChunks);
    cachedFingerprint = fp;
  }
  return { chunks: cachedChunks, index: cachedIndex };
}

export function askBux(rawQuery: string): AskBuxResponse {
  let query = rawQuery.trim();
  const settings = settingsService.get();
  const currency = settings.currency || 'INR';
  const { chunks, index } = getIndex(currency);
  const scope = parseTimeScope(query);

  // Support conversational follow-ups like "What about last month?" or "And Q3?"
  if (
    scope &&
    lastSubjectQuery &&
    /^(what about|how about|and|for)\b/i.test(query) &&
    stripTimePhrases(query).replace(/^(what about|how about|and|for|\?)+/gi, '').trim().length < 4
  ) {
    query = `${lastSubjectQuery} ${scope.label}`;
  } else if (stripTimePhrases(query).length >= 3) {
    lastSubjectQuery = stripTimePhrases(query);
  }

  const q = query.toLowerCase();

  // 0. Action Intent: Log Expense or Fuel Refill directly via natural language
  const isQuestion = /^(how|what|which|who|when|where|why|show|list|top|compare)\b/i.test(q) || q.endsWith('?');
  const hasActionVerb = /\b(log|add|fill|record|spent|paid|enter|create|refill)\b/i.test(q);
  if (!isQuestion && hasActionVerb) {
    const parsed = nlpEngine.parse(query);
    const today = new Date().toISOString().slice(0, 10);
    const date = parsed.date || today;
    const isFuel = /\b(fuel|petrol|diesel|cng|refill|pump|indianoil|bpcl|hpcl|shell|jio-bp|nayara)\b/i.test(q);

    if (isFuel && parsed.amount && parsed.amount > 0) {
      const litersMatch = query.match(/(\d+(?:\.\d+)?)\s*(?:l|ltr|liter|liters|litre|litres)\b/i);
      const odoMatch = query.match(/(?:odo|odometer)\s*[:=]?\s*(\d{3,7})\b|\b(\d{3,7})\s*km\b/i);
      const liters = litersMatch ? parseFloat(litersMatch[1]) : undefined;
      const odometer = odoMatch ? parseInt(odoMatch[1] || odoMatch[2], 10) : undefined;
      const vehicles = mileageService.getVehicles();
      const defaultVeh = vehicles[0];
      const station = inferFuelStation({
        id: '',
        date,
        vendor: query,
        category: 'transportation',
        amount: parsed.amount,
        currency,
        status: 'approved',
        isReimbursement: false,
        createdAt: '',
        updatedAt: '',
      });

      return {
        answer: `Ready to log a **${formatCurrency(parsed.amount, currency)}** fuel refill at **${station}** on ${date}${liters ? ` (${liters}L)` : ''}${odometer ? ` · Odo ${odometer.toLocaleString()} km` : ''}. Tap **Save** or **Edit details** below.`,
        pose: 'success',
        citations: [],
        actionDraft: {
          kind: 'fuel',
          totalCost: parsed.amount,
          liters,
          odometer,
          station,
          date,
          vehicleId: defaultVeh?.id || '',
          vehicleName: defaultVeh?.name || 'Vehicle',
          currency,
        },
        retrievalMeta: 'Action parser · Fuel draft ready',
      };
    }

    if (parsed.amount && parsed.amount > 0) {
      const isReimbursement = /\b(claim|reimburs|business|work)/i.test(q);
      const vendor = parsed.vendor || (isFuel ? 'Fuel' : 'Expense');
      const category = parsed.category || 'other';
      return {
        answer: `Ready to log **${formatCurrency(parsed.amount, currency)}** at **${vendor}** (${category}) on ${date}${isReimbursement ? ' as a reimbursable claim' : ''}. Tap **Save** or **Edit details** below.`,
        pose: 'success',
        citations: [],
        actionDraft: {
          kind: 'expense',
          amount: parsed.amount,
          vendor,
          category,
          date,
          description: parsed.description || query,
          isReimbursement,
          currency,
          paidBy: parsed.paidBy,
          split: parsed.split,
        },
        retrievalMeta: 'Action parser · Expense draft ready',
      };
    }
  }

  // 1. Safe-to-spend / Cash-flow query
  if (/\b(safe to spend|afford|daily budget|spend today|allowance)\b/i.test(q)) {
    const expenses = storageService.getExpenses();
    const forecast = computeSafeToSpend(expenses, settings.budgets || []);
    if (forecast.baselineSource === 'none') {
      return {
        answer: `You haven't logged monthly income or set a monthly budget yet. Add an income credit or budget limit to enable daily forecasting.`,
        pose: 'empty',
        citations: [],
        retrievalMeta: 'Cash-flow forecast · no baseline',
      };
    }
    return {
      answer:
        forecast.availablePool < 0
          ? `You're currently over your ${forecast.baselineSource} pool by **${formatCurrency(Math.abs(forecast.availablePool), currency)}** with ${forecast.daysLeft} days left this month.`
          : `You can safely spend **${formatCurrency(forecast.safePerDay, currency)}/day** for the remaining ${forecast.daysLeft} days this month (${formatCurrency(forecast.availablePool, currency)} pool left after ${formatCurrency(forecast.upcomingRecurring, currency)} in upcoming bills).`,
      pose: forecast.availablePool < 0 ? 'error' : 'celebrate',
      citations: [],
      stats: [
        { label: 'Safe / day', value: formatCurrency(forecast.safePerDay, currency) },
        { label: 'Pool left', value: formatCurrency(forecast.availablePool, currency) },
        { label: 'Upcoming bills', value: formatCurrency(forecast.upcomingRecurring, currency) },
      ],
      retrievalMeta: `Cash-flow engine · ${forecast.daysLeft}d remaining`,
    };
  }

  // 2. Splits / IOU query
  if (/\b(who owes|owe me|i owe|splits?|iou)\b/i.test(q)) {
    const expenses = storageService.getExpenses();
    const contacts = contactService.getContacts();
    const nameOf = (id: string) => contacts.find((c) => c.id === id)?.name || 'Friend';
    const balances = new Map<string, number>();

    for (const e of expenses) {
      if (!e.split) continue;
      if (e.paidBy === 'user') {
        for (const m of e.split.members) {
          if (!m.paid && m.contactId !== 'user') {
            balances.set(m.contactId, (balances.get(m.contactId) || 0) + m.amount);
          }
        }
      } else if (!e.split.userPaid) {
        balances.set(e.paidBy, (balances.get(e.paidBy) || 0) - calculateUserShare(e));
      }
    }

    const owedToYou = Array.from(balances.entries()).filter(([, v]) => v > 0);
    const youOwe = Array.from(balances.entries()).filter(([, v]) => v < 0);
    const totalOwedToYou = owedToYou.reduce((s, [, v]) => s + v, 0);
    const totalYouOwe = youOwe.reduce((s, [, v]) => s + Math.abs(v), 0);

    if (owedToYou.length === 0 && youOwe.length === 0) {
      return {
        answer: `All settled. Nobody owes you money and you don't owe anyone right now.`,
        pose: 'celebrate',
        citations: [],
        retrievalMeta: 'Splits ledger · all settled',
      };
    }

    const parts: string[] = [];
    if (owedToYou.length > 0) {
      parts.push(
        `You're owed **${formatCurrency(totalOwedToYou, currency)}** (${owedToYou.map(([id, v]) => `${nameOf(id)}: ${formatCurrency(v, currency)}`).join(', ')})`
      );
    }
    if (youOwe.length > 0) {
      parts.push(
        `You owe **${formatCurrency(totalYouOwe, currency)}** (${youOwe.map(([id, v]) => `${nameOf(id)}: ${formatCurrency(Math.abs(v), currency)}`).join(', ')})`
      );
    }

    return {
      answer: parts.join('. ') + '.',
      pose: totalOwedToYou >= totalYouOwe ? 'success' : 'idle',
      citations: [],
      stats: [
        { label: "You're owed", value: formatCurrency(totalOwedToYou, currency) },
        { label: 'You owe', value: formatCurrency(totalYouOwe, currency) },
      ],
      retrievalMeta: `Splits ledger · ${balances.size} active contacts`,
    };
  }

  // 3. Unpaid / Pending Claims query
  if (/\b(claim|claims|reimburse|reimbursement|unpaid)\b/i.test(q) && /\b(unpaid|pending|approved|open|left|which)\b/i.test(q)) {
    const claimChunks = chunks.filter((c) => {
      if (c.kind !== 'expense' || !c.isReimbursement) return false;
      if (c.status !== 'pending' && c.status !== 'approved') return false;
      if (scope && !scope.predicate(c.date, c.monthKey, c.quarterKey)) return false;
      return true;
    });

    const total = claimChunks.reduce((s, c) => s + (c.amount || 0), 0);
    if (claimChunks.length === 0) {
      return {
        answer: `No unpaid claims found${scope ? ` for ${scope.label}` : ''}.`,
        pose: 'celebrate',
        citations: [],
        retrievalMeta: `Claims filter${scope ? ` · ${scope.label}` : ''}`,
      };
    }

    return {
      answer: `Found **${claimChunks.length} unpaid ${claimChunks.length === 1 ? 'claim' : 'claims'}**${scope ? ` in ${scope.label}` : ''} totaling **${formatCurrency(total, currency)}**. Tap any item below to inspect or settle it.`,
      pose: 'idle',
      citations: dedupeCitations(claimChunks.slice(0, 6).map(toCitation)),
      stats: [
        { label: 'Unpaid claims', value: String(claimChunks.length) },
        { label: 'Total value', value: formatCurrency(total, currency) },
      ],
      retrievalMeta: `Semantic + status filter · ${claimChunks.length} matched`,
    };
  }

  // 4. Top-N / Largest / Biggest Expenses query
  if (/\b(biggest|largest|top|highest|most expensive)\b/i.test(q) && !/\b(dining|restaurant|spots?|watch)\b/i.test(q)) {
    const limitMatch = q.match(/\btop\s+(\d+)\b/);
    const limit = limitMatch ? Math.min(10, Math.max(1, Number(limitMatch[1]))) : 5;
    const expChunks = chunks
      .filter((c) => {
        if (c.kind !== 'expense') return false;
        if (c.expenseRef && !isDebitExpense(c.expenseRef)) return false;
        if (scope && !scope.predicate(c.date, c.monthKey, c.quarterKey)) return false;
        return true;
      })
      .sort((a, b) => (b.amount || 0) - (a.amount || 0));

    if (expChunks.length === 0) {
      return {
        answer: `No expenses found${scope ? ` for ${scope.label}` : ''}.`,
        pose: 'empty',
        citations: [],
        retrievalMeta: `Top-${limit} sort · 0 matches`,
      };
    }

    const topN = expChunks.slice(0, limit);
    const sumTop = topN.reduce((s, c) => s + (c.amount || 0), 0);
    return {
      answer: `Your top **${topN.length}** expenses${scope ? ` in ${scope.label}` : ''} total **${formatCurrency(sumTop, currency)}**, led by **${topN[0].title}** (${formatCurrency(topN[0].amount || 0, currency)}).`,
      pose: 'idle',
      citations: dedupeCitations(topN.map(toCitation)),
      stats: [
        { label: 'Largest', value: formatCurrency(topN[0].amount || 0, currency) },
        { label: `Top ${topN.length} sum`, value: formatCurrency(sumTop, currency) },
      ],
      retrievalMeta: `Full-ledger sort · ${expChunks.length} expenses scanned`,
    };
  }

  // 5. Life OS Dedicated Handlers (Dining / Garage / Gym / Watchlist)
  if (/\b(best|top|favorite)\s+(dining|restaurants?|food|spots?)\b/i.test(q)) {
    const dining = foodService.getExperiences().sort((a, b) => (b.overallRating || 0) - (a.overallRating || 0));
    if (dining.length === 0) {
      return { answer: 'No dining visits logged yet.', pose: 'empty', citations: [], retrievalMeta: 'Dining journal · 0 visits' };
    }
    const topDining = dining.slice(0, 5);
    const cites: AskBuxCitation[] = topDining.map((d) => ({
      id: `dining:${d.id}`,
      title: d.restaurantName,
      subtitle: `${d.cuisine || 'Dining'} · ${d.overallRating || 4}★ · ${d.dishes?.length || 0} dishes`,
      kind: 'dining',
    }));
    return {
      answer: `Your highest-rated spot is **${topDining[0].restaurantName}** (${topDining[0].overallRating || 4}★) across ${dining.length} logged visits.`,
      pose: 'celebrate',
      citations: cites,
      retrievalMeta: `Dining journal · ${dining.length} visits`,
    };
  }

  if (/\b(mileage|fuel economy|km\/l|garage stats?)\b/i.test(q)) {
    const logs = fuelService.getLogs();
    if (logs.length === 0) {
      return { answer: 'No fuel logs recorded in Garage yet.', pose: 'empty', citations: [], retrievalMeta: 'Garage · 0 logs' };
    }
    const withEcon = logs.filter((l) => typeof l.economy === 'number' && l.economy > 0);
    const avgEcon = withEcon.length > 0 ? withEcon.reduce((s, l) => s + (l.economy || 0), 0) / withEcon.length : 0;
    const totalSpent = logs.reduce((s, l) => s + (l.totalCost || l.liters * l.pricePerLiter), 0);
    return {
      answer: avgEcon > 0
        ? `Across **${logs.length} fuel logs**, your average economy is **${avgEcon.toFixed(1)} km/L** with **${formatCurrency(totalSpent, currency)}** total fuel spend.`
        : `Logged **${logs.length} fuel entries** totaling **${formatCurrency(totalSpent, currency)}**. Add a full-tank fill-up to compute km/L.`,
      pose: 'success',
      citations: [],
      stats: [
        { label: 'Avg economy', value: avgEcon > 0 ? `${avgEcon.toFixed(1)} km/L` : '—' },
        { label: 'Total fuel', value: formatCurrency(totalSpent, currency) },
      ],
      retrievalMeta: `Garage · ${logs.length} fuel logs`,
    };
  }

  if (/\b(gym|workout|workouts|training)\b/i.test(q)) {
    const logs = gymService.getWorkoutLogs();
    if (logs.length === 0) {
      return { answer: 'No workouts logged yet.', pose: 'empty', citations: [], retrievalMeta: 'Gym · 0 sessions' };
    }
    const latest = logs[0];
    return {
      answer: `You have **${logs.length} logged workouts**. Latest session: **${latest.name}** (${latest.durationMinutes} min).`,
      pose: 'celebrate',
      citations: [],
      stats: [
        { label: 'Sessions', value: String(logs.length) },
        { label: 'Last session', value: latest.name },
      ],
      retrievalMeta: `Gym · ${logs.length} sessions`,
    };
  }

  if (/\b(watch next|watchlist|movies?|shows?)\b/i.test(q)) {
    const media = mediaService.getMedia().filter((m) => m.status === 'watching' || m.status === 'to_watch');
    if (media.length === 0) {
      return { answer: 'Your watchlist queue is empty.', pose: 'empty', citations: [], retrievalMeta: 'Watchlist · 0 queued' };
    }
    return {
      answer: `Up next on your watchlist: **${media[0].title}** (${media[0].type}${media[0].platform ? ` on ${media[0].platform}` : ''}), with ${media.length} titles queued.`,
      pose: 'idle',
      citations: media.slice(0, 5).map((m) => ({
        id: `media:${m.id}`,
        title: m.title,
        subtitle: `${m.type} · ${m.status.replace('_', ' ')}`,
        kind: 'media',
      })),
      retrievalMeta: `Watchlist · ${media.length} queued`,
    };
  }

  // 6. Comparison query: "X vs Y" (full-set aggregation per side)
  const vsMatch = query.match(/(.+?)\s+(?:vs\.?|versus|compared to)\s+(.+)/i);
  if (vsMatch) {
    const cleanSide = (s: string) =>
      stripTimePhrases(s.replace(/how much did i spend on|spend on|spending on/gi, '')).trim();
    const leftTerm = cleanSide(vsMatch[1]);
    const rightTerm = cleanSide(vsMatch[2]);

    const sumSide = (term: string) => {
      const hits = index
        .search(term, Math.max(50, chunks.length))
        .map((r) => r.chunk)
        .filter((c) => {
          if (c.kind !== 'expense' && c.kind !== 'fuel') return false;
          if (c.expenseRef && !isDebitExpense(c.expenseRef)) return false;
          if (scope && !scope.predicate(c.date, c.monthKey, c.quarterKey)) return false;
          return true;
        });
      const total = hits.reduce((s, c) => s + (c.amount || 0), 0);
      return { hits, total };
    };

    const left = sumSide(leftTerm);
    const right = sumSide(rightTerm);
    const diff = Math.abs(left.total - right.total);
    const higher = left.total >= right.total ? leftTerm : rightTerm;

    return {
      answer: `${scope ? `In **${scope.label}**, ` : ''}**${leftTerm}** totaled **${formatCurrency(left.total, currency)}** (${left.hits.length} items) vs **${rightTerm}** at **${formatCurrency(right.total, currency)}** (${right.hits.length} items). ${left.total === right.total ? 'Both are tied.' : `**${higher}** is higher by ${formatCurrency(diff, currency)}.`}`,
      pose: 'success',
      citations: dedupeCitations([...left.hits.slice(0, 3), ...right.hits.slice(0, 3)].map(toCitation)),
      stats: [
        { label: leftTerm, value: formatCurrency(left.total, currency) },
        { label: rightTerm, value: formatCurrency(right.total, currency) },
      ],
      retrievalMeta: `Hybrid BM25+Vector comparison · ${left.hits.length + right.hits.length} matched`,
    };
  }

  // 7. General Hybrid-RAG Search with Full-Set Aggregation (no top-6 undercounting!)
  const searchQuery = stripTimePhrases(query) || query;
  const allResults = index.search(searchQuery, Math.max(50, chunks.length));
  const scopedResults = scope
    ? allResults.filter((r) => scope.predicate(r.chunk.date, r.chunk.monthKey, r.chunk.quarterKey))
    : allResults;

  const matchedResults = scopedResults.length > 0 ? scopedResults : allResults;

  if (matchedResults.length === 0) {
    return {
      answer: `No matching records found for "${query}" across your expenses, claims, dining, garage, gym, or watchlist.`,
      pose: 'empty',
      citations: [],
      retrievalMeta: `Hybrid RRF · 0 matches across ${chunks.length} chunks`,
    };
  }

  const allExpenseHits = matchedResults.filter(
    (r) => (r.chunk.kind === 'expense' || r.chunk.kind === 'fuel') && (!r.chunk.expenseRef || isDebitExpense(r.chunk.expenseRef))
  );
  const fullSum = allExpenseHits.reduce((s, r) => s + (r.chunk.amount || 0), 0);
  const avg = allExpenseHits.length > 0 ? fullSum / allExpenseHits.length : 0;
  const topCitations = matchedResults.slice(0, 6).map((r) => toCitation(r.chunk));
  const top = matchedResults[0].chunk;

  const summary =
    allExpenseHits.length > 0
      ? `Found **${allExpenseHits.length} matching ${allExpenseHits.length === 1 ? 'entry' : 'entries'}**${scope ? ` in ${scope.label}` : ''} totaling **${formatCurrency(fullSum, currency)}** (avg ${formatCurrency(avg, currency)}). Top match: **${top.title}**.`
      : `Top match: **${top.title}** — ${top.subtitle}.`;

  return {
    answer: summary,
    pose: 'success',
    citations: dedupeCitations(topCitations),
    stats:
      allExpenseHits.length > 0
        ? [
            { label: 'Matched', value: `${allExpenseHits.length} items` },
            { label: 'Total', value: formatCurrency(fullSum, currency) },
            { label: 'Average', value: formatCurrency(avg, currency) },
          ]
        : undefined,
    retrievalMeta: `Hybrid RRF · ${allExpenseHits.length || matchedResults.length} matched across ${chunks.length} chunks`,
  };
}
