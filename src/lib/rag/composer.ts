import { BuxPose } from '@/components/brand/Bux';
import { Expense } from '@/types/expense';
import { formatCurrency } from '@/lib/utils';
import { ExecutionResult } from './executor';
import { QueryPlan } from './schema';

export interface ScopeChip {
  id: string;
  label: string;
  removable: boolean;
  updatedPlan: QueryPlan;
}

export interface AskBuxCitation {
  id: string;
  title: string;
  subtitle: string;
  amount?: number;
  currency?: string;
  expenseRef?: Expense;
}

export interface ComposedAnswer {
  answer: string;
  pose: BuxPose;
  plan: QueryPlan;
  stats: { label: string; value: string }[];
  citations: AskBuxCitation[];
  scopeChips: ScopeChip[];
  howIGotThis: {
    module: string;
    dateRange: string;
    filters: string[];
    assumptions: string[];
    matchedCount: number;
  };
  followUps: string[];
  retrievalMeta: string;
}

function formatMetricValue(
  val: number | boolean | string | null,
  unit: ExecutionResult['unit'],
  currency: string
): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'string') return val;
  switch (unit) {
    case 'currency':
      return formatCurrency(val, currency);
    case 'count':
      return String(Math.round(val));
    case 'km/l':
      return `${val.toFixed(1)} km/L`;
    case 'minutes':
      return `${Math.round(val)} min`;
    case 'kg':
      return `${Math.round(val).toLocaleString()} kg`;
    case 'stars':
      return `${val.toFixed(1)}★`;
    case 'ratio':
      return `${val.toFixed(1)}%`;
    default:
      return String(Math.round(val * 100) / 100);
  }
}

export function composeAnswer(res: ExecutionResult): ComposedAnswer {
  const { plan, value, secondaryValue, unit, currency, rows, groups, totalMatched, assumptions } = res;
  const formattedVal = formatMetricValue(value, unit, currency);
  const scopeLabel = plan.dateRange?.label ? ` in ${plan.dateRange.label}` : '';
  const filterLabel =
    plan.filters.length > 0
      ? ` (${plan.filters.map((f) => `${f.value}`).join(', ')})`
      : '';

  let answer = '';
  let pose: BuxPose = totalMatched > 0 ? 'success' : 'empty';

  if (totalMatched === 0 && plan.metric !== 'sum' && plan.metric !== 'count' && plan.metric !== 'exists') {
    answer = `No ${plan.module} records matched${scopeLabel}${filterLabel}.`;
    pose = 'empty';
  } else if (plan.metric === 'exists') {
    answer = value
      ? `Yes — found **${totalMatched}** matching ${plan.module} ${totalMatched === 1 ? 'record' : 'records'}${scopeLabel}${filterLabel}.`
      : `No matching ${plan.module} records found${scopeLabel}${filterLabel}.`;
    pose = value ? 'success' : 'empty';
  } else if (plan.groupBy && groups && groups.length > 0 && plan.metric !== 'trend') {
    const topG = groups[0];
    const runnerUp = groups[1];
    if (plan.metric === 'count') {
      answer = `Most frequent: **${topG.label}** (**${topG.count}** ${topG.count === 1 ? 'visit' : 'visits'})${scopeLabel}${runnerUp ? `, followed by **${runnerUp.label}** (${runnerUp.count})` : ''}.`;
    } else {
      answer = `**${formattedVal}** total${scopeLabel} — top ${plan.groupBy}: **${topG.label}** at **${formatMetricValue(topG.value, unit, currency)}** (${topG.count} ${topG.count === 1 ? 'entry' : 'entries'})${runnerUp ? `, followed by **${runnerUp.label}** (${formatMetricValue(runnerUp.value, unit, currency)})` : ''}.`;
    }
  } else if (plan.metric === 'count') {
    answer = `You have **${formattedVal}** ${plan.module} ${Number(value) === 1 ? 'entry' : 'entries'}${scopeLabel}${filterLabel}.`;
    pose = Number(value) > 0 ? 'success' : 'empty';
  } else if (plan.metric === 'avg') {
    answer = `Average ${plan.field} across **${totalMatched}** ${plan.module} entries${scopeLabel}${filterLabel} is **${formattedVal}**.`;
  } else if (plan.metric === 'min' || plan.metric === 'max') {
    const top = rows[0];
    answer = top
      ? `${plan.metric === 'max' ? 'Highest' : 'Lowest'} ${plan.module} entry${scopeLabel}${filterLabel} is **${top.title}** at **${formattedVal}**.`
      : `No ${plan.module} entries found${scopeLabel}.`;
  } else if (plan.metric === 'top_n') {
    const top = rows[0];
    answer = top
      ? `Top **${rows.length}** ${plan.module} entries${scopeLabel}${filterLabel}, led by **${top.title}** (${formatMetricValue(top.metricValue, unit, currency)}).`
      : `No ${plan.module} entries found${scopeLabel}.`;
  } else if (plan.metric === 'compare' && plan.compareTo) {
    const secStr = formatMetricValue(secondaryValue ?? 0, unit, currency);
    const leftNum = typeof value === 'number' ? value : 0;
    const rightNum = secondaryValue ?? 0;
    const diff = formatMetricValue(Math.abs(leftNum - rightNum), unit, currency);
    answer = `**${formattedVal}** (${plan.filters.map((f) => f.value).join(', ') || plan.dateRange?.label || 'Primary'}) vs **${secStr}** (${plan.compareTo.label}) — difference of **${diff}**.`;
  } else if (plan.metric === 'ratio') {
    const denomStr = formatMetricValue(secondaryValue ?? 0, 'currency', currency);
    answer = `That accounts for **${formattedVal}** of your **${denomStr}** total ${plan.module}${scopeLabel}.`;
  } else if (plan.metric === 'trend' && groups && groups.length > 0) {
    const topG = groups[0];
    answer = `Across **${groups.length}** periods${scopeLabel}, **${formattedVal}** total (peak: **${topG.label}** at **${formatMetricValue(topG.value, unit, currency)}**).`;
  } else if (plan.metric === 'list') {
    if (plan.module === 'dining' && totalMatched > 0) {
      const first = rows[0];
      const dishSummary = String(first.raw.dishSummary || (Array.isArray(first.raw.dishes) ? first.raw.dishes.join(', ') : '') || '');
      answer =
        totalMatched === 1 && dishSummary
          ? `**${first.title}**${scopeLabel} — you had: ${dishSummary}.`
          : `Found **${totalMatched}** dining ${totalMatched === 1 ? 'spot' : 'spots'}${scopeLabel}: ${rows.slice(0, 2).map((r) => `**${r.title}**`).join(', ')}.`;
    } else {
      const preview = rows.slice(0, 2).map((r) => `**${r.title}**`).join(', ');
      answer =
        totalMatched > 0
          ? `Found **${totalMatched}** ${plan.module} ${totalMatched === 1 ? 'record' : 'records'}${scopeLabel}${filterLabel}${preview ? `: ${preview}` : ''}.`
          : `No ${plan.module} records found${scopeLabel}${filterLabel}.`;
    }
  } else {
    // sum
    if (totalMatched === 0) {
      answer = `**${formattedVal}** across 0 ${plan.module} entries${scopeLabel}${filterLabel}.`;
      pose = 'empty';
    } else {
      answer = `**${formattedVal}** across **${totalMatched}** ${plan.module} ${totalMatched === 1 ? 'entry' : 'entries'}${scopeLabel}${filterLabel}.`;
    }
  }

  // Stats tiles
  const stats: { label: string; value: string }[] = [];
  if (totalMatched > 0) {
    if (plan.metric === 'sum' || plan.metric === 'trend') {
      stats.push({ label: 'Total', value: formattedVal });
      stats.push({ label: 'Entries', value: String(totalMatched) });
      if (unit === 'currency' && typeof value === 'number' && totalMatched > 1) {
        stats.push({ label: 'Average', value: formatCurrency(value / totalMatched, currency) });
      }
    } else if (plan.metric === 'compare') {
      stats.push({ label: plan.filters.map((f) => f.value).join(', ') || 'First', value: formattedVal });
      stats.push({ label: plan.compareTo?.label || 'Second', value: formatMetricValue(secondaryValue ?? 0, unit, currency) });
    } else {
      stats.push({ label: plan.metric.toUpperCase(), value: formattedVal });
      stats.push({ label: 'Matched', value: String(totalMatched) });
    }
  }

  // Editable scope chips
  const scopeChips: ScopeChip[] = [];
  if (plan.dateRange) {
    scopeChips.push({
      id: 'date',
      label: plan.dateRange.label,
      removable: true,
      updatedPlan: { ...plan, dateRange: undefined },
    });
  }
  plan.filters.forEach((f, idx) => {
    scopeChips.push({
      id: `filter-${idx}`,
      label: `${f.op === 'neq' ? 'Not ' : ''}${Array.isArray(f.value) ? f.value.join(',') : f.value}`,
      removable: true,
      updatedPlan: { ...plan, filters: plan.filters.filter((_, i) => i !== idx) },
    });
  });
  if (plan.module === 'expenses' && !plan.grossSpend && !plan.includeIncome) {
    scopeChips.push({
      id: 'net-reimb',
      label: 'Net of reimbursements',
      removable: true,
      updatedPlan: { ...plan, grossSpend: true },
    });
  }

  // Contextual follow-ups
  const followUps: string[] = [];
  if (plan.dateRange?.label !== 'Last month' && plan.module !== 'watchlist') {
    followUps.push('What about last month?');
  }
  if (!plan.groupBy && (plan.module === 'expenses' || plan.module === 'claims')) {
    followUps.push('By category');
  }
  if (plan.metric !== 'top_n' && totalMatched > 1) {
    followUps.push('Top 5');
  }

  const citations: AskBuxCitation[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    amount: r.amount,
    currency: r.currency,
    expenseRef: r.expenseRef,
  }));

  return {
    answer,
    pose,
    plan,
    stats,
    citations,
    scopeChips,
    howIGotThis: {
      module: plan.module,
      dateRange: plan.dateRange?.label || 'All time',
      filters: plan.filters.map((f) => `${f.field} ${f.op} ${f.value}`),
      assumptions,
      matchedCount: totalMatched,
    },
    followUps: followUps.slice(0, 3),
    retrievalMeta: `${plan.module} · ${totalMatched} rows`,
  };
}
