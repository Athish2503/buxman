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
  parseSuperMoneyText,
  parsePositionedPdfPages,
  parseStatementAmount,
  parseStatementDate,
  formatBankLabel,
  parsePopUpiOcrText,
  parsePhonePeText,
  parseGenericUpiText,
} = await import('../pdf-statement-parser.ts');
import type { Expense } from '../../types/expense.ts';

const SAMPLE_STATEMENT_TEXT = `
Transaction History
5 December 2026 to 12 December 2026
Name Bank Amount Date Status
MR DIY Indian 7398 -105.00 12 December 2026 SUCCESS
SIDDARTH S Indian 7398 -550.00 12 December 2026 SUCCESS
MUTHALI PRAKASAN Indian 7398 -70.00 12 December 2026 SUCCESS
BOOKMYSHOW Indian 7398 -657.60 11 December 2026 SUCCESS
SASGHPL PEOPLES PARK Main Hall Indian 7398 -404.00 11 December 2026 SUCCESS
KO ENTERPRISES Indian 7398 -260.00 11 December 2026 SUCCESS
super.money Indian XXXXXXXXXXX7398 +317.41 11 December 2026 SUCCESS
SNV Holdings Private Limited Race course Indian 7398 -40.00 11 December 2026 SUCCESS
Narayana Foods Indian 7398 -85.00 10 December 2026 SUCCESS
P5 THE LAKSHMI MILLS COMPANY LIMITED Indian 7398 -20.00 10 December 2026 SUCCESS
AIRTEL PAYMENTS BANK LIMITED Indian 7398 -349.00 9 December 2026 SUCCESS
Amman medicals Indian 7398 -92.00 9 December 2026 SUCCESS
DENMARK DRIVE INN RESTAURANT Indian 7398 -1138.00 9 December 2026 SUCCESS
TEA DESK Indian 7398 -20.00 9 December 2026 SUCCESS
SHEIKDAWOOD A Indian 7398 -75.00 9 December 2026 SUCCESS
SAARAL BAKES AND CAKES CHINNIYAMPALAYAM Indian 7398 -257.00 8 December 2026 SUCCESS
RAJAM STORE Indian 7398 -33.00 8 December 2026 SUCCESS
LINDO J Indian 7398 -50.00 8 December 2026 SUCCESS
Velan Kaappi Indian 7398 -80.00 7 December 2026 SUCCESS
UNIVERSAL SOMPO GIC ABIBL RE B2C Indian 7398 -1914.00 7 December 2026 SUCCESS
`;

test('parseStatementAmount treats leading minus as debit and plus/unsigned as credit', () => {
  assert.deepEqual(parseStatementAmount('-105.00'), { amount: 105, type: 'debit' });
  assert.deepEqual(parseStatementAmount('+317.41'), { amount: 317.41, type: 'credit' });
  assert.deepEqual(parseStatementAmount('500.00'), { amount: 500, type: 'credit' });
  assert.deepEqual(parseStatementAmount('-1,138.00'), { amount: 1138, type: 'debit' });
  assert.equal(parseStatementAmount('0.00'), null);
});

test('parseStatementDate parses super.money full month date strings', () => {
  assert.equal(parseStatementDate('12 December 2026'), '2026-12-12');
  assert.equal(parseStatementDate('7 December 2026'), '2026-12-07');
  assert.equal(parseStatementDate('9 Dec 2026'), '2026-12-09');
});

test('formatBankLabel normalizes masked and unmasked bank account labels', () => {
  assert.equal(formatBankLabel('Indian 7398'), 'Indian ••7398');
  assert.equal(formatBankLabel('Indian XXXXXXXXXXX7398'), 'Indian ••7398');
});

test('parseSuperMoneyText parses all 20 sample transactions accurately', () => {
  memStore.clear();
  const result = parseSuperMoneyText(SAMPLE_STATEMENT_TEXT, []);

  assert.equal(result.dateRangeLabel, '5 December 2026 to 12 December 2026');
  assert.equal(result.transactions.length, 20);
  assert.equal(result.skippedFailedCount, 0);

  const debits = result.transactions.filter((t) => t.type === 'debit');
  const credits = result.transactions.filter((t) => t.type === 'credit');
  assert.equal(debits.length, 19);
  assert.equal(credits.length, 1);

  assert.equal(credits[0].vendor, 'super.money');
  assert.equal(credits[0].amount, 317.41);
  assert.equal(credits[0].date, '2026-12-11');
  assert.equal(credits[0].bankLabel, 'Indian ••7398');

  const bookmyshow = result.transactions.find((t) => t.vendor === 'BOOKMYSHOW');
  assert.equal(bookmyshow?.category, 'entertainment');
  assert.equal(bookmyshow?.amount, 657.6);

  const restaurant = result.transactions.find((t) => t.vendor === 'DENMARK DRIVE INN RESTAURANT');
  assert.equal(restaurant?.category, 'meals');
  assert.equal(restaurant?.date, '2026-12-09');

  const pharmacy = result.transactions.find((t) => t.vendor === 'Amman medicals');
  assert.equal(pharmacy?.amount, 92);
  assert.equal(pharmacy?.type, 'debit');
  assert.equal(pharmacy?.date, '2026-12-09');
});

test('parsePositionedPdfPages reconstructs multi-page columns and wrapped merchant names', () => {
  memStore.clear();
  const page1 = [
    { str: 'Transaction History', x: 50, y: 760, width: 140 },
    { str: '5 December 2026 to 12 December 2026', x: 50, y: 730, width: 180 },
    // Header row
    { str: 'Name', x: 50, y: 700, width: 30 },
    { str: 'Bank', x: 260, y: 700, width: 30 },
    { str: 'Amount', x: 370, y: 700, width: 40 },
    { str: 'Date', x: 430, y: 700, width: 30 },
    { str: 'Status', x: 520, y: 700, width: 35 },
    // Row 1 with wrapped Name continuation
    { str: 'SAARAL BAKES AND CAKES', x: 50, y: 680, width: 150 },
    { str: 'Indian 7398', x: 260, y: 680, width: 60 },
    { str: '-257.00', x: 370, y: 680, width: 40 },
    { str: '8 December 2026', x: 430, y: 680, width: 80 },
    { str: 'SUCCESS', x: 520, y: 680, width: 45 },
    { str: 'CHINNIYAMPALAYAM', x: 50, y: 668, width: 110 },
    // Row 2 credit
    { str: 'super.money', x: 50, y: 648, width: 70 },
    { str: 'Indian XXXXXXXXXXX7398', x: 260, y: 648, width: 95 },
    { str: '+317.41', x: 370, y: 648, width: 40 },
    { str: '11 December 2026', x: 430, y: 648, width: 80 },
    { str: 'SUCCESS', x: 520, y: 648, width: 45 },
  ];
  const page2 = [
    // Row 3 on page 2 without repeating header
    { str: 'MR DIY', x: 50, y: 740, width: 50 },
    { str: 'Indian 7398', x: 260, y: 740, width: 60 },
    { str: '-105.00', x: 370, y: 740, width: 40 },
    { str: '12 December 2026', x: 430, y: 740, width: 80 },
    { str: 'SUCCESS', x: 520, y: 740, width: 45 },
    // Row 4 failed on page 2
    { str: 'TEST FAIL', x: 50, y: 720, width: 50 },
    { str: 'Indian 7398', x: 260, y: 720, width: 60 },
    { str: '-99.00', x: 370, y: 720, width: 40 },
    { str: '12 December 2026', x: 430, y: 720, width: 80 },
    { str: 'FAILED', x: 520, y: 720, width: 45 },
  ];

  const res = parsePositionedPdfPages([page1, page2], []);
  assert.equal(res.pageCount, 2);
  assert.equal(res.skippedFailedCount, 1);
  assert.equal(res.transactions.length, 3);
  assert.equal(res.transactions[0].vendor, 'SAARAL BAKES AND CAKES CHINNIYAMPALAYAM');
  assert.equal(res.transactions[0].type, 'debit');
  assert.equal(res.transactions[1].type, 'credit');
  assert.equal(res.transactions[1].amount, 317.41);
  assert.equal(res.transactions[2].vendor, 'MR DIY');
});

test('parseSuperMoneyText skips FAILED and PENDING rows and flags existing duplicates', () => {
  memStore.clear();
  const existing: Expense[] = [
    {
      id: 'exp_1',
      vendor: 'MR DIY',
      amount: 105,
      date: '2026-12-12',
      category: 'supplies',
      description: 'DIY',
      status: 'approved',
      isReimbursement: false,
      type: 'debit',
      currency: 'INR',
      createdAt: '2026-12-12T10:00:00Z',
      updatedAt: '2026-12-12T10:00:00Z',
    },
  ];

  const text = `
  Transaction History
  5 December 2026 to 12 December 2026
  MR DIY Indian 7398 -105.00 12 December 2026 SUCCESS
  FAILED VENDOR Indian 7398 -200.00 12 December 2026 FAILED
  PENDING VENDOR Indian 7398 -150.00 12 December 2026 PENDING
  TEA DESK Indian 7398 -20.00 12 December 2026 SUCCESS
  `;

  const result = parseSuperMoneyText(text, existing);
  assert.equal(result.skippedFailedCount, 2);
  assert.equal(result.transactions.length, 2);

  const mrDiy = result.transactions.find((t) => t.vendor === 'MR DIY');
  assert.equal(mrDiy?.isDuplicate, true);
  assert.equal(mrDiy?.selected, false);

  const teaDesk = result.transactions.find((t) => t.vendor === 'TEA DESK');
  assert.equal(teaDesk?.isDuplicate, false);
  assert.equal(teaDesk?.selected, true);
});

test('parsePositionedPdfPages parses Google Pay statement with Paid to and Received from rows', () => {
  const gpayPage: PositionedTextItem[] = [
    { str: 'Google Pay', x: 50, y: 780, width: 80 },
    { str: 'Transaction statement period', x: 50, y: 720, width: 140 },
    { str: '01 November 2026 - 30 November 2026', x: 50, y: 700, width: 180 },
    // Table header
    { str: 'Date & time', x: 40, y: 650, width: 60 },
    { str: 'Transaction details', x: 160, y: 650, width: 100 },
    { str: 'Amount', x: 500, y: 650, width: 40 },
    // Row 1 (debit)
    { str: '06 Nov, 2026', x: 40, y: 620, width: 60 },
    { str: 'Paid to HEADPHONE ZONE PRIVATE LIMITED', x: 160, y: 620, width: 200 },
    { str: '₹1,699', x: 500, y: 620, width: 40 },
    { str: '10:53 PM', x: 40, y: 605, width: 50 },
    { str: 'UPI Transaction ID: 667679347151', x: 160, y: 605, width: 160 },
    { str: 'Paid by Indian Overseas Bank 1553', x: 160, y: 590, width: 160 },
    // Row 2 (credit)
    { str: '07 Nov, 2026', x: 40, y: 560, width: 60 },
    { str: 'Received from CHRIS JOSHUA', x: 160, y: 560, width: 150 },
    { str: '₹500.00', x: 500, y: 560, width: 40 },
    { str: 'Received in Indian Overseas Bank 1553', x: 160, y: 545, width: 160 },
  ];

  const result = parsePositionedPdfPages([gpayPage], []);
  assert.equal(result.sourceApp, 'Google Pay');
  assert.equal(result.dateRangeLabel, '01 November 2026 - 30 November 2026');
  assert.equal(result.transactions.length, 2);

  assert.equal(result.transactions[0].vendor, 'HEADPHONE ZONE PRIVATE LIMITED');
  assert.equal(result.transactions[0].amount, 1699);
  assert.equal(result.transactions[0].type, 'debit');
  assert.equal(result.transactions[0].date, '2026-11-06');
  assert.equal(result.transactions[0].bankLabel, 'Indian Overseas Bank ••1553');

  assert.equal(result.transactions[1].vendor, 'CHRIS JOSHUA');
  assert.equal(result.transactions[1].amount, 500);
  assert.equal(result.transactions[1].type, 'credit');
  assert.equal(result.transactions[1].date, '2026-11-07');
});

test('parsePositionedPdfPages parses POP UPI statement with send and receive rows', () => {
  const popPage: PositionedTextItem[] = [
    { str: 'POP UPI - Transaction Statement', x: 100, y: 780, width: 200 },
    { str: 'Date Range: 14/11/2026 to 11/12/2026', x: 100, y: 760, width: 180 },
    // Table header
    { str: 'Date', x: 30, y: 720, width: 30 },
    { str: 'Payer VPA', x: 110, y: 720, width: 50 },
    { str: 'Payee VPA', x: 200, y: 720, width: 50 },
    { str: 'Payee Name', x: 290, y: 720, width: 60 },
    { str: 'Amount', x: 390, y: 720, width: 40 },
    { str: 'Type', x: 450, y: 720, width: 30 },
    { str: 'Status', x: 500, y: 720, width: 35 },
    { str: 'Remarks', x: 560, y: 720, width: 45 },
    // Row 1 (send)
    { str: '11/12/2026 17:48', x: 30, y: 690, width: 70 },
    { str: '8825585785@yespop', x: 110, y: 690, width: 80 },
    { str: 'vijay.anbu86@axl', x: 200, y: 690, width: 80 },
    { str: 'VIJAYA KUMAR M', x: 290, y: 690, width: 80 },
    { str: '₹120.00', x: 390, y: 690, width: 40 },
    { str: 'send', x: 450, y: 690, width: 25 },
    { str: 'success', x: 500, y: 690, width: 35 },
    { str: 'PUC', x: 560, y: 690, width: 25 },
    // Row 2 (receive with '-' Payee Name)
    { str: '10/12/2026 12:31', x: 30, y: 660, width: 70 },
    { str: '7708184285@upi', x: 110, y: 660, width: 80 },
    { str: '8825585785@yespop', x: 200, y: 660, width: 80 },
    { str: '-', x: 290, y: 660, width: 10 },
    { str: '₹100.00', x: 390, y: 660, width: 40 },
    { str: 'receive', x: 450, y: 660, width: 30 },
    { str: 'success', x: 500, y: 660, width: 35 },
    // Row 3 (failed)
    { str: '09/12/2026 10:00', x: 30, y: 630, width: 70 },
    { str: '8825585785@yespop', x: 110, y: 630, width: 80 },
    { str: 'swiggy@axb', x: 200, y: 630, width: 60 },
    { str: 'Swiggy Ltd', x: 290, y: 630, width: 60 },
    { str: '₹450.00', x: 390, y: 630, width: 40 },
    { str: 'send', x: 450, y: 630, width: 25 },
    { str: 'failed', x: 500, y: 630, width: 30 },
  ];

  const result = parsePositionedPdfPages([popPage], []);
  assert.equal(result.sourceApp, 'POP UPI');
  assert.equal(result.dateRangeLabel, '14/11/2026 to 11/12/2026');
  assert.equal(result.skippedFailedCount, 1);
  assert.equal(result.transactions.length, 2);

  assert.equal(result.transactions[0].vendor, 'VIJAYA KUMAR M');
  assert.equal(result.transactions[0].amount, 120);
  assert.equal(result.transactions[0].type, 'debit');
  assert.equal(result.transactions[0].date, '2026-12-11');
  assert.equal(result.transactions[0].bankLabel, 'POP UPI');

  assert.equal(result.transactions[1].vendor, '7708184285@upi');
  assert.equal(result.transactions[1].amount, 100);
  assert.equal(result.transactions[1].type, 'credit');
  assert.equal(result.transactions[1].date, '2026-12-10');
});

test('parsePopUpiOcrText parses OCR fallback text when PDF font encoding is garbled', () => {
  const ocrText = `
    POP UPI - Transaction Statement
    Date Range: 14/11/2026 to 11/12/2026
    11/12/2026 17:48 8825585785@yespop vijay.anbu86@axl VIJAYA KUMAR M ₹120.00 send success PUC
    10/12/2026 12:31 7708184285@upi 8825585785@yespop - 100.00 receive success
    06/12/2026 13:40 8825585785@yespop swiggyupi@axb Swiggy Ltd ₹728.00 send success Pay for Intent
  `;

  const result = parsePopUpiOcrText(ocrText, [], 5);
  assert.equal(result.sourceApp, 'POP UPI');
  assert.equal(result.pageCount, 5);
  assert.equal(result.dateRangeLabel, '14/11/2026 to 11/12/2026');
  assert.equal(result.transactions.length, 3);

  assert.equal(result.transactions[0].vendor, 'VIJAYA KUMAR M');
  assert.equal(result.transactions[0].amount, 120);
  assert.equal(result.transactions[0].type, 'debit');
  assert.equal(result.transactions[0].date, '2026-12-11');

  assert.equal(result.transactions[1].vendor, '7708184285@upi');
  assert.equal(result.transactions[1].amount, 100);
  assert.equal(result.transactions[1].type, 'credit');
  assert.equal(result.transactions[1].date, '2026-12-10');

  assert.equal(result.transactions[2].vendor, 'Swiggy Ltd');
  assert.equal(result.transactions[2].amount, 728);
  assert.equal(result.transactions[2].type, 'debit');
});

test('parsePhonePeText handles PhonePe PDF text with Sept, glyph corruption, and wrapped vendor lines', () => {
  const phonePeText = `
    Transaction Statement for 8637629175
    31 Aug, 2026 - 29 Nov, 2026
    Date Transaction Detai\uFFFDs Type Amount
    Nov 28, 2026
    06:56 pm
    Paid to Sivakannan Restaurant Chinniyampa\uFFFDayam DEB\uFFFDT ₹440
    Transaction \uFFFDD T2611281856141853590889
    UTR No. 423561260487
    Paid by XX6310
    Nov 26, 2026
    07:00 pm
    Received from Ammi CRED\uFFFDT ₹60
    Transaction \uFFFDD T2611261900129774257046
    UTR No. 490631009674
    Credited to XX6310
    Nov 26, 2026
    11:27 am
    Paid to SKYL\uFFFDNK DEB\uFFFDT ₹1,766
    Transaction \uFFFDD T2611261127512613010365
    UTR No. 655521799655
    Paid by XXXXXX8107
    Sept 20, 2026
    09:40 am
    Refund from CRED\uFFFDT ₹526
    MEESHO TECHNOLOG\uFFFDES PR\uFFFDVATE L\uFFFDMITED
    Transaction \uFFFDD T2609200940023886533726
    UTR No. 626366076422
    Credited to XXXXXX8107
    Sept 06, 2026
    04:35 pm
    Paid to DEB\uFFFDT ₹30
    SHR\uFFFD MARUTHAMALA\uFFFD ANDAVAR
    Transaction \uFFFDD T2609061635271726076354
    UTR No. 100097676477
    Paid by XX6310
    Page 1 of 29
    This is a system generated statement. For any queries, contact us at https://support.phonepe.com/statement.
  `;

  const result = parsePhonePeText(phonePeText, [], 29);
  assert.equal(result.sourceApp, 'PhonePe');
  assert.equal(result.dateRangeLabel, '31 Aug, 2026 - 29 Nov, 2026');
  assert.equal(result.pageCount, 29);
  assert.equal(result.transactions.length, 5);

  assert.equal(result.transactions[0].date, '2026-11-28');
  assert.equal(result.transactions[0].amount, 440);
  assert.equal(result.transactions[0].type, 'debit');
  assert.match(result.transactions[0].vendor, /Sivakannan Restaurant/i);
  assert.equal(result.transactions[0].bankLabel, 'A/C ••6310');

  assert.equal(result.transactions[1].date, '2026-11-26');
  assert.equal(result.transactions[1].amount, 60);
  assert.equal(result.transactions[1].type, 'credit');
  assert.equal(result.transactions[1].vendor, 'Ammi');

  assert.equal(result.transactions[2].amount, 1766);
  assert.equal(result.transactions[2].vendor, 'SKYLINK');

  assert.equal(result.transactions[3].date, '2026-09-20');
  assert.equal(result.transactions[3].amount, 526);
  assert.equal(result.transactions[3].type, 'credit');
  assert.match(result.transactions[3].vendor, /Refund: MEESHO/i);

  assert.equal(result.transactions[4].date, '2026-09-06');
  assert.equal(result.transactions[4].amount, 30);
  assert.equal(result.transactions[4].type, 'debit');
  assert.match(result.transactions[4].vendor, /SHRI MARUTHAMALAI/i);
});

test('parsePositionedPdfPages detects PhonePe and parses positioned rows', () => {
  const phonePePage: PositionedTextItem[] = [
    { str: 'Transaction Statement for 8637629175', x: 50, y: 780, width: 200 },
    { str: '31 Aug, 2026 - 29 Nov, 2026', x: 50, y: 760, width: 150 },
    { str: 'Nov 28, 2026', x: 40, y: 700, width: 70 },
    { str: 'Paid to panipuri Shop', x: 140, y: 700, width: 120 },
    { str: 'DEB\uFFFDT', x: 400, y: 700, width: 40 },
    { str: '₹25', x: 480, y: 700, width: 30 },
    { str: 'Paid by XX6310', x: 140, y: 680, width: 80 },
  ];

  const result = parsePositionedPdfPages([phonePePage], []);
  assert.equal(result.sourceApp, 'PhonePe');
  assert.equal(result.transactions.length, 1);
  assert.equal(result.transactions[0].vendor, 'panipuri Shop');
  assert.equal(result.transactions[0].amount, 25);
  assert.equal(result.transactions[0].type, 'debit');
  assert.equal(result.transactions[0].date, '2026-11-28');
});

test('parseGenericUpiText parses Paytm / BHIM / generic UPI statements', () => {
  const genericText = `
    Paytm Passbook Statement
    15/12/2026 Paid to Swiggy Instamart Rs. 425.50 DEBIT
    14/12/2026 Received from Rahul Kumar +₹1,200.00 CREDIT
    13/12/2026 Paid to Uber India ₹190 FAILED
  `;
  const result = parseGenericUpiText(genericText, [], 1, 'Paytm');
  assert.equal(result.sourceApp, 'Paytm');
  assert.equal(result.transactions.length, 2);
  assert.equal(result.transactions[0].amount, 425.5);
  assert.equal(result.transactions[0].type, 'debit');
  assert.equal(result.transactions[1].amount, 1200);
  assert.equal(result.transactions[1].type, 'credit');
});
