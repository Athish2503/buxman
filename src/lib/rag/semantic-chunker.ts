import { format } from 'date-fns';
import { Expense } from '@/types/expense';
import { storageService } from '@/lib/storage';
import { reimbursementService } from '@/lib/reimbursement-service';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { foodService } from '@/lib/food-service';
import { tripService } from '@/lib/trip-service';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { contactService } from '@/lib/contact-service';
import { categoryService } from '@/lib/category-service';
import { cleanAndNormalizeVendor } from '@/lib/vendor-utils';
import { calculateUserShare, formatCurrency, isCreditExpense, isDebitExpense } from '@/lib/utils';

export type RagChunkKind =
  | 'expense'
  | 'claim_report'
  | 'rollup_month'
  | 'rollup_category'
  | 'fuel'
  | 'dining'
  | 'trip'
  | 'gym'
  | 'media';

export interface RagChunk {
  id: string;
  kind: RagChunkKind;
  title: string;
  subtitle: string;
  text: string;
  date?: string;
  monthKey?: string; // yyyy-MM
  quarterKey?: string; // yyyy-Q1..Q4
  amount?: number;
  currency?: string;
  category?: string;
  status?: string;
  isReimbursement?: boolean;
  sourceId: string;
  expenseRef?: Expense;
}

function getQuarterKey(d: Date): string {
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `${d.getFullYear()}-Q${q}`;
}

function safeDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Builds domain-aware semantic chunks across all local Money & Life OS data,
 * plus pre-computed monthly & category rollups for fast aggregate retrieval.
 */
export function buildSemanticChunks(currency = 'INR'): RagChunk[] {
  const chunks: RagChunk[] = [];
  const expenses = storageService.getExpenses();
  const contacts = contactService.getContacts();
  const contactName = (id?: string) =>
    id === 'user' ? 'You' : contacts.find((c) => c.id === id)?.name || 'Friend';

  // 1. Expense, Claim & Split chunks
  const monthRollups = new Map<string, { spend: number; income: number; claimsPending: number; count: number }>();
  const categoryRollups = new Map<string, { spend: number; count: number; label: string }>();

  for (const exp of expenses) {
    const d = safeDate(exp.date);
    const monthKey = d ? format(d, 'yyyy-MM') : undefined;
    const monthLabel = d ? format(d, 'MMMM yyyy') : '';
    const quarterKey = d ? getQuarterKey(d) : undefined;
    const catCfg = categoryService.getById(exp.category);
    const vendor = cleanAndNormalizeVendor(exp.vendor) || exp.vendor;
    const share = calculateUserShare(exp);

    // Accumulate rollups
    if (monthKey) {
      const m = monthRollups.get(monthKey) || { spend: 0, income: 0, claimsPending: 0, count: 0 };
      if (isCreditExpense(exp)) m.income += exp.amount;
      else if (isDebitExpense(exp)) m.spend += share;
      if (exp.isReimbursement && (exp.status === 'pending' || exp.status === 'approved')) {
        m.claimsPending += exp.amount;
      }
      m.count += 1;
      monthRollups.set(monthKey, m);
    }

    if (isDebitExpense(exp)) {
      const c = categoryRollups.get(exp.category) || { spend: 0, count: 0, label: catCfg.label };
      c.spend += share;
      c.count += 1;
      categoryRollups.set(exp.category, c);
    }

    const splitSummary = exp.split
      ? `Split with ${exp.split.members.map((m) => `${contactName(m.contactId)} (${m.paid ? 'paid' : 'unpaid'} ${formatCurrency(m.amount, exp.currency)})`).join(', ')}. Paid by ${contactName(exp.paidBy)}.`
      : '';

    const claimSummary = exp.isReimbursement
      ? `Reimbursement claim status: ${exp.status} (${exp.status === 'pending' || exp.status === 'approved' ? 'unpaid' : exp.status}).`
      : '';

    const semanticText = [
      `${exp.type === 'credit' ? 'Income / Credit' : 'Expense'} at ${vendor} (${exp.vendor})`,
      `Amount ${formatCurrency(exp.amount, exp.currency)} (your share ${formatCurrency(share, exp.currency)})`,
      `Category: ${catCfg.label} ${exp.category}`,
      d ? `Date: ${format(d, 'yyyy-MM-dd')} ${monthLabel} ${quarterKey}` : '',
      exp.description ? `Notes: ${exp.description}` : '',
      exp.tags?.length ? `Tags: ${exp.tags.join(' ')}` : '',
      claimSummary,
      splitSummary,
    ]
      .filter(Boolean)
      .join(' · ');

    chunks.push({
      id: `exp:${exp.id}`,
      kind: 'expense',
      title: vendor,
      subtitle: `${catCfg.label} · ${d ? format(d, 'MMM d, yyyy') : exp.date}${exp.isReimbursement ? ` · ${exp.status}` : ''}`,
      text: semanticText,
      date: exp.date,
      monthKey,
      quarterKey,
      amount: share,
      currency: exp.currency || currency,
      category: exp.category,
      status: exp.status,
      isReimbursement: exp.isReimbursement,
      sourceId: exp.id,
      expenseRef: exp,
    });
  }

  // 2. Monthly Rollup chunks
  for (const [mKey, data] of monthRollups.entries()) {
    const d = safeDate(`${mKey}-01`);
    const label = d ? format(d, 'MMMM yyyy') : mKey;
    const qKey = d ? getQuarterKey(d) : undefined;
    chunks.push({
      id: `rollup_month:${mKey}`,
      kind: 'rollup_month',
      title: `${label} Summary`,
      subtitle: `${data.count} transactions · Spend ${formatCurrency(data.spend, currency)}`,
      text: `Monthly summary for ${label} ${qKey || ''}: Total spent ${formatCurrency(data.spend, currency)}, income ${formatCurrency(data.income, currency)}, unpaid pending claims ${formatCurrency(data.claimsPending, currency)}, ${data.count} transactions.`,
      monthKey: mKey,
      quarterKey: qKey,
      amount: data.spend,
      currency,
      sourceId: mKey,
    });
  }

  // 3. Category Rollup chunks
  for (const [catId, data] of categoryRollups.entries()) {
    chunks.push({
      id: `rollup_cat:${catId}`,
      kind: 'rollup_category',
      title: `${data.label} Total`,
      subtitle: `${data.count} expenses · ${formatCurrency(data.spend, currency)}`,
      text: `Category summary for ${data.label} (${catId}): Total spent ${formatCurrency(data.spend, currency)} across ${data.count} expenses.`,
      amount: data.spend,
      currency,
      category: catId,
      sourceId: catId,
    });
  }

  // 4. Sent Reimbursement Reports
  try {
    for (const rep of reimbursementService.getReports()) {
      const d = safeDate(rep.createdAt);
      chunks.push({
        id: `report:${rep.id}`,
        kind: 'claim_report',
        title: `${rep.invoiceNo} · ${rep.title}`,
        subtitle: `${rep.count} claims · ${formatCurrency(rep.totalAmount, currency)} · ${rep.status}`,
        text: `Claim report ${rep.invoiceNo} titled ${rep.title} created ${d ? format(d, 'MMMM yyyy yyyy-MM-dd') : ''}, ${rep.count} items totaling ${formatCurrency(rep.totalAmount, currency)}, status ${rep.status}.`,
        date: rep.createdAt,
        monthKey: d ? format(d, 'yyyy-MM') : undefined,
        quarterKey: d ? getQuarterKey(d) : undefined,
        amount: rep.totalAmount,
        currency,
        status: rep.status,
        isReimbursement: true,
        sourceId: rep.id,
      });
    }
  } catch {
    // ignore if unavailable
  }

  // 5. Garage Fuel Logs
  try {
    const vehicles = mileageService.getVehicles();
    for (const log of fuelService.getLogs()) {
      const d = safeDate(log.date);
      const veh = vehicles.find((v) => v.id === log.vehicleId)?.name || 'Vehicle';
      const cost = log.totalCost || log.liters * log.pricePerLiter;
      chunks.push({
        id: `fuel:${log.id}`,
        kind: 'fuel',
        title: `Fuel · ${log.station || veh}`,
        subtitle: `${log.liters}L · ${formatCurrency(cost, currency)}${log.economy ? ` · ${log.economy.toFixed(1)} km/L` : ''}`,
        text: `Garage fuel log for ${veh} at ${log.station || 'petrol pump'} on ${d ? format(d, 'yyyy-MM-dd MMMM yyyy') : log.date} ${d ? getQuarterKey(d) : ''}: ${log.liters} liters, cost ${formatCurrency(cost, currency)}, odometer ${log.odometer} km${log.economy ? `, mileage ${log.economy.toFixed(1)} km/L` : ''}.`,
        date: log.date,
        monthKey: d ? format(d, 'yyyy-MM') : undefined,
        quarterKey: d ? getQuarterKey(d) : undefined,
        amount: cost,
        currency,
        sourceId: log.id,
      });
    }
  } catch {
    // ignore
  }

  // 6. Dining Experiences
  try {
    for (const exp of foodService.getExperiences()) {
      const d = safeDate(exp.visitDate || exp.createdAt);
      const dishList = (exp.dishes || []).map((dish) => `${dish.name} (${dish.status})`).join(', ');
      chunks.push({
        id: `dining:${exp.id}`,
        kind: 'dining',
        title: exp.restaurantName,
        subtitle: `${exp.cuisine || 'Dining'} · ${exp.overallRating || 4}★ · ${exp.dishes?.length || 0} dishes`,
        text: `Dining visit at ${exp.restaurantName} (${exp.cuisine || 'restaurant'}) on ${d ? format(d, 'yyyy-MM-dd MMMM yyyy') : ''}: rating ${exp.overallRating || 4} stars, dishes: ${dishList}. ${exp.overallNotes || ''}`,
        date: exp.visitDate || exp.createdAt,
        monthKey: d ? format(d, 'yyyy-MM') : undefined,
        quarterKey: d ? getQuarterKey(d) : undefined,
        sourceId: exp.id,
      });
    }
  } catch {
    // ignore
  }

  // 7. Trips
  try {
    for (const t of tripService.getTrips()) {
      const tripExps = tripService.getTripExpenses(t.id);
      const total = tripExps.reduce((s, e) => s + e.amount, 0);
      chunks.push({
        id: `trip:${t.id}`,
        kind: 'trip',
        title: t.name,
        subtitle: `${tripExps.length} expenses · ${formatCurrency(total, t.currency || currency)} · ${t.status}`,
        text: `Trip ${t.name} (${t.status}) with ${t.participants.length + 1} people, ${tripExps.length} expenses totaling ${formatCurrency(total, t.currency || currency)}.`,
        date: t.startDate || t.createdAt,
        amount: total,
        currency: t.currency || currency,
        sourceId: t.id,
      });
    }
  } catch {
    // ignore
  }

  // 8. Gym Workouts
  try {
    for (const w of gymService.getWorkoutLogs()) {
      const d = safeDate(w.date);
      chunks.push({
        id: `gym:${w.id}`,
        kind: 'gym',
        title: w.name || 'Workout',
        subtitle: `${d ? format(d, 'MMM d, yyyy') : w.date} · ${w.exercises?.length || 0} exercises`,
        text: `Gym workout ${w.name} on ${d ? format(d, 'yyyy-MM-dd MMMM yyyy') : w.date}: ${(w.exercises || []).map((ex) => ex.exerciseName).filter(Boolean).join(', ')}.`,
        date: w.date,
        monthKey: d ? format(d, 'yyyy-MM') : undefined,
        sourceId: w.id,
      });
    }
  } catch {
    // ignore
  }

  // 9. Watchlist / Media
  try {
    for (const m of mediaService.getMedia()) {
      chunks.push({
        id: `media:${m.id}`,
        kind: 'media',
        title: m.title,
        subtitle: `${m.type} · ${m.status.replace('_', ' ')}${m.rating ? ` · ${m.rating}★` : ''}`,
        text: `Watchlist ${m.type} ${m.title}, status ${m.status.replace('_', ' ')}, platform ${m.platform || ''}, genres ${(m.genres || []).join(' ')}, rating ${m.rating || 'unrated'}. ${m.notes || ''}`,
        date: m.updatedAt || m.createdAt,
        sourceId: m.id,
      });
    }
  } catch {
    // ignore
  }

  // Deduplicate by chunk id to prevent duplicate React keys if storage has duplicate IDs
  const seenIds = new Set<string>();
  return chunks.filter((c) => {
    if (seenIds.has(c.id)) return false;
    seenIds.add(c.id);
    return true;
  });
}
