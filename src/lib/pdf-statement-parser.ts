import type { Expense, ExpenseCategory } from '../types/expense';
import { merchantRulesService } from './merchant-rules';
import { localIntelligence } from './intelligence';
import { cleanAndNormalizeVendor } from './vendor-utils';

export interface ParsedStatementRow {
  id: string;
  vendor: string;
  bank: string;
  bankLabel: string;
  amount: number;
  type: 'debit' | 'credit';
  date: string; // YYYY-MM-DD
  displayDate: string;
  status: string;
  category: ExpenseCategory;
  isReimbursement: boolean;
  isDuplicate: boolean;
  duplicateReason?: string;
  selected: boolean;
  rawLine: string;
}

export interface PdfStatementParseResult {
  sourceApp: 'super.money' | 'Google Pay' | 'POP UPI' | 'PhonePe' | 'Paytm' | 'UPI Statement';
  dateRangeLabel?: string;
  transactions: ParsedStatementRow[];
  skippedFailedCount: number;
  pageCount: number;
}

export interface RawStatementRow {
  name: string;
  bank: string;
  amount: string;
  date: string;
  status: string;
  rawLine: string;
  explicitType?: 'debit' | 'credit';
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const SUCCESS_STATUSES = new Set(['SUCCESS', 'COMPLETED', 'SETTLED']);

/**
 * Parse UPI date strings like "12 December 2026", "Nov 28, 2026", "Sept 30, 2026", or "12/12/2026".
 */
export function parseStatementDate(rawDate: string): string | null {
  const clean = rawDate
    .trim()
    .replace(/\s+\d{1,2}:\d{2}(?:\s*(?:AM|PM))?$/i, '')
    .trim();

  // "12 December 2026", "9 Dec 2026", or "06 Nov, 2026"
  const textMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (textMatch) {
    const day = textMatch[1].padStart(2, '0');
    const month = MONTH_MAP[textMatch[2].toLowerCase()];
    const year = textMatch[3];
    if (month) return `${year}-${month}-${day}`;
  }

  // "Nov 28, 2026", "Sept 30, 2026", "August 31 2026"
  const monthFirstMatch = clean.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (monthFirstMatch) {
    const month = MONTH_MAP[monthFirstMatch[1].toLowerCase()];
    const day = monthFirstMatch[2].padStart(2, '0');
    const year = monthFirstMatch[3];
    if (month) return `${year}-${month}-${day}`;
  }

  // "12/12/2026" or "12-12-2026"
  const numMatch = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (numMatch) {
    const day = numMatch[1].padStart(2, '0');
    const month = numMatch[2].padStart(2, '0');
    const year = numMatch[3];
    return `${year}-${month}-${day}`;
  }

  // "2026-12-12"
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean;
  }

  return null;
}

/**
 * Normalize bank labels such as "Indian 7398" or "Indian XXXXXXXXXXX7398" -> "Indian ••7398".
 */
export function formatBankLabel(rawBank: string): string {
  const clean = rawBank.replace(/\s+/g, ' ').trim();
  if (!clean) return 'UPI';

  const maskedMatch = clean.match(/^(.+?)\s+[Xx*]{2,}(\d{3,4})$/);
  if (maskedMatch) {
    return `${maskedMatch[1].trim()} ••${maskedMatch[2]}`;
  }

  const digitsMatch = clean.match(/^(.+?)\s+(\d{4})$/);
  if (digitsMatch) {
    return `${digitsMatch[1].trim()} ••${digitsMatch[2]}`;
  }

  return clean;
}

function normalizeVendorKey(value: string): string {
  return cleanAndNormalizeVendor(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isSameNormalizedVendor(a: string, b: string): boolean {
  const na = normalizeVendorKey(a);
  const nb = normalizeVendorKey(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

function findStatementDuplicate(
  candidate: { amount: number; date: string; type: 'debit' | 'credit'; vendor: string },
  existingExpenses: Expense[]
): Expense | null {
  for (const exp of existingExpenses) {
    const expType = exp.type || 'debit';
    if (expType !== candidate.type) continue;
    if (Math.abs(exp.amount - candidate.amount) > 0.01) continue;

    const expDate = (exp.date || '').slice(0, 10);
    if (expDate !== candidate.date) continue;

    if (isSameNormalizedVendor(exp.vendor, candidate.vendor)) {
      return exp;
    }
  }
  return null;
}

/**
 * Parse an Amount cell value.
 * Rule: if it starts with '-' it is debited; otherwise credited.
 */
export function parseStatementAmount(rawAmount: string): {
  amount: number;
  type: 'debit' | 'credit';
} | null {
  const compact = rawAmount.replace(/[₹,\s]/g, '');
  if (!compact) return null;

  const isDebit = compact.startsWith('-');
  const numericStr = compact.replace(/^[+-]/, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(numericStr)) return null;

  const amount = parseFloat(numericStr);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return {
    amount,
    type: isDebit ? 'debit' : 'credit',
  };
}

/**
 * Fallback single-line parser for plain text rows like:
 * "MR DIY Indian 7398 -105.00 12 December 2026 SUCCESS"
 * "super.money Indian XXXXXXXXXXX7398 +317.41 11 December 2026 SUCCESS"
 */
export function parseSuperMoneyLine(line: string): RawStatementRow | null {
  const clean = line.replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  // Match tail: <amount> <date> <status>
  const tailMatch = clean.match(
    /^(.+?)\s+([+-]?\s*[\d,]+(?:\.\d{1,2})?)\s+(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{4})\s+(SUCCESS|FAILED|FAILURE|PENDING|DECLINED|CANCELLED|REVERSED|COMPLETED)\s*$/i
  );
  if (!tailMatch) return null;

  const prefix = tailMatch[1].trim();
  const amount = tailMatch[2].trim();
  const date = tailMatch[3].trim();
  const status = tailMatch[4].trim().toUpperCase();

  // Split "<Name> <Bank>" where Bank is a known multi-word bank or "<Word> <masked/4-digits>"
  // Using greedy (.+) for Name ensures trailing merchant words aren't swallowed into Bank.
  const bankSuffixMatch = prefix.match(
    /^(.+)\s+((?:(?:Indian|HDFC|ICICI|Axis|Yes|Kotak|Canara|Union|Federal|IndusInd|South\s+Indian|Karur\s+Vysya|Tamilnad\s+Mercantile|City\s+Union|State|Punjab\s+National|Bank\s+of\s+[A-Za-z]+)\s+Bank|[A-Za-z][A-Za-z.&-]*)\s+(?:[Xx*]+\s*)?\d{4})$/i
  );

  const name = bankSuffixMatch ? bankSuffixMatch[1].trim() : prefix;
  const bank = bankSuffixMatch ? bankSuffixMatch[2].trim() : '';

  if (!name) return null;

  return {
    name,
    bank,
    amount,
    date,
    status,
    rawLine: clean,
  };
}

export function buildParsedStatementResult(
  rawRows: RawStatementRow[],
  existingExpenses: Expense[],
  meta?: { sourceApp?: PdfStatementParseResult['sourceApp']; dateRangeLabel?: string; pageCount?: number }
): PdfStatementParseResult {
  const transactions: ParsedStatementRow[] = [];
  let skippedFailedCount = 0;
  const sourceApp = meta?.sourceApp ?? 'super.money';

  rawRows.forEach((row, idx) => {
    const status = (row.status || '').trim().toUpperCase();
    if (!SUCCESS_STATUSES.has(status)) {
      skippedFailedCount += 1;
      return;
    }

    const parsedAmount = parseStatementAmount(row.amount);
    const isoDate = parseStatementDate(row.date);
    const vendor = row.name.replace(/\s+/g, ' ').trim();

    if (!parsedAmount || !isoDate || !vendor) {
      return;
    }

    const txType = row.explicitType ?? parsedAmount.type;
    const bankLabel = formatBankLabel(row.bank);
    const dup = findStatementDuplicate(
      {
        amount: parsedAmount.amount,
        date: isoDate,
        type: txType,
        vendor,
      },
      existingExpenses
    );

    const matchedRule = txType === 'debit' ? merchantRulesService.matchRule(vendor) : null;
    const predictedCategory: ExpenseCategory =
      txType === 'credit'
        ? 'other'
        : matchedRule
        ? matchedRule.category
        : localIntelligence.predictCategory(`${vendor} ${row.bank}`, parsedAmount.amount);

    transactions.push({
      id: `PDF_ROW_${idx}_${Math.random().toString(36).slice(2, 8)}`,
      vendor,
      bank: row.bank.trim(),
      bankLabel,
      amount: parsedAmount.amount,
      type: txType,
      date: isoDate,
      displayDate: row.date.trim(),
      status,
      category: predictedCategory,
      isReimbursement: matchedRule ? Boolean(matchedRule.isReimbursement) : false,
      isDuplicate: Boolean(dup),
      duplicateReason: dup ? `Matches ${dup.vendor} on ${dup.date.slice(0, 10)}` : undefined,
      selected: !dup,
      rawLine: row.rawLine,
    });
  });

  return {
    sourceApp,
    dateRangeLabel: meta?.dateRangeLabel,
    transactions,
    skippedFailedCount,
    pageCount: meta?.pageCount ?? 1,
  };
}

/**
 * Pure text parser (useful for unit tests and plain-text fallback).
 */
export function parseSuperMoneyText(
  text: string,
  existingExpenses: Expense[] = [],
  pageCount = 1
): PdfStatementParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  let dateRangeLabel: string | undefined;
  const rawRows: RawStatementRow[] = [];

  for (const line of lines) {
    if (!dateRangeLabel && /^\d{1,2}\s+[A-Za-z]+\s+\d{4}\s+to\s+\d{1,2}\s+[A-Za-z]+\s+\d{4}$/i.test(line)) {
      dateRangeLabel = line;
      continue;
    }

    const parsed = parseSuperMoneyLine(line);
    if (parsed) {
      rawRows.push(parsed);
    }
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    dateRangeLabel,
    pageCount,
  });
}

export interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

interface ColumnBounds {
  nameEnd: number;
  bankEnd: number;
  amountEnd: number;
  dateEnd: number;
}

function groupItemsIntoVisualRows(items: PositionedTextItem[]): PositionedTextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: { y: number; items: PositionedTextItem[] }[] = [];
  const Y_TOLERANCE = 3.5;

  for (const item of sorted) {
    const existing = rows.find((r) => Math.abs(r.y - item.y) <= Y_TOLERANCE);
    if (existing) {
      existing.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  return rows.map((r) => r.items.sort((a, b) => a.x - b.x));
}

function detectColumnBounds(row: PositionedTextItem[]): ColumnBounds | null {
  const findCol = (label: string) =>
    row.find((item) => item.str.trim().toLowerCase() === label);

  const nameCol = findCol('name');
  const bankCol = findCol('bank');
  const amountCol = findCol('amount');
  const dateCol = findCol('date');
  const statusCol = findCol('status');

  if (!nameCol || !bankCol || !amountCol || !dateCol || !statusCol) {
    return null;
  }

  // Use midpoints or slight left-pad before each subsequent header x
  return {
    nameEnd: bankCol.x - 4,
    bankEnd: amountCol.x - 4,
    amountEnd: dateCol.x - 4,
    dateEnd: statusCol.x - 4,
  };
}

function sliceRowByBounds(row: PositionedTextItem[], bounds: ColumnBounds): {
  name: string;
  bank: string;
  amount: string;
  date: string;
  status: string;
  rawLine: string;
} {
  const buckets = {
    name: [] as string[],
    bank: [] as string[],
    amount: [] as string[],
    date: [] as string[],
    status: [] as string[],
  };

  for (const item of row) {
    const text = item.str.trim();
    if (!text) continue;

    if (item.x < bounds.nameEnd) buckets.name.push(text);
    else if (item.x < bounds.bankEnd) buckets.bank.push(text);
    else if (item.x < bounds.amountEnd) buckets.amount.push(text);
    else if (item.x < bounds.dateEnd) buckets.date.push(text);
    else buckets.status.push(text);
  }

  const name = buckets.name.join(' ').replace(/\s+/g, ' ').trim();
  const bank = buckets.bank.join(' ').replace(/\s+/g, ' ').trim();
  const amount = buckets.amount.join('').replace(/\s+/g, '').trim();
  const date = buckets.date.join(' ').replace(/\s+/g, ' ').trim();
  const status = buckets.status.join(' ').replace(/\s+/g, ' ').trim();
  const rawLine = [name, bank, amount, date, status].filter(Boolean).join(' ');

  return { name, bank, amount, date, status, rawLine };
}

function detectStatementApp(
  pages: PositionedTextItem[][]
): PdfStatementParseResult['sourceApp'] {
  for (const items of pages) {
    const visualRows = groupItemsIntoVisualRows(items);
    for (const row of visualRows) {
      const joined = row
        .map((i) => i.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!joined) continue;
      if (/phonepe\.com\/statement/i.test(joined) || /^transaction\s+statement\s+for\s+\d{6,}/i.test(joined)) {
        return 'PhonePe';
      }
      if (/^date\s+transaction\s+detai.?s\s+type\s+amount$/i.test(joined)) {
        return 'PhonePe';
      }
      if (/paytm/i.test(joined) && /passbook|statement|upi/i.test(joined)) {
        return 'Paytm';
      }
      if (/pop\s+upi\s*-\s*transaction\s+statement/i.test(joined)) {
        return 'POP UPI';
      }
      if (/payer\s+vpa/i.test(joined) && /payee\s+vpa/i.test(joined)) {
        return 'POP UPI';
      }
      if (/google\s+pay/i.test(joined) || /transaction\s+statement\s+period/i.test(joined)) {
        return 'Google Pay';
      }
      if (/date\s*&\s*time/i.test(joined) && /transaction\s+details/i.test(joined)) {
        return 'Google Pay';
      }
    }
  }
  return 'super.money';
}

interface GooglePayColumnBounds {
  dateEnd: number;
  detailsEnd: number;
}

function detectGooglePayBounds(row: PositionedTextItem[]): GooglePayColumnBounds | null {
  const detailsCol = row.find((item) => /transaction\s+details/i.test(item.str.trim()));
  const amountCol = row.find((item) => /^amount$/i.test(item.str.trim()));
  if (!detailsCol || !amountCol) return null;
  return {
    dateEnd: detailsCol.x - 4,
    detailsEnd: amountCol.x - 4,
  };
}

function parseGooglePayPositionedPages(
  pages: PositionedTextItem[][],
  existingExpenses: Expense[]
): PdfStatementParseResult {
  let bounds: GooglePayColumnBounds | null = null;
  let dateRangeLabel: string | undefined;
  let expectPeriodNext = false;

  interface GPayBlock {
    date: string;
    detailsLines: string[];
    amount: string;
  }

  const blocks: GPayBlock[] = [];

  for (const items of pages) {
    const visualRows = groupItemsIntoVisualRows(items);
    for (const rowItems of visualRows) {
      const joined = rowItems
        .map((i) => i.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!joined) continue;

      if (/^transaction\s+statement\s+period$/i.test(joined)) {
        expectPeriodNext = true;
        continue;
      }
      if (expectPeriodNext) {
        expectPeriodNext = false;
        if (!dateRangeLabel && /\d{4}\s*-\s*\d{1,2}\s+[A-Za-z]+\s+\d{4}/.test(joined)) {
          dateRangeLabel = joined;
          continue;
        }
      }
      if (
        !dateRangeLabel &&
        /^\d{1,2}\s+[A-Za-z]+\s+\d{4}\s*-\s*\d{1,2}\s+[A-Za-z]+\s+\d{4}$/i.test(joined)
      ) {
        dateRangeLabel = joined;
        continue;
      }

      if (
        /^note:/i.test(joined) ||
        /^powered\s+by/i.test(joined) ||
        /^page\s+\d+\s+of\s+\d+$/i.test(joined) ||
        /^google\s+pay$/i.test(joined) ||
        /^transaction\s+statement$/i.test(joined)
      ) {
        continue;
      }

      const detected = detectGooglePayBounds(rowItems);
      if (detected) {
        bounds = detected;
        continue;
      }

      if (!bounds) continue;

      const dateParts: string[] = [];
      const detailsParts: string[] = [];
      const amountParts: string[] = [];

      for (const item of rowItems) {
        const text = item.str.trim();
        if (!text) continue;
        if (item.x < bounds.dateEnd) dateParts.push(text);
        else if (item.x < bounds.detailsEnd) detailsParts.push(text);
        else amountParts.push(text);
      }

      const dateStr = dateParts.join(' ').replace(/\s+/g, ' ').trim();
      const detailsStr = detailsParts.join(' ').replace(/\s+/g, ' ').trim();
      const amountStr = amountParts.join('').replace(/\s+/g, '').trim();

      if (dateStr && parseStatementDate(dateStr) && amountStr) {
        blocks.push({
          date: dateStr,
          detailsLines: detailsStr ? [detailsStr] : [],
          amount: amountStr,
        });
      } else if (blocks.length > 0 && detailsStr) {
        blocks[blocks.length - 1].detailsLines.push(detailsStr);
      }
    }
  }

  const rawRows: RawStatementRow[] = [];
  for (const block of blocks) {
    let vendor = '';
    let explicitType: 'debit' | 'credit' = 'debit';
    let bank = '';

    for (const line of block.detailsLines) {
      const paidTo = line.match(/^(?:Paid\s+to|Sent\s+to)\s+(.+)$/i);
      if (paidTo) {
        vendor = paidTo[1].trim();
        explicitType = 'debit';
        continue;
      }
      const receivedFrom = line.match(/^Received\s+from\s+(.+)$/i);
      if (receivedFrom) {
        vendor = receivedFrom[1].trim();
        explicitType = 'credit';
        continue;
      }
      const bankMatch = line.match(/^(?:Paid\s+by|Received\s+in|Credited\s+to)\s+(.+)$/i);
      if (bankMatch) {
        bank = bankMatch[1].trim();
        continue;
      }
    }

    if (!vendor && block.detailsLines.length > 0) {
      vendor = block.detailsLines[0];
    }

    if (vendor && block.amount && block.date) {
      rawRows.push({
        name: vendor,
        bank: bank || 'Google Pay',
        amount: block.amount,
        date: block.date,
        status: 'SUCCESS',
        rawLine: `${block.date} ${block.detailsLines.join(' ')} ${block.amount}`.trim(),
        explicitType,
      });
    }
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    sourceApp: 'Google Pay',
    dateRangeLabel,
    pageCount: pages.length,
  });
}

interface PopUpiColumnBounds {
  dateEnd: number;
  payerVpaEnd: number;
  payeeVpaEnd: number;
  payeeNameEnd: number;
  amountEnd: number;
  typeEnd: number;
  statusEnd: number;
}

function detectPopUpiBounds(row: PositionedTextItem[]): PopUpiColumnBounds | null {
  const findCol = (re: RegExp) => row.find((item) => re.test(item.str.trim()));
  const dateCol = findCol(/^date$/i);
  const payerCol = findCol(/^payer\s*vpa$/i);
  const payeeVpaCol = findCol(/^payee\s*vpa$/i);
  const payeeNameCol = findCol(/^payee\s*name$/i);
  const amountCol = findCol(/^amount$/i);
  const typeCol = findCol(/^type$/i);
  const statusCol = findCol(/^status$/i);
  const remarksCol = findCol(/^remarks$/i);

  if (!dateCol || !payerCol || !payeeVpaCol || !payeeNameCol || !amountCol || !typeCol || !statusCol || !remarksCol) {
    return null;
  }

  // POP UPI table headers and cells are centered, so use midpoints between column centers
  const center = (col: PositionedTextItem) => col.x + (col.width > 0 ? col.width / 2 : 0);
  const mid = (a: PositionedTextItem, b: PositionedTextItem) => (center(a) + center(b)) / 2;

  return {
    dateEnd: mid(dateCol, payerCol),
    payerVpaEnd: mid(payerCol, payeeVpaCol),
    payeeVpaEnd: mid(payeeVpaCol, payeeNameCol),
    payeeNameEnd: mid(payeeNameCol, amountCol),
    amountEnd: mid(amountCol, typeCol),
    typeEnd: mid(typeCol, statusCol),
    statusEnd: mid(statusCol, remarksCol),
  };
}

function parsePopUpiPositionedPages(
  pages: PositionedTextItem[][],
  existingExpenses: Expense[]
): PdfStatementParseResult {
  let bounds: PopUpiColumnBounds | null = null;
  let dateRangeLabel: string | undefined;
  const rawRows: RawStatementRow[] = [];

  for (const items of pages) {
    const visualRows = groupItemsIntoVisualRows(items);
    for (const rowItems of visualRows) {
      const joined = rowItems
        .map((i) => i.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!joined) continue;

      const rangeMatch = joined.match(/^Date\s+Range:\s*(.+)$/i);
      if (rangeMatch) {
        if (!dateRangeLabel) dateRangeLabel = rangeMatch[1].trim();
        continue;
      }

      if (
        /^pop\s+upi\s*-\s*transaction\s+statement$/i.test(joined) ||
        /^generated\s+on\s+/i.test(joined) ||
        /^page\s+\d+\s+of\s+\d+$/i.test(joined)
      ) {
        continue;
      }

      const detected = detectPopUpiBounds(rowItems);
      if (detected) {
        bounds = detected;
        continue;
      }

      if (!bounds) continue;

      const cols = {
        date: [] as string[],
        payerVpa: [] as string[],
        payeeVpa: [] as string[],
        payeeName: [] as string[],
        amount: [] as string[],
        type: [] as string[],
        status: [] as string[],
        remarks: [] as string[],
      };

      for (const item of rowItems) {
        const text = item.str.trim();
        if (!text) continue;
        if (item.x < bounds.dateEnd) cols.date.push(text);
        else if (item.x < bounds.payerVpaEnd) cols.payerVpa.push(text);
        else if (item.x < bounds.payeeVpaEnd) cols.payeeVpa.push(text);
        else if (item.x < bounds.payeeNameEnd) cols.payeeName.push(text);
        else if (item.x < bounds.amountEnd) cols.amount.push(text);
        else if (item.x < bounds.typeEnd) cols.type.push(text);
        else if (item.x < bounds.statusEnd) cols.status.push(text);
        else cols.remarks.push(text);
      }

      const date = cols.date.join(' ').replace(/\s+/g, ' ').trim();
      const payerVpa = cols.payerVpa.join(' ').replace(/\s+/g, ' ').trim();
      const payeeVpa = cols.payeeVpa.join(' ').replace(/\s+/g, ' ').trim();
      const payeeName = cols.payeeName.join(' ').replace(/\s+/g, ' ').trim();
      const amount = cols.amount.join('').replace(/\s+/g, '').trim();
      const typeStr = cols.type.join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
      const status = cols.status.join(' ').replace(/\s+/g, ' ').trim().toUpperCase();
      const remarks = cols.remarks.join(' ').replace(/\s+/g, ' ').trim();

      if (!date || !amount || !status) continue;

      const explicitType: 'debit' | 'credit' = typeStr === 'receive' ? 'credit' : 'debit';
      let vendor = payeeName;
      if (!vendor || vendor === '-') {
        vendor = explicitType === 'credit' ? payerVpa || remarks : payeeVpa || remarks;
      }

      if (vendor) {
        rawRows.push({
          name: vendor,
          bank: 'POP UPI',
          amount,
          date,
          status,
          rawLine: joined,
          explicitType,
        });
      }
    }
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    sourceApp: 'POP UPI',
    dateRangeLabel,
    pageCount: pages.length,
  });
}

const PHONEPE_DATE_RE = /^([A-Za-z]{3,9}\s+\d{1,2},\s+\d{4})(?:\s+(\d{1,2}:\d{2}\s*(?:am|pm)))?$/i;
const PHONEPE_HEADER_TYPE_AMT_RE = /^(.*?)\b(DEB.?T|CRED.?T)\s*₹?\s*([\d,]+(?:\.\d{1,2})?)\s*$/i;

function normalizePhonePeText(raw: string): string {
  return raw
    .replace(/DEB\uFFFDT/gi, 'DEBIT')
    .replace(/CRED\uFFFDT/gi, 'CREDIT')
    .replace(/Transaction\s+\uFFFDD/gi, 'Transaction ID')
    .replace(/Reference\s+\uFFFDD/gi, 'Reference ID')
    .replace(/Mob\uFFFDe/gi, 'Mobile')
    .replace(/Detai\uFFFDs/gi, 'Details')
    .replace(/([A-Z])\uFFFD([A-Z]?)/g, '$1I$2')
    .replace(/\uFFFD/g, 'i');
}

function cleanPhonePeVendor(rawVendor: string): string {
  let v = rawVendor.replace(/\s+/g, ' ').trim();
  v = v
    .replace(/^Paid\s+to\s+/i, '')
    .replace(/^Received\s+from\s+/i, '')
    .replace(/^Refund\s+from\s+/i, 'Refund: ')
    .replace(/^Transfer\s+to\s+/i, 'Transfer: ')
    .replace(/^Mobile\s+recharged\s+/i, 'Mobile Recharge ')
    .trim();
  return v;
}

/**
 * Parse PhonePe Transaction Statement text (both positioned PDF rows and OCR text).
 */
export function parsePhonePeText(
  text: string,
  existingExpenses: Expense[] = [],
  pageCount = 1
): PdfStatementParseResult {
  const lines = normalizePhonePeText(text)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  let dateRangeLabel: string | undefined;
  const rawRows: RawStatementRow[] = [];

  interface PhonePeBlock {
    date: string;
    lines: string[];
  }
  const blocks: PhonePeBlock[] = [];
  let current: PhonePeBlock | null = null;

  for (const line of lines) {
    if (
      !dateRangeLabel &&
      /^(?:\d{1,2}\s+[A-Za-z]{3,9}|[A-Za-z]{3,9}\s+\d{1,2}),\s+\d{4}\s*-\s*(?:\d{1,2}\s+[A-Za-z]{3,9}|[A-Za-z]{3,9}\s+\d{1,2}),\s+\d{4}$/i.test(line)
    ) {
      dateRangeLabel = line;
      continue;
    }

    if (
      /^Transaction\s+Statement\s+for\s+/i.test(line) ||
      /^Date\s+Transaction\s+Details/i.test(line) ||
      /^Page\s+\d+\s+of\s+\d+$/i.test(line) ||
      /^This\s+is\s+(?:a\s+system|an\s+automatically)\s+generated/i.test(line) ||
      /^Disclaimer\s*:/i.test(line) ||
      /support\.phonepe\.com/i.test(line)
    ) {
      continue;
    }

    // Case A: Date + rest on the same line (from visual row grouping)
    const inlineDateMatch = line.match(
      /^([A-Za-z]{3,9}\s+\d{1,2},\s+\d{4})(?:\s+\d{1,2}:\d{2}\s*(?:am|pm))?\s+(.+)$/i
    );
    if (inlineDateMatch && parseStatementDate(inlineDateMatch[1])) {
      if (current) blocks.push(current);
      current = { date: inlineDateMatch[1], lines: [inlineDateMatch[2].trim()] };
      continue;
    }

    // Case B: Standalone date line
    const dateOnlyMatch = line.match(PHONEPE_DATE_RE);
    if (dateOnlyMatch && parseStatementDate(dateOnlyMatch[1])) {
      if (current) blocks.push(current);
      current = { date: dateOnlyMatch[1], lines: [] };
      continue;
    }

    if (current) {
      // Skip standalone time line like "06:56 pm"
      if (/^\d{1,2}:\d{2}\s*(?:am|pm)$/i.test(line)) continue;
      current.lines.push(line);
    }
  }
  if (current) blocks.push(current);

  for (const blk of blocks) {
    let txType: 'debit' | 'credit' | null = null;
    let amountStr = '';
    const vendorParts: string[] = [];
    let bank = 'PhonePe';
    let hitMetaLine = false;

    for (const l of blk.lines) {
      const bankMatch = l.match(/^(?:Paid\s+by|Credited\s+to)\s+([Xx*\d]+)$/i);
      if (bankMatch) {
        bank = `A/C ${bankMatch[1].trim()}`;
        hitMetaLine = true;
        continue;
      }
      if (/^(?:Transaction\s+ID|UTR\s+No\.|Jio\s+Prepaid|Reference\s+ID)/i.test(l)) {
        hitMetaLine = true;
        continue;
      }

      if (!txType) {
        const m = l.match(PHONEPE_HEADER_TYPE_AMT_RE);
        if (m) {
          const left = m[1].trim();
          const typeWord = m[2].toUpperCase();
          txType = typeWord.startsWith('CRED') ? 'credit' : 'debit';
          amountStr = m[3].replace(/,/g, '');
          if (left) vendorParts.push(left);
          continue;
        }
      }

      if (!hitMetaLine) {
        vendorParts.push(l);
      }
    }

    if (!txType || !amountStr) continue;
    const vendor = cleanPhonePeVendor(vendorParts.join(' '));
    if (!vendor) continue;

    rawRows.push({
      name: vendor,
      bank,
      amount: amountStr,
      date: blk.date,
      status: 'SUCCESS',
      rawLine: `${blk.date} ${blk.lines.join(' ')}`,
      explicitType: txType,
    });
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    sourceApp: 'PhonePe',
    dateRangeLabel,
    pageCount,
  });
}

/**
 * Universal fallback parser for Paytm, BHIM, CRED, Amazon Pay, and generic UPI PDFs.
 */
export function parseGenericUpiText(
  text: string,
  existingExpenses: Expense[] = [],
  pageCount = 1,
  sourceApp: PdfStatementParseResult['sourceApp'] = 'UPI Statement'
): PdfStatementParseResult {
  const lines = normalizePhonePeText(text)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const rawRows: RawStatementRow[] = [];
  const DATE_FINDER_RE =
    /\b(\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{2}-\d{2})\b/;
  const AMT_FINDER_RE = /(?:[+-]\s*)?(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)|([+-]\s*[\d,]+(?:\.\d{1,2})?)\s*$/;

  let pendingDate = '';
  for (const line of lines) {
    if (/\b(FAILED|FAILURE|DECLINED|CANCELLED|REVERSED)\b/i.test(line)) continue;

    const dm = line.match(DATE_FINDER_RE);
    const parsedDate = dm ? parseStatementDate(dm[1]) : null;
    if (parsedDate && line === dm![0]) {
      pendingDate = dm![1];
      continue;
    }

    const useDateRaw = parsedDate ? dm![1] : pendingDate;
    if (!useDateRaw) continue;

    const am = line.match(AMT_FINDER_RE);
    if (!am) continue;

    const rawAmt = (am[1] || am[2] || '').replace(/[^\d.]/g, '');
    if (!rawAmt || parseFloat(rawAmt) <= 0) continue;

    const isCredit =
      /\b(CREDIT|CR|RECEIVED\s+FROM|REFUND|CASHBACK)\b/i.test(line) ||
      (am[0] || '').trim().startsWith('+');
    const explicitType: 'debit' | 'credit' = isCredit ? 'credit' : 'debit';

    let vendor = line
      .replace(DATE_FINDER_RE, '')
      .replace(AMT_FINDER_RE, '')
      .replace(/\b(DEBIT|CREDIT|DR|CR|SUCCESS|COMPLETED|SETTLED|UPI|PAID\s+TO|RECEIVED\s+FROM|SENT\s+TO|TRANSFER\s+TO)\b/gi, '')
      .replace(/\b\d{1,2}:\d{2}(?:\s*(?:am|pm))?\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!vendor || vendor.length < 2) vendor = explicitType === 'credit' ? 'UPI Credit' : 'UPI Payment';

    rawRows.push({
      name: vendor,
      bank: sourceApp,
      amount: rawAmt,
      date: useDateRaw,
      status: 'SUCCESS',
      rawLine: line,
      explicitType,
    });
    pendingDate = '';
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    sourceApp,
    pageCount,
  });
}

/**
 * Parse pre-extracted PDF text items (with x/y coordinates) into a statement result.
 * Exported separately so coordinate-based table reconstruction is directly unit-testable.
 */
export function parsePositionedPdfPages(
  pages: PositionedTextItem[][],
  existingExpenses: Expense[] = []
): PdfStatementParseResult {
  const app = detectStatementApp(pages);
  if (app === 'Google Pay') {
    return parseGooglePayPositionedPages(pages, existingExpenses);
  }
  if (app === 'POP UPI') {
    return parsePopUpiPositionedPages(pages, existingExpenses);
  }
  if (app === 'PhonePe') {
    const joinedText = pages
      .map((items) =>
        groupItemsIntoVisualRows(items)
          .map((row) => row.map((i) => i.str.trim()).filter(Boolean).join(' '))
          .join('\n')
      )
      .join('\n');
    return parsePhonePeText(joinedText, existingExpenses, pages.length);
  }
  if (app === 'Paytm') {
    const joinedText = pages
      .map((items) =>
        groupItemsIntoVisualRows(items)
          .map((row) => row.map((i) => i.str.trim()).filter(Boolean).join(' '))
          .join('\n')
      )
      .join('\n');
    return parseGenericUpiText(joinedText, existingExpenses, pages.length, 'Paytm');
  }
  let columnBounds: ColumnBounds | null = null;
  let dateRangeLabel: string | undefined;
  const rawRows: RawStatementRow[] = [];
  const fallbackLines: string[] = [];

  for (const items of pages) {
    const visualRows = groupItemsIntoVisualRows(items);

    for (const rowItems of visualRows) {
      const joined = rowItems.map((i) => i.str.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (!joined) continue;
      fallbackLines.push(joined);

      if (
        !dateRangeLabel &&
        /^\d{1,2}\s+[A-Za-z]+\s+\d{4}\s+to\s+\d{1,2}\s+[A-Za-z]+\s+\d{4}$/i.test(joined)
      ) {
        dateRangeLabel = joined;
        continue;
      }

      if (/^powered by/i.test(joined) || /^transaction history$/i.test(joined)) {
        continue;
      }

      const detectedBounds = detectColumnBounds(rowItems);
      if (detectedBounds) {
        columnBounds = detectedBounds;
        continue;
      }

      if (columnBounds) {
        const sliced = sliceRowByBounds(rowItems, columnBounds);
        // Handle wrapped multi-line Name/Bank cells
        if (!sliced.amount && !sliced.date && !sliced.status) {
          const prev = rawRows[rawRows.length - 1];
          if (prev && sliced.name && !/^powered by/i.test(sliced.name)) {
            prev.name = `${prev.name} ${sliced.name}`.replace(/\s+/g, ' ').trim();
            if (sliced.bank) {
              prev.bank = `${prev.bank} ${sliced.bank}`.replace(/\s+/g, ' ').trim();
            }
            prev.rawLine = `${prev.rawLine} ${sliced.rawLine}`.trim();
          }
          continue;
        }

        if (sliced.name && sliced.amount && sliced.date && sliced.status) {
          rawRows.push({
            name: sliced.name,
            bank: sliced.bank,
            amount: sliced.amount,
            date: sliced.date,
            status: sliced.status.toUpperCase(),
            rawLine: sliced.rawLine,
          });
          continue;
        }
      }

      // Fallback regex parse if column bounds weren't detected yet
      const lineParsed = parseSuperMoneyLine(joined);
      if (lineParsed) {
        rawRows.push(lineParsed);
      }
    }
  }

  if (rawRows.length === 0 && fallbackLines.length > 0) {
    const fallbackText = fallbackLines.join('\n');
    const smRes = parseSuperMoneyText(fallbackText, existingExpenses, pages.length);
    if (smRes.transactions.length > 0) return smRes;

    const ppRes = parsePhonePeText(fallbackText, existingExpenses, pages.length);
    if (ppRes.transactions.length > 0) return ppRes;

    const genRes = parseGenericUpiText(fallbackText, existingExpenses, pages.length, 'UPI Statement');
    if (genRes.transactions.length > 0) return genRes;
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    dateRangeLabel,
    pageCount: pages.length,
  });
}

function hasGarbledText(pages: PositionedTextItem[][]): boolean {
  for (const page of pages) {
    for (const item of page) {
      if (item.str.includes('\uFFFD')) return true;
    }
  }
  return false;
}

/**
 * Parse OCR-extracted text from a POP UPI statement (used when the PDF embeds
 * a custom font without a valid ToUnicode CMap for digits).
 */
export function parsePopUpiOcrText(
  text: string,
  existingExpenses: Expense[] = [],
  pageCount = 1
): PdfStatementParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  let dateRangeLabel: string | undefined;
  const rawRows: RawStatementRow[] = [];

  for (const line of lines) {
    const rangeMatch = line.match(/^Date\s+Range:\s*(.+)$/i);
    if (rangeMatch && !dateRangeLabel) {
      dateRangeLabel = rangeMatch[1].trim();
      continue;
    }

    // Match: DD/MM/YYYY HH:MM <middle> <amount> (send|receive) (success|failed|...) [<remarks>]
    const rowMatch = line.match(
      /^(\d{1,2}\/\d{1,2}\/\d{4})\s+\d{1,2}:\d{2}\s+(.+?)\s+(?:[₹Rs.]*\s*)([\d,]+(?:\.\d{1,2})?)\s+(send|receive)\s+(success|failed|failure|pending|declined|cancelled|reversed|completed)(?:\s+(.*))?$/i
    );
    if (!rowMatch) continue;

    const date = rowMatch[1];
    const middle = rowMatch[2].trim();
    const amount = rowMatch[3].replace(/,/g, '');
    const typeStr = rowMatch[4].toLowerCase();
    const status = rowMatch[5].toUpperCase();
    const remarks = (rowMatch[6] || '').trim();

    const explicitType: 'debit' | 'credit' = typeStr === 'receive' ? 'credit' : 'debit';

    // Middle contains: <payerVpa> <payeeVpa> <payeeName>
    // VPAs are single tokens containing '@'
    const tokens = middle.split(/\s+/);
    const vpaIndices: number[] = [];
    tokens.forEach((t, i) => {
      if (t.includes('@')) vpaIndices.push(i);
    });

    let payerVpa = '';
    let payeeVpa = '';
    let payeeName = '';

    if (vpaIndices.length >= 2) {
      payerVpa = tokens[vpaIndices[0]];
      payeeVpa = tokens[vpaIndices[1]];
      payeeName = tokens.slice(vpaIndices[1] + 1).join(' ').trim();
    } else if (vpaIndices.length === 1) {
      payerVpa = tokens[vpaIndices[0]];
      payeeName = tokens.slice(vpaIndices[0] + 1).join(' ').trim();
    } else {
      payeeName = middle;
    }

    let vendor = payeeName;
    if (!vendor || vendor === '-') {
      vendor = explicitType === 'credit' ? payerVpa || remarks : payeeVpa || remarks;
    }

    if (vendor) {
      rawRows.push({
        name: vendor,
        bank: 'POP UPI',
        amount,
        date,
        status,
        rawLine: line,
        explicitType,
      });
    }
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    sourceApp: 'POP UPI',
    dateRangeLabel,
    pageCount,
  });
}

/**
 * Parse a UPI Transaction History PDF file (super.money, Google Pay, or POP UPI) completely offline via pdfjs-dist.
 */
export async function parseStatementPdfFile(
  file: File,
  existingExpenses: Expense[] = []
): Promise<PdfStatementParseResult> {
  const buffer = await file.arrayBuffer();
  const pdfjs = await import('pdfjs-dist');
  try {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  } catch {
    // Fallback to pdf.js fake-worker mode if module worker URL cannot be loaded (e.g. Capacitor WebView)
  }

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pages: PositionedTextItem[][] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const items: PositionedTextItem[] = [];
    for (const rawItem of content.items) {
      if ('str' in rawItem && rawItem.str.trim()) {
        items.push({
          str: rawItem.str,
          x: rawItem.transform[4],
          y: rawItem.transform[5],
          width: rawItem.width || 0,
        });
      }
    }
    pages.push(items);
  }

  const result = parsePositionedPdfPages(pages, existingExpenses);

  // Fallback to offline canvas OCR when the PDF embeds custom fonts without ToUnicode CMaps (e.g. POP UPI)
  if (result.transactions.length === 0 && hasGarbledText(pages) && typeof document !== 'undefined') {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    try {
      const ocrPages: string[] = [];
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const { data } = await worker.recognize(canvas);
        if (data?.text) {
          ocrPages.push(data.text);
        }
      }
      if (ocrPages.length > 0) {
        const ocrJoined = ocrPages.join('\n');
        const popRes = parsePopUpiOcrText(ocrJoined, existingExpenses, pdf.numPages);
        if (popRes.transactions.length > 0) return popRes;

        const phonePeRes = parsePhonePeText(ocrJoined, existingExpenses, pdf.numPages);
        if (phonePeRes.transactions.length > 0) return phonePeRes;

        const genRes = parseGenericUpiText(ocrJoined, existingExpenses, pdf.numPages, 'UPI Statement');
        if (genRes.transactions.length > 0) return genRes;
      }
    } finally {
      await worker.terminate();
    }
  }

  return result;
}

/** @deprecated Use parseStatementPdfFile instead. */
export const parseSuperMoneyPdfFile = parseStatementPdfFile;
