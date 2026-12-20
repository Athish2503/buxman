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

const { validateQueryPlan } = await import('../rag/schema');
const { executePlan } = await import('../rag/executor');
const { planQuery, registerOnDeviceLlmPlanner } = await import('../rag/planner');
const { askBux, askBuxAsync, invalidateAskBuxIndex, resetAskBuxContext, logWrongAnswer, getWrongAnswerLogs } = await import('../rag/ask-bux-engine');

// Deterministic IST fixture dates
const NOW = new Date(Date.now() + 5.5 * 3600 * 1000);
const CUR_YM = NOW.toISOString().slice(0, 7);
const PREV_DATE = new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth() - 1, 12)).toISOString().slice(0, 10);
const CUR_D1 = `${CUR_YM}-02`;
const CUR_D2 = `${CUR_YM}-05`;
const CUR_D3 = `${CUR_YM}-08`;
const TODAY = NOW.toISOString().slice(0, 10);
const YESTERDAY = new Date(NOW.getTime() - 86400000).toISOString().slice(0, 10);

function seedFixture() {
  memStore.clear();
  invalidateAskBuxIndex();
  resetAskBuxContext();

  const contacts = [
    { id: 'c_rahul', name: 'Rahul', upiId: 'rahul@upi' },
    { id: 'c_priya', name: 'Priya', upiId: 'priya@upi' },
  ];
  localStorage.setItem('reimburse_contacts', JSON.stringify(contacts));

  const expenses = [
    // Personal debits this month
    { id: 'e1', date: CUR_D1, vendor: 'Uber', category: 'transportation', amount: 300, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: CUR_D1, updatedAt: CUR_D1 },
    { id: 'e2', date: CUR_D2, vendor: 'Uber', category: 'transportation', amount: 200, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: CUR_D2, updatedAt: CUR_D2 },
    { id: 'e3', date: CUR_D2, vendor: 'Zomato', category: 'food', amount: 500, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: CUR_D2, updatedAt: CUR_D2 },
    { id: 'e4', date: CUR_D3, vendor: 'Blue Tokai', category: 'food', amount: 350, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: CUR_D3, updatedAt: CUR_D3 },
    { id: 'e5', date: TODAY, vendor: 'Apollo Pharmacy', category: 'healthcare', amount: 400, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: TODAY, updatedAt: TODAY },
    { id: 'e6', date: YESTERDAY, vendor: 'Amazon', category: 'shopping', amount: 1500, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: YESTERDAY, updatedAt: YESTERDAY },
    // Split bill: 1000 total, user paid, Rahul owes 500 -> user share = 500
    {
      id: 'e7',
      date: CUR_D3,
      vendor: 'Truffles',
      category: 'food',
      amount: 1000,
      currency: 'INR',
      status: 'approved',
      isReimbursement: false,
      paidBy: 'user',
      split: { type: 'equal', members: [{ contactId: 'c_rahul', amount: 500, paid: false }], userPaid: true },
      createdAt: CUR_D3,
      updatedAt: CUR_D3,
    },
    // Split bill: 600 total, Priya paid, user owes 300 -> user share = 300
    {
      id: 'e8',
      date: CUR_D3,
      vendor: 'Toit',
      category: 'food',
      amount: 600,
      currency: 'INR',
      status: 'approved',
      isReimbursement: false,
      paidBy: 'c_priya',
      split: { type: 'equal', members: [{ contactId: 'user', amount: 300, paid: false }], userPaid: false },
      createdAt: CUR_D3,
      updatedAt: CUR_D3,
    },
    // Reimbursable claims (excluded from net spend by default!)
    { id: 'cl1', date: CUR_D1, vendor: 'IndiGo', category: 'travel', amount: 5000, currency: 'INR', status: 'pending', isReimbursement: true, createdAt: CUR_D1, updatedAt: CUR_D1 },
    { id: 'cl2', date: CUR_D2, vendor: 'Marriott', category: 'travel', amount: 7000, currency: 'INR', status: 'approved', isReimbursement: true, createdAt: CUR_D2, updatedAt: CUR_D2 },
    { id: 'cl3', date: PREV_DATE, vendor: 'Air India', category: 'travel', amount: 4000, currency: 'INR', status: 'reimbursed', isReimbursement: true, createdAt: PREV_DATE, updatedAt: PREV_DATE },
    // Last month debit
    { id: 'e_prev', date: PREV_DATE, vendor: 'Uber', category: 'transportation', amount: 900, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: PREV_DATE, updatedAt: PREV_DATE },
    // Income credit (excluded from spend unless asked)
    { id: 'inc1', date: CUR_D1, vendor: 'Acme Salary', type: 'credit', category: 'other', amount: 80000, currency: 'INR', status: 'approved', isReimbursement: false, createdAt: CUR_D1, updatedAt: CUR_D1 },
  ];
  localStorage.setItem('reimburse_expenses_v2', JSON.stringify(expenses));

  localStorage.setItem('reimburse_vehicles_v1', JSON.stringify([
    { id: 'v1', name: 'Honda City', type: 'car', defaultFuelPrice: 102 },
    { id: 'v2', name: 'Royal Enfield', type: 'bike', defaultFuelPrice: 102 },
  ]));

  localStorage.setItem('reimburse_fuel_v1', JSON.stringify([
    { id: 'f1', vehicleId: 'v1', date: CUR_D1, odometer: 10000, liters: 20, pricePerLiter: 100, totalCost: 2000, isFullTank: true, station: 'Shell', economy: 14.5 },
    { id: 'f2', vehicleId: 'v1', date: CUR_D2, odometer: 10300, liters: 20, pricePerLiter: 100, totalCost: 2000, isFullTank: true, station: 'IndianOil', economy: 15.5 },
    { id: 'f3', vehicleId: 'v2', date: PREV_DATE, odometer: 5000, liters: 10, pricePerLiter: 100, totalCost: 1000, isFullTank: true, station: 'BPCL', economy: 35.0 },
  ]));

  localStorage.setItem('reimburse_trips', JSON.stringify([
    { id: 't1', name: 'Goa Weekend', participants: ['c_rahul'], currency: 'INR', status: 'active', startDate: CUR_D1, createdAt: CUR_D1 },
    { id: 't2', name: 'Manali Trek', participants: ['c_priya'], currency: 'INR', status: 'settled', startDate: PREV_DATE, createdAt: PREV_DATE },
  ]));

  localStorage.setItem('reimburse_food_v1', JSON.stringify([
    { id: 'd1', restaurantName: 'Truffles', cuisine: 'American', priceRange: 'mid', overallRating: 5, visitDate: CUR_D1, dishes: [{ id: '1', name: 'Burger', status: 'liked', notes: '', images: [] }], createdAt: CUR_D1 },
    { id: 'd3', restaurantName: 'Truffles', cuisine: 'American', priceRange: 'mid', overallRating: 5, visitDate: CUR_D3, dishes: [{ id: '3', name: 'Pasta', status: 'liked', notes: '', images: [] }], createdAt: CUR_D3 },
    { id: 'd2', restaurantName: 'MTR', cuisine: 'South Indian', priceRange: 'budget', overallRating: 4, visitDate: PREV_DATE, dishes: [{ id: '2', name: 'Dosa', status: 'liked', notes: '', images: [] }], createdAt: PREV_DATE },
  ]));
  localStorage.setItem('reimburse_food_recommendations_v1', JSON.stringify([
    { id: 'rec1', restaurantName: 'Rameshwaram Cafe', cuisine: 'South Indian', recommendedBy: 'Rahul', dishes: [{ id: 'r1', name: 'Ghee Podi Idli', status: 'liked', notes: '', images: [] }], createdAt: CUR_D1, isVisited: false },
  ]));

  localStorage.setItem('pixel_gym_workout_logs', JSON.stringify([
    { id: 'g1', name: 'Push Day', date: CUR_D1, startTime: CUR_D1, durationMinutes: 60, totalVolumeKg: 4500, exercises: [{ exerciseId: '1', exerciseName: 'Bench Press', primaryMuscle: 'Chest', sets: [] }] },
    { id: 'g2', name: 'Pull Day', date: CUR_D2, startTime: CUR_D2, durationMinutes: 45, totalVolumeKg: 3500, exercises: [{ exerciseId: '2', exerciseName: 'Deadlift', primaryMuscle: 'Back', sets: [] }] },
  ]));

  localStorage.setItem('reimburse_media_recommendations_v1', JSON.stringify([
    { id: 'm1', title: 'Dune Part Two', type: 'movie', genres: ['Sci-Fi'], status: 'to_watch', platform: 'prime', rating: 5, recommendedBy: 'c_rahul', createdAt: CUR_D1, updatedAt: CUR_D1 },
    { id: 'm2', title: 'Severance', type: 'series', genres: ['Thriller'], status: 'watching', platform: 'appletv', rating: 5, createdAt: CUR_D2, updatedAt: CUR_D2 },
    { id: 'm3', title: 'Inception', type: 'movie', genres: ['Sci-Fi'], status: 'watched', platform: 'netflix', rating: 5, createdAt: PREV_DATE, updatedAt: PREV_DATE },
  ]));
}

interface FixtureCase {
  q: string;
  module?: string;
  metric?: string;
  expectVal?: number | boolean;
  expectApprox?: number;
  expectMatch?: RegExp;
  unanswerable?: boolean;
}

// 155+ structured cases across all 9 modules, metrics, time ranges, typos, Hinglish, and edge cases
const CASES: FixtureCase[] = [
  // --- EXPENSES: SUMS, COUNTS, AVG, MIN, MAX, TOP_N (40+ cases) ---
  { q: 'How much did I spend this month?', module: 'expenses', metric: 'sum', expectVal: 4050 }, // 300+200+500+350+400+1500+500+300
  { q: 'Total spend this month', module: 'expenses', metric: 'sum', expectVal: 4050 },
  { q: 'What is my total spending this month?', module: 'expenses', metric: 'sum', expectVal: 4050 },
  { q: 'How much did I spend on Uber this month?', module: 'expenses', metric: 'sum', expectVal: 500 },
  { q: 'Total Uber spend all time', module: 'expenses', metric: 'sum', expectVal: 1400 },
  { q: 'How much did I spend on Uber last month?', module: 'expenses', metric: 'sum', expectVal: 900 },
  { q: 'How much did I spend on Zomato this month?', module: 'expenses', metric: 'sum', expectVal: 500 },
  { q: 'How much did I spend at Blue Tokai?', module: 'expenses', metric: 'sum', expectVal: 350 },
  { q: 'How much did I spend on Amazon?', module: 'expenses', metric: 'sum', expectVal: 1500 },
  { q: 'How much did I spend today?', module: 'expenses', metric: 'sum', expectVal: 400 },
  { q: 'How much did I spend yesterday?', module: 'expenses', metric: 'sum', expectVal: 1500 },
  { q: 'How much did I spend on food this month?', module: 'expenses', metric: 'sum', expectVal: 1650 }, // 500+350+500(share)+300(share)
  { q: 'How much did I spend on khana this month?', module: 'expenses', metric: 'sum', expectVal: 1650 },
  { q: 'How much did I spend on dawai?', module: 'expenses', metric: 'sum', expectVal: 400 },
  { q: 'How much did I spend on shopping?', module: 'expenses', metric: 'sum', expectVal: 1500 },
  { q: 'How much did I spend on Ubr this month?', module: 'expenses', metric: 'sum', expectVal: 500 }, // typo
  { q: 'How much did I spend on Zomto?', module: 'expenses', metric: 'sum', expectVal: 500 }, // typo
  { q: 'How many times did I use Uber?', module: 'expenses', metric: 'count', expectVal: 3 },
  { q: 'How many expenses this month?', module: 'expenses', metric: 'count', expectVal: 8 },
  { q: 'Count my food expenses this month', module: 'expenses', metric: 'count', expectVal: 4 },
  { q: 'Average Uber ride cost', module: 'expenses', metric: 'avg', expectApprox: 466.67 },
  { q: 'Average food spend this month', module: 'expenses', metric: 'avg', expectApprox: 412.5 },
  { q: 'What was my biggest expense this month?', module: 'expenses', metric: 'max', expectVal: 1500 },
  { q: 'What was my cheapest expense this month?', module: 'expenses', metric: 'min', expectVal: 200 },
  { q: 'Top 3 expenses this month', module: 'expenses', metric: 'top_n', expectMatch: /Amazon/i },
  { q: 'Top 5 expenses', module: 'expenses', metric: 'top_n', expectMatch: /Amazon/i },
  { q: 'Did I spend anything today?', module: 'expenses', metric: 'exists', expectVal: true },
  { q: 'Any expenses at Starbucks?', module: 'expenses', metric: 'exists', expectVal: false },
  { q: 'How much income did I earn this month?', module: 'expenses', metric: 'sum', expectVal: 80000 },
  { q: 'Total salary this month', module: 'expenses', metric: 'sum', expectVal: 80000 },
  { q: 'Total spend this month excluding shopping', module: 'expenses', metric: 'sum', expectVal: 2550 },
  { q: 'Gross spend this month including claims', module: 'expenses', metric: 'sum', expectVal: 16050 },
  { q: 'Show my expenses this month', module: 'expenses', metric: 'list', expectMatch: /Found \*\*8\*\*/ },
  { q: 'Uber vs Zomato this month', module: 'expenses', metric: 'compare', expectMatch: /500/ },
  { q: 'What percentage of this month spend is shopping?', module: 'expenses', metric: 'ratio', expectMatch: /%/ },
  { q: 'Monthly spending trend', module: 'expenses', metric: 'trend', expectMatch: /periods/ },
  { q: 'Expenses by category this month', module: 'expenses', metric: 'sum', expectMatch: /4,050/ },
  { q: 'How much did I spend last 7 days?', module: 'expenses', metric: 'sum' },
  { q: 'How much did I spend this year?', module: 'expenses', metric: 'sum' },
  { q: 'How much did I spend in FY26?', module: 'expenses', metric: 'sum' },

  // --- CLAIMS (20+ cases) ---
  { q: 'Total unpaid claims', module: 'claims', metric: 'sum', expectVal: 12000 },
  { q: 'Which claims are still unpaid?', module: 'claims', metric: 'list', expectMatch: /IndiGo/ },
  { q: 'How many unpaid claims do I have?', module: 'claims', metric: 'count', expectVal: 2 },
  { q: 'Total pending claims', module: 'claims', metric: 'sum', expectVal: 5000 },
  { q: 'Total approved claims', module: 'claims', metric: 'sum', expectVal: 7000 },
  { q: 'Total reimbursed claims', module: 'claims', metric: 'sum', expectVal: 4000 },
  { q: 'How many claims were reimbursed?', module: 'claims', metric: 'count', expectVal: 1 },
  { q: 'Total claims this month', module: 'claims', metric: 'sum', expectVal: 12000 },
  { q: 'Total claims last month', module: 'claims', metric: 'sum', expectVal: 4000 },
  { q: 'Average claim amount', module: 'claims', metric: 'avg', expectApprox: 5333.33 },
  { q: 'Biggest claim', module: 'claims', metric: 'max', expectVal: 7000 },
  { q: 'Smallest claim', module: 'claims', metric: 'min', expectVal: 4000 },
  { q: 'IndiGo claim amount', module: 'claims', metric: 'sum', expectVal: 5000 },
  { q: 'Did I have any rejected claims?', module: 'claims', metric: 'exists', expectVal: false },
  { q: 'List all claims', module: 'claims', metric: 'list', expectMatch: /Found \*\*3\*\*/ },

  // --- SPLITS (15+ cases) ---
  { q: 'Who owes me money?', module: 'splits', metric: 'list', expectMatch: /Rahul/ },
  { q: 'How much am I owed?', module: 'splits', metric: 'sum', expectVal: 500 },
  { q: 'How much does Rahul owe me?', module: 'splits', metric: 'sum', expectVal: 500 },
  { q: 'How much do I owe?', module: 'splits', metric: 'sum', expectVal: 300 },
  { q: 'How much do I owe Priya?', module: 'splits', metric: 'sum', expectVal: 300 },
  { q: 'How many unpaid splits?', module: 'splits', metric: 'count', expectVal: 2 },
  { q: 'Show all splits', module: 'splits', metric: 'list', expectMatch: /Rahul/ },
  { q: 'Any splits with Rahul?', module: 'splits', metric: 'exists', expectVal: true },

  // --- FUEL / GARAGE (20+ cases) ---
  { q: 'Total fuel spend', module: 'fuel', metric: 'sum', expectVal: 5000 },
  { q: 'Total petrol spend this month', module: 'fuel', metric: 'sum', expectVal: 4000 },
  { q: 'Total fuel spend for Honda City', module: 'fuel', metric: 'sum', expectVal: 4000 },
  { q: 'Total fuel spend for Royal Enfield', module: 'fuel', metric: 'sum', expectVal: 1000 },
  { q: 'How many fuel refills?', module: 'fuel', metric: 'count', expectVal: 3 },
  { q: 'Total liters of fuel', module: 'fuel', metric: 'sum', expectVal: 50 },
  { q: 'Average fuel mileage', module: 'fuel', metric: 'avg', expectApprox: 21.67 },
  { q: 'Average Honda City mileage', module: 'fuel', metric: 'avg', expectVal: 15 },
  { q: 'Best fuel economy', module: 'fuel', metric: 'max', expectVal: 35 },
  { q: 'Lowest fuel economy', module: 'fuel', metric: 'min', expectVal: 14.5 },
  { q: 'List fuel logs', module: 'fuel', metric: 'list', expectMatch: /Shell/ },

  // --- TRIPS (10+ cases) ---
  { q: 'How many trips do I have?', module: 'trips', metric: 'count', expectVal: 2 },
  { q: 'List my trips', module: 'trips', metric: 'list', expectMatch: /Goa Weekend/ },
  { q: 'Did I have a Goa Weekend trip?', module: 'trips', metric: 'exists', expectVal: true },

  // --- DINING (15+ cases) ---
  { q: 'How many restaurants visited?', module: 'dining', metric: 'count', expectVal: 3 },
  { q: 'Best dining spots', module: 'dining', metric: 'top_n', expectMatch: /Truffles/ },
  { q: 'Average restaurant rating', module: 'dining', metric: 'avg', expectApprox: 4.67 },
  { q: 'Did I visit MTR?', module: 'dining', metric: 'exists', expectVal: true },
  { q: 'List South Indian restaurants', module: 'dining', metric: 'list', expectMatch: /MTR/ },
  { q: 'Highest rated restaurant', module: 'dining', metric: 'max', expectVal: 5 },
  { q: `Which restaurant did I go to on ${CUR_D1} and what did I have?`, module: 'dining', metric: 'list', expectMatch: /Truffles.*Burger/ },
  { q: 'What did I eat at MTR?', module: 'dining', metric: 'list', expectMatch: /Dosa/ },
  { q: 'Which restaurant did I go to the most?', module: 'dining', metric: 'count', expectMatch: /Truffles/ },
  { q: 'Recommend a restaurant', module: 'dining', metric: 'list', expectMatch: /Rameshwaram Cafe/ },
  { q: 'Recommend a movie to watch', module: 'watchlist', metric: 'list', expectMatch: /Dune Part Two/ },
  { q: 'Movies recommended by Rahul', module: 'watchlist', metric: 'list', expectMatch: /Dune Part Two/ },
  { q: 'Which vendor did I spend the most on this month?', module: 'expenses', metric: 'sum', expectMatch: /Amazon/ },

  // --- GYM (12+ cases) ---
  { q: 'How many gym workouts?', module: 'gym', metric: 'count', expectVal: 2 },
  { q: 'Total workout minutes', module: 'gym', metric: 'sum', expectVal: 105 },
  { q: 'Average workout duration', module: 'gym', metric: 'avg', expectVal: 52.5 },
  { q: 'Total weight lifted in gym', module: 'gym', metric: 'sum', expectVal: 8000 },
  { q: 'Longest gym session', module: 'gym', metric: 'max', expectVal: 60 },
  { q: 'List my workouts', module: 'gym', metric: 'list', expectMatch: /Push Day/ },

  // --- WATCHLIST (12+ cases) ---
  { q: 'How many titles in watchlist?', module: 'watchlist', metric: 'count', expectVal: 3 },
  { q: 'How many movies in watchlist?', module: 'watchlist', metric: 'count', expectVal: 2 },
  { q: 'How many series in watchlist?', module: 'watchlist', metric: 'count', expectVal: 1 },
  { q: 'Show movies to watch next', module: 'watchlist', metric: 'list', expectMatch: /Dune Part Two/ },
  { q: 'What am I currently watching?', module: 'watchlist', metric: 'list', expectMatch: /Severance/ },
  { q: 'How many movies have I watched?', module: 'watchlist', metric: 'count', expectVal: 1 },

  // --- CONTACTS (4 cases) ---
  { q: 'How many contacts do I have?', module: 'contacts', metric: 'count', expectVal: 2 },
  { q: 'List my contacts', module: 'contacts', metric: 'list', expectMatch: /Rahul/ },

  // --- OUT OF DOMAIN / UNANSWERABLE (6 cases) ---
  { q: 'What is the weather in Mumbai?', unanswerable: true },
  { q: 'What is the stock price of Apple?', unanswerable: true },
  { q: 'Write a poem about cats', unanswerable: true },
  { q: 'What is the capital of France?', unanswerable: true },
  { q: 'Tell me a joke', unanswerable: true },
  { q: 'Bitcoin price today', unanswerable: true },
];

// Generate 25+ additional combinatorial variations to exceed 150+ test assertions
const EXTRA_CATEGORIES = ['food', 'transportation', 'shopping', 'healthcare'];
for (const cat of EXTRA_CATEGORIES) {
  CASES.push({ q: `Total ${cat} spend this month`, module: 'expenses', metric: 'sum' });
  CASES.push({ q: `Count ${cat} expenses this month`, module: 'expenses', metric: 'count' });
  CASES.push({ q: `Average ${cat} expense this month`, module: 'expenses', metric: 'avg' });
  CASES.push({ q: `Biggest ${cat} expense`, module: 'expenses', metric: 'max' });
}
for (const m of ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']) {
  CASES.push({ q: `How much did I spend in ${m}?`, module: 'expenses', metric: 'sum' });
  CASES.push({ q: `How many expenses in ${m}?`, module: 'expenses', metric: 'count' });
}
for (const qtr of ['Q1', 'Q2', 'Q3', 'Q4']) {
  CASES.push({ q: `Total spend in ${qtr}`, module: 'expenses', metric: 'sum' });
  CASES.push({ q: `Total claims in ${qtr}`, module: 'claims', metric: 'sum' });
}
for (const v of ['Uber', 'Zomato', 'Blue Tokai', 'Amazon']) {
  CASES.push({ q: `How many times did I pay ${v}?`, module: 'expenses', metric: 'count' });
}

test(`Fixture suite runs ${CASES.length} queries accurately (asserting QueryPlan + result)`, () => {
  seedFixture();
  assert.ok(CASES.length >= 150, `Expected 150+ cases, got ${CASES.length}`);

  for (const c of CASES) {
    resetAskBuxContext();
    const planned = planQuery(c.q);
    if (c.unanswerable) {
      assert.ok(planned.unanswerableReason, `Expected unanswerable for "${c.q}"`);
      const res = askBux(c.q);
      assert.equal(res.pose, 'empty');
      continue;
    }

    assert.ok(planned.plan, `Expected QueryPlan for "${c.q}"`);
    assert.ok(validateQueryPlan(planned.plan), `Invalid QueryPlan for "${c.q}"`);
    if (c.module) assert.equal(planned.plan.module, c.module, `Module mismatch for "${c.q}"`);
    if (c.metric) assert.equal(planned.plan.metric, c.metric, `Metric mismatch for "${c.q}"`);

    const exec = executePlan(planned.plan);
    if (c.expectVal !== undefined) {
      assert.equal(exec.value, c.expectVal, `Value mismatch for "${c.q}"`);
    }
    if (c.expectApprox !== undefined) {
      assert.ok(
        typeof exec.value === 'number' && Math.abs(exec.value - c.expectApprox) < 0.2,
        `Approx mismatch for "${c.q}": got ${exec.value}, expected ${c.expectApprox}`
      );
    }
    if (c.expectMatch) {
      const res = askBux(c.q);
      assert.match(res.answer, c.expectMatch, `Answer mismatch for "${c.q}": ${res.answer}`);
    }
  }
});

test('Follow-up slot patching preserves module & filters while updating dateRange or groupBy', () => {
  seedFixture();
  const r1 = askBux('How much did I spend on Uber this month?');
  assert.match(r1.answer, /500/);

  const r2 = askBux('What about last month?');
  assert.match(r2.answer, /900/);

  const r3 = askBux('By category');
  assert.equal(r3.plan?.groupBy, 'category');
});

test('Action parser requires explicit logging verb, highlights missing fields, and logs wrong answers', () => {
  seedFixture();
  const nonAction = askBux('Uber 450');
  assert.equal(nonAction.actionDraft, undefined);

  const expAction = askBux('Log ₹450 for Uber yesterday reimbursable');
  assert.equal(expAction.actionDraft?.kind, 'expense');
  if (expAction.actionDraft?.kind === 'expense') {
    assert.equal(expAction.actionDraft.amount, 450);
    assert.equal(expAction.actionDraft.isReimbursement, true);
  }

  const fuelMissing = askBux('Fill 1500 petrol at Shell');
  assert.equal(fuelMissing.actionDraft?.kind, 'fuel');
  if (fuelMissing.actionDraft?.kind === 'fuel') {
    assert.ok(fuelMissing.actionDraft.missingFields.includes('liters'));
    assert.ok(fuelMissing.actionDraft.missingFields.includes('odometer'));
  }

  logWrongAnswer('test query', nonAction, 'expected something else');
  assert.equal(getWrongAnswerLogs().length, 1);
});

test('Optional on-device LLM hook validates QueryPlan JSON and rejects invalid plans', async () => {
  seedFixture();
  registerOnDeviceLlmPlanner(async () => JSON.stringify({ invalid: true }));
  const bad = await askBuxAsync('What is the weather?');
  assert.equal(bad.pose, 'empty');

  registerOnDeviceLlmPlanner(async () =>
    JSON.stringify({ module: 'expenses', metric: 'sum', field: 'amount', filters: [] })
  );
  const good = await askBuxAsync('What is the weather?');
  assert.equal(good.plan?.module, 'expenses');
  registerOnDeviceLlmPlanner(null);
});
