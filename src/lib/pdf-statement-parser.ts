import type { Expense, ExpenseCategory } from '../types/expense';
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
  sourceApp: 'super.money';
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
 * Parse super.money / UPI date strings like "12 December 2026", "9 Dec 2026", or "12/12/2026".
 */
export function parseStatementDate(rawDate: string): string | null {
  const clean = rawDate.trim();

  // "12 December 2026" or "9 Dec 2026"
  const textMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textMatch) {
    const day = textMatch[1].padStart(2, '0');
    const month = MONTH_MAP[textMatch[2].toLowerCase()];
    const year = textMatch[3];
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
  meta?: { dateRangeLabel?: string; pageCount?: number }
): PdfStatementParseResult {
  const transactions: ParsedStatementRow[] = [];
  let skippedFailedCount = 0;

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

    const bankLabel = formatBankLabel(row.bank);
    const dup = findStatementDuplicate(
      {
        amount: parsedAmount.amount,
        date: isoDate,
        type: parsedAmount.type,
        vendor,
      },
      existingExpenses
    );

    const predictedCategory: ExpenseCategory =
      parsedAmount.type === 'credit'
        ? 'other'
        : localIntelligence.predictCategory(`${vendor} ${row.bank}`, parsedAmount.amount);

    transactions.push({
      id: `PDF_ROW_${idx}_${Math.random().toString(36).slice(2, 8)}`,
      vendor,
      bank: row.bank.trim(),
      bankLabel,
      amount: parsedAmount.amount,
      type: parsedAmount.type,
      date: isoDate,
      displayDate: row.date.trim(),
      status,
      category: predictedCategory,
      isReimbursement: false,
      isDuplicate: Boolean(dup),
      duplicateReason: dup ? `Matches ${dup.vendor} on ${dup.date.slice(0, 10)}` : undefined,
      selected: !dup,
      rawLine: row.rawLine,
    });
  });

  return {
    sourceApp: 'super.money',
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

/**
 * Parse pre-extracted PDF text items (with x/y coordinates) into a statement result.
 * Exported separately so coordinate-based table reconstruction is directly unit-testable.
 */
export function parsePositionedPdfPages(
  pages: PositionedTextItem[][],
  existingExpenses: Expense[] = []
): PdfStatementParseResult {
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
    return parseSuperMoneyText(fallbackLines.join('\n'), existingExpenses, pages.length);
  }

  return buildParsedStatementResult(rawRows, existingExpenses, {
    dateRangeLabel,
    pageCount: pages.length,
  });
}

/**
 * Parse a super.money Transaction History PDF file completely offline via pdfjs-dist.
 */
export async function parseSuperMoneyPdfFile(
  file: File,
  existingExpenses: Expense[] = []
): Promise<PdfStatementParseResult> {
  const buffer = await file.arrayBuffer();
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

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

  return parsePositionedPdfPages(pages, existingExpenses);
}
