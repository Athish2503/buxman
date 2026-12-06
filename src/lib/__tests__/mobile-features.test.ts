import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage + window polyfill before importing app modules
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

const {
  findDuplicateExpense,
  findMatchingSplitOrClaim,
  applySettlementMatch,
} = await import('../mobile-loop-intelligence.ts');
const { smsParser, customSmsRulesService } = await import('../sms-parser.ts');
const { storageService } = await import('../storage.ts');
const { accountBalanceService } = await import('../account-balance-service.ts');
import type { Expense } from '../../types/expense.ts';

test('findDuplicateExpense matches same amount within ±1 day and ignores distant dates', () => {
  const existing: Expense[] = [
    {
      id: 'e1',
      amount: 450,
      vendor: 'STARBUCKS',
      date: '2026-12-05',
      category: 'meals',
      description: 'Coffee',
      status: 'approved',
      isReimbursement: false,
      currency: 'INR',
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
    },
  ];

  const dup = findDuplicateExpense({ amount: 450, date: '2026-12-06' }, existing);
  assert.equal(dup?.id, 'e1');

  const notDupDate = findDuplicateExpense({ amount: 450, date: '2026-12-10' }, existing);
  assert.equal(notDupDate, null);

  const notDupAmount = findDuplicateExpense({ amount: 500, date: '2026-12-06' }, existing);
  assert.equal(notDupAmount, null);
});

test('findMatchingSplitOrClaim matches pending split member and approved reimbursement', () => {
  memStore.clear();
  localStorage.setItem(
    'reimburse_contacts',
    JSON.stringify([{ id: 'c1', name: 'Rahul', createdAt: '2026-12-01T00:00:00Z' }])
  );

  const expenses: Expense[] = [
    {
      id: 'split1',
      amount: 900,
      vendor: 'Dinner',
      date: '2026-12-05',
      category: 'meals',
      description: 'Team dinner',
      status: 'approved',
      isReimbursement: false,
      currency: 'INR',
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
      split: {
        splitType: 'equal',
        totalAmount: 900,
        userPaid: true,
        members: [
          { contactId: 'c1', amount: 450, paid: false },
        ],
      },
    },
    {
      id: 'claim1',
      amount: 1200,
      vendor: 'Uber Airport',
      date: '2026-12-04',
      category: 'travel',
      description: 'Cab ride',
      status: 'approved',
      isReimbursement: true,
      currency: 'INR',
      createdAt: '2026-12-04T10:00:00Z',
      updatedAt: '2026-12-04T10:00:00Z',
    },
  ];

  const splitMatch = findMatchingSplitOrClaim(
    { amount: 450, merchant: 'RAHUL SHARMA', type: 'credit' },
    expenses
  );
  assert.equal(splitMatch?.kind, 'split');
  assert.equal(splitMatch?.participantName, 'Rahul');

  const claimMatch = findMatchingSplitOrClaim(
    { amount: 1200, merchant: 'ACME CORP', type: 'credit' },
    expenses
  );
  assert.equal(claimMatch?.kind, 'reimbursement');
  assert.equal(claimMatch?.expense.id, 'claim1');

  const debitNoClaim = findMatchingSplitOrClaim(
    { amount: 1200, merchant: 'ACME CORP', type: 'debit' },
    expenses
  );
  assert.equal(debitNoClaim, null);
});

test('applySettlementMatch marks split member paid', () => {
  memStore.clear();
  const splitExpense: Expense = {
    id: 'split1',
    amount: 900,
    vendor: 'Dinner',
    date: '2026-12-05',
    category: 'meals',
    description: 'Team dinner',
    status: 'approved',
    isReimbursement: false,
    currency: 'INR',
    createdAt: '2026-12-05T10:00:00Z',
    updatedAt: '2026-12-05T10:00:00Z',
    split: {
      splitType: 'equal',
      totalAmount: 900,
      userPaid: true,
      members: [{ contactId: 'c1', amount: 450, paid: false }],
    },
  };
  storageService.saveExpenses([splitExpense]);

  const updated = applySettlementMatch({
    expense: splitExpense,
    kind: 'split',
    contactId: 'c1',
    participantName: 'Rahul',
  });
  assert.equal(updated[0].split?.members[0].paid, true);
});

test('smsParser parses bank SMS and respects customSmsRulesService whitelist', () => {
  memStore.clear();
  const parsed = smsParser.parse(
    'Rs.500.00 debited from A/c **1234 on 16-Aug-26 via UPI to VPA starbucks@paytm (Avl Bal: Rs.14,500.00).'
  );
  assert.equal(parsed?.amount, 500);
  assert.equal(parsed?.vendor, 'STARBUCKS@PAYTM');

  const promo = smsParser.parse('Exclusive offer! Recharge now for Rs. 299 unlimited pack');
  assert.equal(promo, null);

  const missed = smsParser.parse('Metro Card topup Rs. 200 completed');
  assert.equal(missed, null);

  customSmsRulesService.addRule('Metro Card', 'BMRCL Metro');
  const trained = smsParser.parse('Metro Card topup Rs. 200 completed');
  assert.equal(trained?.amount, 200);
  assert.equal(trained?.vendor, 'BMRCL METRO');
});

test('accountBalanceService extracts and updates bank account balances from SMS text', () => {
  memStore.clear();
  const saved = accountBalanceService.recordFromText(
    'Rs.500.00 debited from A/c **1234 on 16-Aug-26 via UPI (Avl Bal: Rs.14,500.00). -HDFC Bank',
    undefined,
    undefined,
    1700000000000
  );
  assert.equal(saved?.bankName, 'HDFC');
  assert.equal(saved?.accountMask, '••1234');
  assert.equal(saved?.balance, 14500);

  // Newer SMS updates the same account
  accountBalanceService.recordFromText(
    'Rs.200.00 debited from A/c **1234 (Avl Bal: Rs.14,300.00). -HDFC Bank',
    undefined,
    undefined,
    1700000060000
  );
  const all = accountBalanceService.getAll();
  assert.equal(all.length, 1);
  assert.equal(all[0].balance, 14300);
});
