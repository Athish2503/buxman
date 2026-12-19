import test from 'node:test';
import assert from 'node:assert/strict';

const memStore = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => {
    memStore.set(k, String(v));
  },
  removeItem: (k: string) => {
    memStore.delete(k);
  },
  clear: () => memStore.clear(),
};
if (typeof (globalThis as Record<string, unknown>).window === 'undefined') {
  (globalThis as Record<string, unknown>).window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    localStorage: (globalThis as Record<string, unknown>).localStorage,
  };
}
const origSetInterval = globalThis.setInterval;
globalThis.setInterval = ((fn: TimerHandler, ms?: number) => {
  const handle = origSetInterval(fn, ms) as unknown;
  if (handle && typeof (handle as { unref?: () => void }).unref === 'function') {
    (handle as { unref: () => void }).unref();
  }
  return handle as ReturnType<typeof setInterval>;
}) as typeof setInterval;

const { storageService } = await import('../storage');
const { buildSemanticChunks } = await import('../rag/semantic-chunker');
const { OfflineHybridIndex } = await import('../rag/hybrid-search');
const { askBux, invalidateAskBuxIndex, resetAskBuxContext } = await import('../rag/ask-bux-engine');

function resetData(expenses: any[] = []) {
  memStore.clear();
  localStorage.setItem('reimburse_expenses_v2', JSON.stringify(expenses));
  invalidateAskBuxIndex();
  resetAskBuxContext();
}

test('Ask Bux handles empty dataset gracefully', () => {
  resetData([]);
  const res = askBux('How much did I spend on coffee?');
  assert.equal(res.pose, 'empty');
  assert.equal(res.citations.length, 0);
});

test('Semantic chunker & Ask Bux deduplicate duplicate expense IDs and vs-query citations', () => {
  const nowIso = new Date().toISOString();
  const monthDate = nowIso.slice(0, 10);
  const dupExpense = {
    id: 'SIM_nbn02wr',
    date: monthDate,
    vendor: 'Uber Fuel Pass',
    category: 'transportation',
    amount: 450,
    currency: 'INR',
    description: 'Uber ride and fuel surcharge',
    status: 'approved',
    isReimbursement: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Intentionally store duplicate IDs + run a vs query that hits the same item on both sides
  resetData([dupExpense, { ...dupExpense }]);
  const chunks = buildSemanticChunks('INR');
  const ids = chunks.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'Chunk IDs must be strictly unique');

  const res = askBux('Uber vs fuel this month');
  const citIds = res.citations.map((c) => c.id);
  assert.equal(new Set(citIds).size, citIds.length, 'Citation IDs must be strictly unique');
});

test('Ask Bux filters unpaid claims accurately and ignores reimbursed ones', () => {
  const now = new Date();
  const octDate = `${now.getFullYear()}-10-15`;
  resetData([
    {
      id: 'c1',
      date: octDate,
      vendor: 'IndiGo Airlines',
      category: 'travel',
      amount: 5200,
      currency: 'INR',
      status: 'pending',
      isReimbursement: true,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: 'c2',
      date: octDate,
      vendor: 'Marriott Hotel',
      category: 'travel',
      amount: 8000,
      currency: 'INR',
      status: 'reimbursed',
      isReimbursement: true,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
  ]);

  const res = askBux('Which claims from October are still unpaid?');
  assert.equal(res.citations.length, 1);
  assert.equal(res.citations[0].title, 'IndiGo');
  assert.match(res.answer, /1 unpaid claim/i);
});

test('Ask Bux computes Safe to Spend with income baseline and no baseline', () => {
  resetData([]);
  const noBase = askBux('Safe to spend today?');
  assert.equal(noBase.pose, 'empty');

  const nowIso = new Date().toISOString();
  resetData([
    {
      id: 'inc1',
      date: nowIso.slice(0, 10),
      vendor: 'Salary',
      type: 'credit',
      category: 'other',
      amount: 60000,
      currency: 'INR',
      status: 'approved',
      isReimbursement: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'exp1',
      date: nowIso.slice(0, 10),
      vendor: 'Groceries',
      type: 'debit',
      category: 'food',
      amount: 3000,
      currency: 'INR',
      status: 'approved',
      isReimbursement: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]);

  const withBase = askBux('Safe to spend today?');
  assert.equal(withBase.pose, 'celebrate');
  assert.ok(withBase.stats && withBase.stats.length >= 2);
});

test('OfflineHybridIndex handles typo/fuzzy matching via char-trigram vectors & synonyms', () => {
  const index = new OfflineHybridIndex();
  index.build([
    {
      id: 'exp:1',
      kind: 'expense',
      title: 'Blue Tokai Coffee',
      subtitle: 'Food & Dining',
      text: 'Expense at Blue Tokai Coffee Restaurant Cafe Dining 350 INR',
      amount: 350,
      currency: 'INR',
      sourceId: '1',
    },
    {
      id: 'exp:2',
      kind: 'expense',
      title: 'Uber Auto',
      subtitle: 'Transportation',
      text: 'Expense at Uber Auto Transportation ride 180 INR',
      amount: 180,
      currency: 'INR',
      sourceId: '2',
    },
  ]);

  const typoHits = index.search('restaurnt coff');
  assert.ok(typoHits.length > 0);
  assert.equal(typoHits[0].chunk.id, 'exp:1');

  const synHits = index.search('commute');
  assert.ok(synHits.length > 0);
  assert.equal(synHits[0].chunk.id, 'exp:2');
});

test('Ask Bux aggregates full set (>6 items) and handles Top-N & follow-up context', () => {
  const now = new Date();
  const thisMonth = now.toISOString().slice(0, 10);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 10).toISOString().slice(0, 10);

  const items = Array.from({ length: 15 }, (_, i) => ({
    id: `u-${i}`,
    date: thisMonth,
    vendor: 'Uber',
    type: 'debit',
    category: 'transportation',
    amount: 100,
    currency: 'INR',
    status: 'approved',
    isReimbursement: false,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }));

  items.push({
    id: 'u-last',
    date: lastMonthDate,
    vendor: 'Uber',
    type: 'debit',
    category: 'transportation',
    amount: 999,
    currency: 'INR',
    status: 'approved',
    isReimbursement: false,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  });

  resetData(items);

  // Should sum all 15 this-month Uber rides (1,500), not just top 6 (600)
  const res = askBux('How much did I spend on Uber this month?');
  assert.match(res.answer, /15 matching/i);
  assert.match(res.answer, /1,500/);

  // Follow-up should reuse "Uber" with "last month"
  const followUp = askBux('What about last month?');
  assert.match(followUp.answer, /999/);

  // Top-N should return the 999 ride first
  const topRes = askBux('Top 3 biggest expenses');
  assert.equal(topRes.citations.length, 3);
  assert.equal(topRes.citations[0].amount, 999);
});

test('Ask Bux parses natural-language expense and fuel refill action drafts', () => {
  resetData([]);

  const expRes = askBux('Log ₹450 for Uber yesterday reimbursable');
  assert.ok(expRes.actionDraft);
  assert.equal(expRes.actionDraft?.kind, 'expense');
  if (expRes.actionDraft?.kind === 'expense') {
    assert.equal(expRes.actionDraft.amount, 450);
    assert.equal(expRes.actionDraft.isReimbursement, true);
  }

  const fuelRes = askBux('Fill 1500 petrol at Shell 14.5 liters odo 45200');
  assert.ok(fuelRes.actionDraft);
  assert.equal(fuelRes.actionDraft?.kind, 'fuel');
  if (fuelRes.actionDraft?.kind === 'fuel') {
    assert.equal(fuelRes.actionDraft.totalCost, 1500);
    assert.equal(fuelRes.actionDraft.station, 'Shell');
    assert.equal(fuelRes.actionDraft.liters, 14.5);
    assert.equal(fuelRes.actionDraft.odometer, 45200);
  }
});
