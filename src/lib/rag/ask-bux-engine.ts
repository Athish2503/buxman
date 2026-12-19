import { BuxPose } from '@/components/brand/Bux';
import { Expense } from '@/types/expense';
import { settingsService } from '@/lib/settings';
import { storageService } from '@/lib/storage';
import { mileageService } from '@/lib/modules-storage';
import { nlpEngine } from '@/lib/nlp-engine';
import { inferFuelStation } from '@/lib/cross-module-nudges';
import { computeSafeToSpend } from '@/lib/cashflow-forecast';
import { formatCurrency } from '@/lib/utils';
import { buildSemanticChunks, RagChunk } from './semantic-chunker';
import { OfflineHybridIndex } from './hybrid-search';
import { QueryPlan } from './schema';
import { executePlan } from './executor';
import {
  ClarificationOption,
  planQuery,
  planWithOptionalLlm,
  registerOnDeviceLlmPlanner,
} from './planner';
import {
  AskBuxCitation,
  ComposedAnswer,
  composeAnswer,
  ScopeChip,
} from './composer';

export type { AskBuxCitation, ScopeChip, ClarificationOption };
export { registerOnDeviceLlmPlanner };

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
  missingFields: string[];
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
  missingFields: string[];
}

export type AskBuxActionDraft = AskBuxExpenseDraft | AskBuxFuelDraft;

export interface AskBuxResponse {
  answer: string;
  pose: BuxPose;
  citations: AskBuxCitation[];
  stats?: { label: string; value: string }[];
  plan?: QueryPlan;
  scopeChips?: ScopeChip[];
  howIGotThis?: ComposedAnswer['howIGotThis'];
  followUps?: string[];
  clarification?: {
    question: string;
    options: ClarificationOption[];
  };
  actionDraft?: AskBuxActionDraft;
  retrievalMeta: string;
}

const FEEDBACK_STORAGE_KEY = 'ask_bux_wrong_answers_v1';

export interface WrongAnswerLog {
  timestamp: string;
  query: string;
  answer: string;
  plan?: QueryPlan;
  note?: string;
}

export function logWrongAnswer(query: string, res: AskBuxResponse, note?: string): WrongAnswerLog {
  const entry: WrongAnswerLog = {
    timestamp: new Date().toISOString(),
    query,
    answer: res.answer,
    plan: res.plan,
    note,
  };
  try {
    const existing: WrongAnswerLog[] = JSON.parse(localStorage.getItem(FEEDBACK_STORAGE_KEY) || '[]');
    existing.unshift(entry);
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(existing.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
  return entry;
}

export function getWrongAnswerLogs(): WrongAnswerLog[] {
  try {
    return JSON.parse(localStorage.getItem(FEEDBACK_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

let cachedChunks: RagChunk[] = [];
let cachedIndex = new OfflineHybridIndex();
let cachedFingerprint = '';
let lastPlan: QueryPlan | undefined;

function getDataFingerprint(): string {
  const exps = storageService.getExpenses();
  const latest = exps[0]?.updatedAt || exps[0]?.date || '';
  return `${exps.length}:${latest}`;
}

export function invalidateAskBuxIndex() {
  cachedFingerprint = '';
}

export function resetAskBuxContext() {
  lastPlan = undefined;
}

function getLookupIndex(currency: string) {
  const fp = getDataFingerprint();
  if (fp !== cachedFingerprint || cachedChunks.length === 0) {
    cachedChunks = buildSemanticChunks(currency);
    cachedIndex = new OfflineHybridIndex();
    cachedIndex.build(cachedChunks);
    cachedFingerprint = fp;
  }
  return { chunks: cachedChunks, index: cachedIndex };
}

function parseActionDraft(query: string, currency: string): AskBuxResponse | null {
  const q = query.toLowerCase();
  const isQuestion = /^(how|what|which|who|when|where|why|show|list|top|compare|did|have|is|are)\b/i.test(q) || q.endsWith('?');
  const hasExplicitLoggingVerb = /\b(log|add|fill|record|spent|paid|enter|create|refill)\b/i.test(q);
  if (isQuestion || !hasExplicitLoggingVerb) return null;

  const parsed = nlpEngine.parse(query);
  const today = new Date().toISOString().slice(0, 10);
  const date = parsed.date || today;
  const isFuel = /\b(fuel|petrol|diesel|cng|refill|pump|indianoil|bpcl|hpcl|shell|jio-bp|nayara)\b/i.test(q);

  if (!parsed.amount || parsed.amount <= 0) return null;

  if (isFuel) {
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

    const missingFields: string[] = [];
    if (!defaultVeh?.id) missingFields.push('vehicle');
    if (!liters) missingFields.push('liters');
    if (!odometer) missingFields.push('odometer');

    return {
      answer: `Draft ready: **${formatCurrency(parsed.amount, currency)}** fuel at **${station}** (${date})${missingFields.length > 0 ? `. Missing: ${missingFields.join(', ')}.` : '.'}`,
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
        missingFields,
      },
      retrievalMeta: 'Action draft · fuel',
    };
  }

  const isReimbursement = /\b(claim|reimburs|business|work)/i.test(q);
  const vendor = parsed.vendor || 'Expense';
  const category = parsed.category || 'other';
  const missingFields: string[] = [];
  if (!parsed.vendor) missingFields.push('vendor');

  return {
    answer: `Draft ready: **${formatCurrency(parsed.amount, currency)}** at **${vendor}** (${category}, ${date})${isReimbursement ? ' · Claim' : ''}.`,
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
      missingFields,
    },
    retrievalMeta: 'Action draft · expense',
  };
}

export function executeEditedPlan(plan: QueryPlan): AskBuxResponse {
  lastPlan = plan;
  const res = executePlan(plan);
  const composed = composeAnswer(res);
  return {
    ...composed,
    retrievalMeta: `Plan · ${composed.retrievalMeta}`,
  };
}

export function askBux(rawQuery: string, overridePrevPlan?: QueryPlan): AskBuxResponse {
  const query = rawQuery.trim();
  const q = query.toLowerCase();
  const settings = settingsService.get();
  const currency = settings.currency || 'INR';

  // 1. Explicit Action Logging
  const actionRes = parseActionDraft(query, currency);
  if (actionRes) return actionRes;

  // 2. Safe-to-Spend Forecast
  if (/\b(safe to spend|afford|daily budget|spend today|allowance)\b/i.test(q)) {
    const forecast = computeSafeToSpend(storageService.getExpenses(), settings.budgets || []);
    if (forecast.baselineSource === 'none') {
      return {
        answer: 'Add monthly income or set a monthly budget to compute your daily Safe-to-Spend allowance.',
        pose: 'empty',
        citations: [],
        followUps: ['How much did I spend this month?', 'Unpaid claims'],
        retrievalMeta: 'Cash-flow forecast · no baseline',
      };
    }
    return {
      answer:
        forecast.availablePool < 0
          ? `Over your ${forecast.baselineSource} pool by **${formatCurrency(Math.abs(forecast.availablePool), currency)}** with ${forecast.daysLeft} days left this month.`
          : `You can safely spend **${formatCurrency(forecast.safePerDay, currency)}/day** for the remaining ${forecast.daysLeft} days (${formatCurrency(forecast.availablePool, currency)} pool left after ${formatCurrency(forecast.upcomingRecurring, currency)} upcoming bills).`,
      pose: forecast.availablePool < 0 ? 'error' : 'celebrate',
      citations: [],
      stats: [
        { label: 'Safe / day', value: formatCurrency(forecast.safePerDay, currency) },
        { label: 'Pool left', value: formatCurrency(forecast.availablePool, currency) },
        { label: 'Upcoming bills', value: formatCurrency(forecast.upcomingRecurring, currency) },
      ],
      followUps: ['How much did I spend this month?', 'Who owes me?'],
      retrievalMeta: `Cash-flow · ${forecast.daysLeft}d left`,
    };
  }

  // 3. Rule-based Query Planner
  const planned = planQuery(query, overridePrevPlan ?? lastPlan);

  if (planned.unanswerableReason) {
    return {
      answer: `${planned.unanswerableReason} Try asking about monthly spend, category totals, unpaid claims, friend splits, fuel mileage, dining, gym, or watchlist.`,
      pose: 'empty',
      citations: [],
      followUps: ['How much did I spend this month?', 'Unpaid claims', 'Who owes me?'],
      retrievalMeta: 'Out of domain',
    };
  }

  if (planned.clarification) {
    return {
      answer: planned.clarification.question,
      pose: 'idle',
      citations: [],
      clarification: planned.clarification,
      retrievalMeta: 'Needs clarification',
    };
  }

  // 4. Fuzzy Lookup ONLY (never for sums, counts, or averages)
  if (planned.isLookup && planned.plan) {
    const { index } = getLookupIndex(currency);
    const hits = index.search(planned.plan.lookupQuery || query, 6);
    if (hits.length === 0) {
      return {
        answer: `No notes or records matched "${query}".`,
        pose: 'empty',
        citations: [],
        retrievalMeta: 'Fuzzy lookup · 0 matches',
      };
    }
    return {
      answer: `Found **${hits.length}** matching ${hits.length === 1 ? 'record' : 'records'}: **${hits[0].chunk.title}** (${hits[0].chunk.subtitle}).`,
      pose: 'success',
      citations: hits.map((h) => ({
        id: h.chunk.id,
        title: h.chunk.title,
        subtitle: h.chunk.subtitle,
        amount: h.chunk.amount,
        currency: h.chunk.currency,
        expenseRef: h.chunk.expenseRef,
      })),
      retrievalMeta: `Fuzzy lookup · ${hits.length} matches`,
    };
  }

  // 5. Execute Deterministic QueryPlan
  if (planned.plan) {
    return executeEditedPlan(planned.plan);
  }

  return {
    answer: "I couldn't build a query plan for that. Try asking about spend, claims, splits, fuel, dining, gym, or watchlist.",
    pose: 'empty',
    citations: [],
    retrievalMeta: 'No plan',
  };
}

/** Async wrapper that tries optional on-device LLM planner if rule-based confidence is low */
export async function askBuxAsync(rawQuery: string, overridePrevPlan?: QueryPlan): Promise<AskBuxResponse> {
  const syncRes = askBux(rawQuery, overridePrevPlan);
  if (syncRes.plan || syncRes.actionDraft || syncRes.clarification) {
    return syncRes;
  }
  const llmPlan = await planWithOptionalLlm(rawQuery);
  if (llmPlan) {
    return executeEditedPlan(llmPlan);
  }
  return syncRes;
}
