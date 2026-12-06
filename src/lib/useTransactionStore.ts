import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Transaction {
  id: string;
  amount: number;
  merchant: string;
  type: 'debit' | 'credit';
  appName: string;
  timestamp: number;
  rawText: string;
  reference?: string;
  category?: string;
  notes?: string;
  status: 'pending' | 'completed' | 'ignored';
}

interface TransactionState {
  transactions: Transaction[];
  addTransaction: (transaction: Omit<Transaction, 'id' | 'status'>) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  removeTransaction: (id: string) => void;
  clearTransactions: () => void;
}

export const useTransactionStore = create<TransactionState>()(
  persist(
    (set) => ({
      transactions: [],
      addTransaction: (tx) => set((state) => {
        // 1. Deduplicate against existing queued transactions (any status) by rawText OR same amount within 2 minutes
        const isDuplicateInQueue = state.transactions.some(
          (t) =>
            (t.rawText && tx.rawText && t.rawText === tx.rawText && Math.abs(t.timestamp - tx.timestamp) < 120_000) ||
            (Math.abs(t.amount - tx.amount) <= 1 && Math.abs(t.timestamp - tx.timestamp) < 120_000)
        );
        if (isDuplicateInQueue) return state;

        // 2. Deduplicate against already-saved expenses (e.g. persisted natively by Android Overlay)
        try {
          const rawExpenses = typeof localStorage !== 'undefined' ? localStorage.getItem('reimburse_expenses_v2') : null;
          if (rawExpenses) {
            const saved = JSON.parse(rawExpenses) as Array<{ amount?: number; createdAt?: string }>;
            const alreadySavedNatively = saved.some((e) => {
              if (typeof e.amount !== 'number' || Math.abs(e.amount - tx.amount) > 1) return false;
              const createdMs = e.createdAt ? new Date(e.createdAt).getTime() : 0;
              return !isNaN(createdMs) && Math.abs(tx.timestamp - createdMs) < 300_000;
            });
            if (alreadySavedNatively) {
              return state;
            }
          }
        } catch {
          // Ignore storage read errors
        }

        const newTx: Transaction = {
          ...tx,
          id: Math.random().toString(36).substring(2, 11),
          status: 'pending'
        };

        return {
          transactions: [newTx, ...state.transactions]
        };
      }),
      updateTransaction: (id, updates) => set((state) => ({
        transactions: state.transactions.map((t) => 
          t.id === id ? { ...t, ...updates } : t
        )
      })),
      removeTransaction: (id) => set((state) => ({
        transactions: state.transactions.filter((t) => t.id !== id)
      })),
      clearTransactions: () => set({ transactions: [] }),
    }),
    {
      name: 'buxman-transactions',
    }
  )
);
