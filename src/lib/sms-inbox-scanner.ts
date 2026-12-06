import { Capacitor } from '@capacitor/core';
import FinancialNotification from './financial-notifications';
import { storageService } from './storage';
import { useTransactionStore } from './useTransactionStore';
import { Expense } from '@/types/expense';
import { smsParser } from './sms-parser';
import { accountBalanceService } from './account-balance-service';

export interface ScannedExpenseItem {
  id: string;
  amount: number;
  merchant: string;
  date: string;
  rawText: string;
  type: string;
  isDuplicate: boolean;
  added: boolean;
}

export interface ScanResult {
  totalFound: number;
  loggedCount: number;
  skippedDuplicates: number;
  totalAmount: number;
  expenses: ScannedExpenseItem[];
}

export const smsInboxScanner = {
  /**
   * Returns the timestamp of the most recent recorded expense,
   * or a fallback timestamp (e.g. 7 days ago) if no expenses exist.
   */
  getLastExpenseDateTimestamp(): number {
    const expenses = storageService.getExpenses();
    if (expenses.length === 0) {
      // Default to 7 days ago
      return Date.now() - 7 * 24 * 60 * 60 * 1000;
    }

    // Sort by date descending
    const sorted = [...expenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const latestDate = new Date(sorted[0].date).getTime();
    return isNaN(latestDate) ? Date.now() - 7 * 24 * 60 * 60 * 1000 : latestDate;
  },

  /**
   * Calculates days elapsed since the last logged expense.
   */
  getDaysSinceLastExpense(): number {
    const lastTimestamp = this.getLastExpenseDateTimestamp();
    const diffMs = Date.now() - lastTimestamp;
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(1, days);
  },

  /**
   * Scans SMS inbox from startDate until now, cleans merchant names,
   * deduplicates against stored expenses, and logs/queues them.
   */
  async scanSmsInbox(options?: {
    startDateMs?: number;
    daysBack?: number;
    mode?: 'auto-log' | 'queue';
  }): Promise<ScanResult> {
    const mode = options?.mode || 'auto-log';
    let startMs = options?.startDateMs;

    if (!startMs && options?.daysBack) {
      startMs = Date.now() - options.daysBack * 24 * 60 * 60 * 1000;
    }

    if (!startMs) {
      startMs = this.getLastExpenseDateTimestamp();
    }

    let rawDetected: Array<{
      amount: number;
      merchant: string;
      source: string;
      type: string;
      confidence: number;
      rawText: string;
      timestamp: number;
      transactionId: string;
      account?: string;
    }> = [];

    if (Capacitor.isNativePlatform()) {
      try {
        const res = await FinancialNotification.scanSmsInbox({ startDate: startMs });
        rawDetected = res.transactions || [];
      } catch (e) {
        console.error('Failed querying native SMS inbox', e);
        throw e;
      }
    } else {
      // Browser simulator for testing and web environment
      rawDetected = this.simulateBrowserInboxScan(startMs);
    }

    const existingExpenses = storageService.getExpenses();
    const pendingTransactions = useTransactionStore.getState().transactions;

    const allScannedItems: ScannedExpenseItem[] = [];
    let loggedCount = 0;
    let skippedDuplicates = 0;
    let totalAmount = 0;

    for (const item of rawDetected) {
      const itemDateStr = new Date(item.timestamp || Date.now()).toISOString().split('T')[0];
      const normMerchant = (item.merchant || 'UNKNOWN MERCHANT').toUpperCase().trim();
      const itemId = item.transactionId || 'SMS_' + Math.random().toString(36).substring(2, 11);

      // Record latest available balance even if transaction is a duplicate
      if (item.rawText) {
        accountBalanceService.recordFromText(
          item.rawText,
          item.source,
          item.account,
          item.timestamp
        );
      }

      // Accurate Deduplication check 1: Check existing stored expenses
      const isDuplicateInStorage = existingExpenses.some(e => {
        const sameAmount = Math.abs(e.amount - item.amount) < 0.5;
        const normExpVendor = e.vendor.toUpperCase().trim();
        const sameVendor = normExpVendor === normMerchant || normExpVendor.includes(normMerchant) || normMerchant.includes(normExpVendor);
        const sameDate = e.date === itemDateStr;
        return sameAmount && sameVendor && sameDate;
      });

      // Deduplication check 2: Check pending queue
      const isDuplicateInPending = pendingTransactions.some(p => {
        const sameAmount = Math.abs(p.amount - item.amount) < 0.5;
        const sameMerchant = p.merchant.toUpperCase().trim() === normMerchant;
        return sameAmount && sameMerchant;
      });

      const isDuplicate = isDuplicateInStorage || isDuplicateInPending;

      if (isDuplicate) {
        skippedDuplicates++;
        allScannedItems.push({
          id: itemId,
          amount: item.amount,
          merchant: item.merchant || 'Unknown Merchant',
          date: itemDateStr,
          rawText: item.rawText,
          type: item.type || 'debit',
          isDuplicate: true,
          added: false,
        });
        continue;
      }

      // Valid new transaction found!
      if (mode === 'auto-log') {
        const expenseObj: Expense = {
          id: itemId,
          amount: item.amount,
          vendor: item.merchant || 'Unknown Merchant',
          category: 'Personal',
          date: itemDateStr,
          currency: 'INR',
          description: item.rawText || 'Auto-synced from SMS inbox',
          status: 'approved',
          isReimbursement: false,
          type: (item.type as any) || 'debit',
          createdAt: new Date(item.timestamp || Date.now()).toISOString(),
          updatedAt: new Date().toISOString(),
        } as any;

        storageService.addExpense(expenseObj);
        loggedCount++;
        totalAmount += item.amount;
      } else {
        // Queue mode
        useTransactionStore.getState().addTransaction({
          amount: item.amount,
          merchant: item.merchant,
          type: (item.type as any) || 'debit',
          appName: item.source || 'SMS Inbox',
          timestamp: item.timestamp || Date.now(),
          rawText: item.rawText,
          reference: item.transactionId,
        });
        loggedCount++;
        totalAmount += item.amount;
      }

      allScannedItems.push({
        id: itemId,
        amount: item.amount,
        merchant: item.merchant || 'Unknown Merchant',
        date: itemDateStr,
        rawText: item.rawText,
        type: item.type || 'debit',
        isDuplicate: false,
        added: true,
      });
    }

    if (loggedCount > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('expenses-updated'));
    }

    return {
      totalFound: rawDetected.length,
      loggedCount,
      skippedDuplicates,
      totalAmount,
      expenses: allScannedItems,
    };
  },

  /**
   * Browser simulator for demo/testing when running outside native Android
   */
  simulateBrowserInboxScan(startDateMs: number): Array<any> {
    const samples = [
      {
        body: "Rs.450.00 debited from A/c **1234 on " + new Date().toLocaleDateString('en-GB') + " via UPI to VPA zomato@icici (Avl Bal: Rs.12,450.00). Ref: 987654321",
        sender: "VM-HDFCBK"
      },
      {
        body: "Your A/c XX4321 debited for Rs 1200.00 on " + new Date().toLocaleDateString('en-GB') + ". Info: POS 54321 STARBUCKS BANGALORE IN",
        sender: "AD-ICICIB"
      },
      {
        body: "INR 350.00 spent on your SBI Card ending 9988 at SWIGGY INSTAMART on " + new Date().toLocaleDateString('en-GB'),
        sender: "VK-SBICRD"
      }
    ];

    const result = [];
    for (const sample of samples) {
      const parsed = smsParser.parse(sample.body);
      if (parsed) {
        result.push({
          amount: parsed.amount,
          merchant: parsed.vendor,
          source: sample.sender,
          type: 'debit',
          confidence: 90,
          rawText: sample.body,
          timestamp: Date.now() - Math.floor(Math.random() * 86400000),
          transactionId: 'SIM_' + Math.random().toString(36).substring(2, 9),
        });
      }
    }
    return result;
  }
};
