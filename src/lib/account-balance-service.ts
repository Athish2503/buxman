import { storageEngine } from './storage-engine';

const BALANCE_STORAGE_KEY = 'reimburse_account_balances_v1';

export interface AccountBalance {
  id: string;
  bankName: string;
  accountMask: string; // e.g. "••1234"
  balance: number;
  currency: string;
  lastUpdated: string; // ISO string
  sourceText?: string;
}

const KNOWN_BANKS = [
  'HDFC',
  'ICICI',
  'SBI',
  'AXIS',
  'KOTAK',
  'IDFC',
  'YES BANK',
  'INDUSIND',
  'BOB',
  'PNB',
  'CANARA',
  'UNION',
  'FEDERAL',
  'RBL',
  'STANDARD CHARTERED',
  'CITIBANK',
  'HSBC',
  'AMEX',
  'PAYTM',
  'AIRTEL',
  'JIO',
];

export function extractAccountBalanceFromText(
  rawText: string,
  fallbackBank?: string,
  fallbackAccount?: string
): { balance: number; bankName: string; accountMask: string } | null {
  if (!rawText) return null;

  // Match available balance phrases like:
  // "Avl Bal: Rs.14,500.00", "Available Balance is INR 2,340.50", "Bal: ₹1,200"
  const balRegex =
    /(?:avl|avail|available|net|total|clear|updated)?\s*bal(?:ance)?(?:\s*is)?\s*[:=-]?\s*(?:₹|rs\.?|inr|re\.?|rupees?)?\s*([\d,]+(?:\.\d{1,2})?)/i;
  const balMatch = rawText.match(balRegex);
  if (!balMatch || !balMatch[1]) return null;

  const balance = parseFloat(balMatch[1].replace(/,/g, ''));
  if (isNaN(balance) || balance < 0) return null;

  // Extract masked account digits (e.g. A/c **1234, XX2770, ending 4321)
  let digits = '';
  const accMatch =
    rawText.match(/(?:a\/c|acct|account|card)\s*(?:no\.?|number)?\s*(?:ending\s*(?:with|in)\s*)?[*xX]*(\d{3,4})/i) ||
    rawText.match(/[*xX]{2,}(\d{3,4})/);
  if (accMatch && accMatch[1]) {
    digits = accMatch[1];
  } else if (fallbackAccount) {
    const fb = fallbackAccount.match(/(\d{3,4})$/);
    if (fb) digits = fb[1];
  }
  const accountMask = digits ? `••${digits}` : 'Primary';

  // Extract bank name
  const upper = rawText.toUpperCase();
  const detectedBank = KNOWN_BANKS.find((b) => upper.includes(b));
  const bankName =
    detectedBank ||
    (fallbackBank && fallbackBank !== 'System' && fallbackBank !== 'SMS' ? fallbackBank : 'Bank');

  return { balance, bankName, accountMask };
}

export const accountBalanceService = {
  getAll(): AccountBalance[] {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(BALANCE_STORAGE_KEY) : null;
      const list: AccountBalance[] = raw ? JSON.parse(raw) : [];
      return list.sort(
        (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime()
      );
    } catch {
      return [];
    }
  },

  saveAll(list: AccountBalance[]): void {
    storageEngine.set(BALANCE_STORAGE_KEY, JSON.stringify(list));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('account-balances-updated'));
    }
  },

  recordFromText(
    rawText: string,
    fallbackBank?: string,
    fallbackAccount?: string,
    timestampMs?: number
  ): AccountBalance | null {
    const parsed = extractAccountBalanceFromText(rawText, fallbackBank, fallbackAccount);
    if (!parsed) return null;

    return this.upsert({
      bankName: parsed.bankName,
      accountMask: parsed.accountMask,
      balance: parsed.balance,
      currency: 'INR',
      lastUpdated: new Date(timestampMs || Date.now()).toISOString(),
      sourceText: rawText,
    });
  },

  upsert(entry: Omit<AccountBalance, 'id'> & { id?: string }): AccountBalance {
    const list = this.getAll();
    const id =
      entry.id ||
      `${entry.bankName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${entry.accountMask.replace(/[^a-zA-Z0-9]/g, '')}`;

    const record: AccountBalance = {
      ...entry,
      id,
      lastUpdated: entry.lastUpdated || new Date().toISOString(),
    };

    const idx = list.findIndex((a) => a.id === id);
    if (idx !== -1) {
      // Only overwrite if newer or manual edit (no sourceText)
      const existingTime = new Date(list[idx].lastUpdated).getTime();
      const nextTime = new Date(record.lastUpdated).getTime();
      if (!entry.sourceText || nextTime >= existingTime) {
        list[idx] = record;
      }
    } else {
      list.unshift(record);
    }

    this.saveAll(list);
    return record;
  },

  remove(id: string): void {
    const next = this.getAll().filter((a) => a.id !== id);
    this.saveAll(next);
  },
};
