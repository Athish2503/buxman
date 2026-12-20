import { format } from 'date-fns';
import { Expense } from '@/types/expense';
import { storageService } from '@/lib/storage';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { tripService } from '@/lib/trip-service';
import { foodService } from '@/lib/food-service';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { contactService } from '@/lib/contact-service';
import { settingsService } from '@/lib/settings';
import { categoryService } from '@/lib/category-service';
import { cleanAndNormalizeVendor } from '@/lib/vendor-utils';
import { calculateUserShare, isCreditExpense, isDebitExpense } from '@/lib/utils';
import { DateRangeSpec, FilterClause, QueryPlan, RagModuleName } from './schema';

export interface ExecutedRow {
  id: string;
  title: string;
  subtitle: string;
  date?: string;
  amount?: number;
  currency?: string;
  metricValue: number | string;
  raw: Record<string, unknown>;
  expenseRef?: Expense;
}

export interface GroupBucket {
  key: string;
  label: string;
  value: number;
  count: number;
}

export interface ExecutionResult {
  plan: QueryPlan;
  value: number | boolean | string | null;
  secondaryValue?: number | null; // used for compare / ratio
  unit: 'currency' | 'count' | 'km/l' | 'minutes' | 'kg' | 'stars' | 'ratio' | 'boolean' | 'none';
  currency: string;
  rows: ExecutedRow[];
  groups?: GroupBucket[];
  totalMatched: number;
  scopeDescription: string;
  assumptions: string[];
}

function toIstDateStr(dateStr?: string | null): string | undefined {
  if (!dateStr) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return undefined;
  // Format in IST (+05:30)
  const istMs = d.getTime() + 5.5 * 3600 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function inDateRange(dateStr: string | undefined, range?: DateRangeSpec): boolean {
  if (!range) return true;
  const d = toIstDateStr(dateStr);
  if (!d) return false;
  return d >= range.start && d <= range.end;
}

function matchFilter(row: Record<string, unknown>, f: FilterClause): boolean {
  const actual = row[f.field];

  // Virtual 'unpaid' status for claims
  if (f.field === 'status' && f.value === 'unpaid') {
    const s = String(actual || '').toLowerCase();
    const isUnpaid = s === 'pending' || s === 'approved';
    return f.op === 'neq' ? !isUnpaid : isUnpaid;
  }

  if (Array.isArray(actual)) {
    const lowerArr = actual.map((x) => String(x).toLowerCase());
    const target = String(f.value).toLowerCase();
    if (f.op === 'eq' || f.op === 'contains') return lowerArr.some((x) => x.includes(target));
    if (f.op === 'neq') return !lowerArr.some((x) => x.includes(target));
  }

  if (f.op === 'eq') {
    return String(actual ?? '').toLowerCase() === String(f.value).toLowerCase();
  }
  if (f.op === 'neq') {
    return String(actual ?? '').toLowerCase() !== String(f.value).toLowerCase();
  }
  if (f.op === 'contains') {
    return String(actual ?? '').toLowerCase().includes(String(f.value).toLowerCase());
  }
  if (f.op === 'in' && Array.isArray(f.value)) {
    const s = String(actual ?? '').toLowerCase();
    return f.value.some((v) => String(v).toLowerCase() === s);
  }

  const numActual = Number(actual);
  const numVal = Number(f.value);
  if (!Number.isNaN(numActual) && !Number.isNaN(numVal)) {
    if (f.op === 'gt') return numActual > numVal;
    if (f.op === 'gte') return numActual >= numVal;
    if (f.op === 'lt') return numActual < numVal;
    if (f.op === 'lte') return numActual <= numVal;
  }
  return false;
}

function loadRowsForModule(
  module: RagModuleName,
  plan: QueryPlan,
  currency: string,
  assumptions: string[]
): ExecutedRow[] {
  const contacts = contactService.getContacts();
  const contactName = (id?: string) =>
    id === 'user' ? 'You' : contacts.find((c) => c.id === id)?.name || 'Friend';

  if (module === 'expenses') {
    const all = storageService.getExpenses();
    const hasExplicitTypeFilter = plan.filters.some((f) => f.field === 'type');
    const hasExplicitClaimFilter = plan.filters.some((f) => f.field === 'isReimbursement' || f.field === 'status');

    if (!plan.includeIncome && !hasExplicitTypeFilter) {
      assumptions.push('Income credits excluded');
    }
    if (!plan.grossSpend && !hasExplicitClaimFilter && !plan.includeIncome && !hasExplicitTypeFilter) {
      assumptions.push('Net of reimbursements');
    }
    assumptions.push('Your share on split bills');

    return all
      .filter((e) => {
        if (!plan.includeIncome && !hasExplicitTypeFilter && !isDebitExpense(e)) return false;
        if (!plan.grossSpend && !hasExplicitClaimFilter && !plan.includeIncome && !hasExplicitTypeFilter && e.isReimbursement) {
          return false;
        }
        return true;
      })
      .map((e) => {
        const share = isCreditExpense(e) ? e.amount : calculateUserShare(e);
        const normVendor = cleanAndNormalizeVendor(e.vendor) || e.vendor;
        const cat = categoryService.getById(e.category);
        const raw: Record<string, unknown> = {
          id: e.id,
          amount: share,
          grossAmount: e.amount,
          vendor: normVendor,
          rawVendor: e.vendor,
          category: e.category,
          categoryLabel: cat.label,
          type: e.type || 'debit',
          date: toIstDateStr(e.date),
          status: e.status,
          isReimbursement: e.isReimbursement,
          tags: e.tags || [],
          description: e.description || '',
          tripId: e.tripId || '',
        };
        return {
          id: `exp:${e.id}`,
          title: normVendor,
          subtitle: `${cat.label} · ${toIstDateStr(e.date) || e.date}`,
          date: toIstDateStr(e.date),
          amount: share,
          currency: e.currency || currency,
          metricValue: share,
          raw,
          expenseRef: e,
        };
      });
  }

  if (module === 'claims') {
    assumptions.push('Reimbursable expenses only');
    return storageService
      .getExpenses()
      .filter((e) => e.isReimbursement)
      .map((e) => {
        const normVendor = cleanAndNormalizeVendor(e.vendor) || e.vendor;
        const cat = categoryService.getById(e.category);
        return {
          id: `claim:${e.id}`,
          title: normVendor,
          subtitle: `${cat.label} · ${e.status} · ${toIstDateStr(e.date) || e.date}`,
          date: toIstDateStr(e.date),
          amount: e.amount,
          currency: e.currency || currency,
          metricValue: e.amount,
          raw: {
            id: e.id,
            amount: e.amount,
            vendor: normVendor,
            category: e.category,
            status: e.status,
            date: toIstDateStr(e.date),
            isReimbursement: true,
          },
          expenseRef: e,
        };
      });
  }

  if (module === 'splits') {
    assumptions.push('Unpaid split balances only');
    const balances = new Map<string, { net: number; latestDate?: string; count: number }>();
    for (const e of storageService.getExpenses()) {
      if (!e.split) continue;
      const d = toIstDateStr(e.date);
      if (!inDateRange(d, plan.dateRange)) continue;
      if (e.paidBy === 'user') {
        for (const m of e.split.members) {
          if (!m.paid && m.contactId !== 'user') {
            const cur = balances.get(m.contactId) || { net: 0, count: 0 };
            cur.net += m.amount;
            cur.count += 1;
            if (!cur.latestDate || (d && d > cur.latestDate)) cur.latestDate = d;
            balances.set(m.contactId, cur);
          }
        }
      } else if (!e.split.userPaid) {
        const cur = balances.get(e.paidBy) || { net: 0, count: 0 };
        cur.net -= calculateUserShare(e);
        cur.count += 1;
        if (!cur.latestDate || (d && d > cur.latestDate)) cur.latestDate = d;
        balances.set(e.paidBy, cur);
      }
    }

    return Array.from(balances.entries())
      .filter(([, b]) => Math.abs(b.net) > 0.01)
      .map(([cid, b]) => {
        const name = contactName(cid);
        const dir = b.net >= 0 ? 'owed_to_you' : 'you_owe';
        return {
          id: `split:${cid}`,
          title: name,
          subtitle: `${dir === 'owed_to_you' ? 'Owes you' : 'You owe'} · ${b.count} ${b.count === 1 ? 'bill' : 'bills'}`,
          date: b.latestDate,
          amount: Math.abs(b.net),
          currency,
          metricValue: Math.abs(b.net),
          raw: {
            contact: name,
            contactId: cid,
            netBalance: Math.abs(b.net),
            signedBalance: b.net,
            direction: dir,
            date: b.latestDate,
          },
        };
      });
  }

  if (module === 'fuel') {
    const vehicles = mileageService.getVehicles();
    return fuelService.getLogs().map((l) => {
      const veh = vehicles.find((v) => v.id === l.vehicleId)?.name || 'Vehicle';
      const cost = l.totalCost || l.liters * l.pricePerLiter;
      const d = toIstDateStr(l.date);
      return {
        id: `fuel:${l.id}`,
        title: `${l.station || 'Fuel'} · ${veh}`,
        subtitle: `${l.liters}L${l.economy ? ` · ${l.economy.toFixed(1)} km/L` : ''} · ${d || l.date}`,
        date: d,
        amount: cost,
        currency,
        metricValue: Number((l as unknown as Record<string, unknown>)[plan.field] ?? cost),
        raw: {
          id: l.id,
          totalCost: cost,
          liters: l.liters,
          economy: l.economy ?? 0,
          odometer: l.odometer,
          station: l.station || '',
          vehicle: veh,
          date: d,
        },
      };
    });
  }

  if (module === 'trips') {
    return tripService.getTrips().map((t) => {
      const exps = tripService.getTripExpenses(t.id);
      const total = exps.reduce((s, e) => s + e.amount, 0);
      const d = toIstDateStr(t.startDate || t.createdAt);
      return {
        id: `trip:${t.id}`,
        title: t.name,
        subtitle: `${exps.length} expenses · ${t.status}`,
        date: d,
        amount: total,
        currency: t.currency || currency,
        metricValue: total,
        raw: {
          id: t.id,
          name: t.name,
          status: t.status,
          totalSpent: total,
          expenseCount: exps.length,
          date: d,
        },
      };
    });
  }

  if (module === 'dining') {
    const wantsRecs = plan.filters.some((f) => f.field === 'isRecommendation' && f.value === true);
    const visits = foodService.getExperiences().map((dExp) => {
      const d = toIstDateStr(dExp.visitDate || dExp.createdAt);
      const dishSummary = (dExp.dishes || [])
        .map((x) => `${x.name}${x.status === 'liked' ? ' (liked)' : x.status === 'not-recommended' ? ' (skip)' : ''}`)
        .join(', ');
      return {
        id: `dining:${dExp.id}`,
        title: dExp.restaurantName,
        subtitle: dishSummary
          ? `${dExp.overallRating || 4}★ · Dishes: ${dishSummary}`
          : `${dExp.cuisine || 'Dining'} · ${dExp.overallRating || 4}★ · ${d || ''}`,
        date: d,
        metricValue: dExp.overallRating || 0,
        raw: {
          id: dExp.id,
          restaurantName: dExp.restaurantName,
          cuisine: dExp.cuisine || '',
          priceRange: dExp.priceRange || 'mid',
          overallRating: dExp.overallRating || 0,
          dishCount: dExp.dishes?.length || 0,
          notes: dExp.overallNotes || '',
          dishes: (dExp.dishes || []).map((x) => x.name),
          dishSummary,
          isRecommendation: false,
          date: d,
        },
      };
    });

    const recs = foodService.getRecommendations().map((rec) => {
      const d = toIstDateStr(rec.createdAt);
      const dishList = (rec.dishes || []).map((x) => x.name).join(', ');
      return {
        id: `dining_rec:${rec.id}`,
        title: rec.restaurantName,
        subtitle: `Saved spot${rec.recommendedBy ? ` · by ${rec.recommendedBy}` : ''}${dishList ? ` · Try: ${dishList}` : ''}`,
        date: d,
        metricValue: rec.isVisited ? 1 : 5,
        raw: {
          id: rec.id,
          restaurantName: rec.restaurantName,
          cuisine: rec.cuisine || '',
          priceRange: rec.priceRange || 'mid',
          overallRating: 0,
          dishes: (rec.dishes || []).map((x) => x.name),
          recommendedBy: rec.recommendedBy || '',
          isRecommendation: true,
          isVisited: Boolean(rec.isVisited),
          date: d,
        },
      };
    });

    return wantsRecs ? [...recs, ...visits] : visits;
  }

  if (module === 'gym') {
    return gymService.getWorkoutLogs().map((w) => {
      const d = toIstDateStr(w.date);
      return {
        id: `gym:${w.id}`,
        title: w.name || 'Workout',
        subtitle: `${w.durationMinutes} min · ${w.exercises?.length || 0} exercises · ${d || w.date}`,
        date: d,
        metricValue: Number((w as unknown as Record<string, unknown>)[plan.field] ?? w.durationMinutes),
        raw: {
          id: w.id,
          name: w.name || '',
          durationMinutes: w.durationMinutes || 0,
          totalVolumeKg: w.totalVolumeKg || 0,
          exercises: (w.exercises || []).map((ex) => ex.exerciseName),
          date: d,
        },
      };
    });
  }

  if (module === 'watchlist') {
    return mediaService.getMedia().map((m) => {
      const recName = m.recommendedBy ? contactName(m.recommendedBy) : '';
      return {
        id: `media:${m.id}`,
        title: m.title,
        subtitle: `${m.type} · ${m.status.replace('_', ' ')}${m.rating ? ` · ${m.rating}★` : ''}${recName && recName !== 'Friend' ? ` · by ${recName}` : ''}`,
        date: toIstDateStr(m.updatedAt || m.createdAt),
        metricValue: m.rating || 0,
        raw: {
          id: m.id,
          title: m.title,
          type: m.type,
          status: m.status,
          platform: m.platform || '',
          rating: m.rating || 0,
          genres: m.genres || [],
          recommendedBy: recName !== 'Friend' ? recName : (m.recommendedBy || ''),
          date: toIstDateStr(m.updatedAt || m.createdAt),
        },
      };
    });
  }

  return contacts.map((c) => ({
    id: `contact:${c.id}`,
    title: c.name,
    subtitle: c.upiId || c.phone || 'Contact',
    metricValue: c.name,
    raw: { id: c.id, name: c.name, upiId: c.upiId || '' },
  }));
}

function getUnit(plan: QueryPlan): ExecutionResult['unit'] {
  if (plan.metric === 'count') return 'count';
  if (plan.metric === 'exists') return 'boolean';
  if (plan.metric === 'ratio') return 'ratio';
  if (plan.field === 'economy') return 'km/l';
  if (plan.field === 'durationMinutes') return 'minutes';
  if (plan.field === 'totalVolumeKg') return 'kg';
  if (plan.field === 'overallRating' || plan.field === 'rating') return 'stars';
  if (['amount', 'totalCost', 'totalSpent', 'netBalance'].includes(plan.field)) return 'currency';
  return 'none';
}

function computeScalarMetric(rows: ExecutedRow[], plan: QueryPlan): number | boolean | null {
  if (plan.metric === 'count') return rows.length;
  if (plan.metric === 'exists') return rows.length > 0;
  if (rows.length === 0) return plan.metric === 'sum' ? 0 : null;

  const nums = rows
    .map((r) => Number(r.raw[plan.field] ?? r.metricValue))
    .filter((n) => !Number.isNaN(n));

  // For fuel economy, average only positive economy readings
  const validNums =
    plan.module === 'fuel' && plan.field === 'economy'
      ? nums.filter((n) => n > 0)
      : nums;

  if (validNums.length === 0) return plan.metric === 'sum' ? 0 : null;

  switch (plan.metric) {
    case 'sum':
    case 'compare':
    case 'trend':
      return validNums.reduce((s, n) => s + n, 0);
    case 'avg':
      return validNums.reduce((s, n) => s + n, 0) / validNums.length;
    case 'min':
      return Math.min(...validNums);
    case 'max':
      return Math.max(...validNums);
    default:
      return validNums.reduce((s, n) => s + n, 0);
  }
}

function computeGroups(rows: ExecutedRow[], plan: QueryPlan): GroupBucket[] | undefined {
  if (!plan.groupBy) return undefined;
  const buckets = new Map<string, GroupBucket>();

  for (const r of rows) {
    let key = 'Other';
    let label = 'Other';
    if (plan.groupBy === 'month') {
      key = r.date ? r.date.slice(0, 7) : 'Unknown';
      label = r.date ? format(new Date(`${key}-01`), 'MMM yyyy') : 'Unknown';
    } else if (plan.groupBy === 'category') {
      key = String(r.raw.category || 'other');
      label = String(r.raw.categoryLabel || key);
    } else {
      const val = r.raw[plan.groupBy];
      key = String(val || 'Other');
      label = key;
    }
    const valNum = Number(r.raw[plan.field] ?? r.metricValue) || 0;
    const cur = buckets.get(key) || { key, label, value: 0, count: 0 };
    cur.value += valNum;
    cur.count += 1;
    buckets.set(key, cur);
  }

  return Array.from(buckets.values()).sort((a, b) =>
    plan.metric === 'count' ? b.count - a.count : b.value - a.value
  );
}

export function executePlan(plan: QueryPlan): ExecutionResult {
  const settings = settingsService.get();
  const currency = settings.currency || 'INR';
  const assumptions: string[] = [];

  const allRows = loadRowsForModule(plan.module, plan, currency, assumptions);

  const filtered = allRows.filter((row) => {
    if (plan.module !== 'splits' && !inDateRange(row.date, plan.dateRange)) {
      return false;
    }
    for (const f of plan.filters) {
      if (!matchFilter(row.raw, f)) return false;
    }
    return true;
  });

  // Sort rows
  const order = plan.orderBy || (plan.metric === 'min' ? 'asc' : 'desc');
  const sorted = [...filtered].sort((a, b) => {
    if (plan.metric === 'top_n' || plan.metric === 'max' || plan.metric === 'min') {
      const va = Number(a.raw[plan.field] ?? a.metricValue) || 0;
      const vb = Number(b.raw[plan.field] ?? b.metricValue) || 0;
      return order === 'asc' ? va - vb : vb - va;
    }
    const da = a.date || '';
    const db = b.date || '';
    return db.localeCompare(da);
  });

  let value: number | boolean | string | null = computeScalarMetric(sorted, plan);
  let secondaryValue: number | null = null;

  if (plan.metric === 'compare' && plan.compareTo) {
    const compPlan: QueryPlan = {
      ...plan,
      metric: 'sum',
      filters: plan.compareTo.filters ?? plan.filters,
      dateRange: plan.compareTo.dateRange ?? plan.dateRange,
      compareTo: undefined,
    };
    const compRows = allRows.filter((row) => {
      if (!inDateRange(row.date, compPlan.dateRange)) return false;
      for (const f of compPlan.filters) {
        if (!matchFilter(row.raw, f)) return false;
      }
      return true;
    });
    const sec = computeScalarMetric(compRows, compPlan);
    secondaryValue = typeof sec === 'number' ? sec : 0;
  }

  if (plan.metric === 'ratio') {
    const totalRes = executePlan({ ...plan, metric: 'sum', filters: [], compareTo: undefined });
    const denom = typeof totalRes.value === 'number' ? totalRes.value : 0;
    const num = typeof value === 'number' ? value : 0;
    secondaryValue = denom;
    value = denom > 0 ? (num / denom) * 100 : 0;
  }

  const limit = plan.limit || (plan.metric === 'top_n' ? 5 : 6);
  const groups = computeGroups(sorted, plan);

  const scopeParts = [
    plan.module,
    plan.dateRange?.label || 'All time',
    ...plan.filters.map((f) => `${f.field} ${f.op} ${Array.isArray(f.value) ? f.value.join(',') : f.value}`),
  ];

  return {
    plan,
    value,
    secondaryValue,
    unit: getUnit(plan),
    currency,
    rows: sorted.slice(0, limit),
    groups,
    totalMatched: sorted.length,
    scopeDescription: scopeParts.join(' · '),
    assumptions,
  };
}
