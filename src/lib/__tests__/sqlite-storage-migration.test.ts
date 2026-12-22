import { describe, it, expect, beforeEach, vi } from 'vitest';

// In-memory simulated native stores for Android testing
const mockPreferencesStore = new Map<string, string>();
const mockSqliteKv = new Map<string, { key: string; value: string; updated_at: number }>();
const mockSqliteExpenses = new Map<string, Record<string, unknown>>();

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
  },
}));

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    keys: async () => ({ keys: Array.from(mockPreferencesStore.keys()) }),
    get: async ({ key }: { key: string }) => ({ value: mockPreferencesStore.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => {
      mockPreferencesStore.set(key, value);
    },
    remove: async ({ key }: { key: string }) => {
      mockPreferencesStore.delete(key);
    },
    clear: async () => {
      mockPreferencesStore.clear();
    },
  },
}));

vi.mock('@capacitor-community/sqlite', () => {
  const mockDb = {
    open: async () => {},
    execute: async (sql: string) => {
      if (sql.includes('DELETE FROM heavy_kv')) mockSqliteKv.clear();
      if (sql.includes('DELETE FROM expenses')) mockSqliteExpenses.clear();
    },
    query: async (sql: string) => {
      if (sql.includes('FROM heavy_kv')) {
        return { values: Array.from(mockSqliteKv.values()) };
      }
      return { values: [] };
    },
    run: async (sql: string, values: unknown[] = []) => {
      if (sql.startsWith('INSERT OR REPLACE INTO heavy_kv')) {
        const [key, value, updated_at] = values as [string, string, number];
        mockSqliteKv.set(key, { key, value, updated_at });
      } else if (sql.startsWith('DELETE FROM heavy_kv WHERE key = ?')) {
        const [key] = values as [string];
        mockSqliteKv.delete(key);
      }
    },
    executeSet: async (statements: Array<{ statement: string; values: unknown[] }>) => {
      for (const s of statements) {
        if (s.statement.startsWith('DELETE FROM expenses')) {
          mockSqliteExpenses.clear();
        } else if (s.statement.startsWith('INSERT OR REPLACE INTO expenses')) {
          const [id, amount, merchant, category, status, date, updated_at, payload] = s.values as [
            string,
            number | null,
            string | null,
            string | null,
            string | null,
            string | null,
            string | null,
            string,
          ];
          mockSqliteExpenses.set(id, { id, amount, merchant, category, status, date, updated_at, payload });
        }
      }
    },
  };

  class SQLiteConnection {
    checkConnectionsConsistency = async () => ({ result: true });
    isConnection = async () => ({ result: false });
    createConnection = async () => mockDb;
    retrieveConnection = async () => mockDb;
  }

  return {
    CapacitorSQLite: {},
    SQLiteConnection,
  };
});

// Minimal localStorage polyfill for Node test environment
const memoryLocalStorage = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => memoryLocalStorage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memoryLocalStorage.set(k, String(v));
      },
      removeItem: (k: string) => {
        memoryLocalStorage.delete(k);
      },
      clear: () => {
        memoryLocalStorage.clear();
      },
    },
    writable: true,
  });
}

import { storageEngine } from '../storage-engine';
import { isHeavyStorageKey } from '../sqlite-storage';
import { storageService } from '../storage';
import { dataMigrationService } from '../data-migration';
import type { Expense } from '@/types/expense';

describe('Native Android SQLite Storage & Migration', () => {
  beforeEach(async () => {
    memoryLocalStorage.clear();
    mockPreferencesStore.clear();
    mockSqliteKv.clear();
    mockSqliteExpenses.clear();
  });

  it('routes heavy keys to SQLite and lightweight keys to Preferences', async () => {
    expect(isHeavyStorageKey('reimburse_expenses_v2')).toBe(true);
    expect(isHeavyStorageKey('pixel_gym_exercises')).toBe(true);
    expect(isHeavyStorageKey('pixel_media_lists')).toBe(true);
    expect(isHeavyStorageKey('transaction-storage')).toBe(true);

    expect(isHeavyStorageKey('reimburse_settings_v2')).toBe(false);
    expect(isHeavyStorageKey('reimburse_theme')).toBe(false);

    await storageEngine.set('reimburse_settings_v2', JSON.stringify({ currency: 'INR' }));
    await storageEngine.set('pixel_gym_exercises', JSON.stringify([{ id: '1', name: 'Squat' }]));

    expect(mockPreferencesStore.has('reimburse_settings_v2')).toBe(true);
    expect(mockPreferencesStore.has('pixel_gym_exercises')).toBe(false);
    expect(mockSqliteKv.has('pixel_gym_exercises')).toBe(true);
  });

  it('migrates legacy heavy keys from Preferences to SQLite on init()', async () => {
    const legacyExpenses = [{ id: 'exp-1', amount: 250, merchant: 'Cafe', status: 'pending' }];
    mockPreferencesStore.set('reimburse_expenses_v2', JSON.stringify(legacyExpenses));
    mockPreferencesStore.set('reimburse_theme', 'dark');

    await storageEngine.init();

    // Heavy key moved to SQLite and removed from Preferences
    expect(mockSqliteKv.has('reimburse_expenses_v2')).toBe(true);
    expect(mockPreferencesStore.has('reimburse_expenses_v2')).toBe(false);

    // Lightweight key stays in Preferences
    expect(mockPreferencesStore.get('reimburse_theme')).toBe('dark');

    // Hydrated into localStorage for synchronous reads
    expect(localStorage.getItem('reimburse_expenses_v2')).toBe(JSON.stringify(legacyExpenses));
  });

  it('supports insert, update, and delete for expenses on Android SQLite', async () => {
    await storageEngine.init();

    const expense: Expense = {
      id: 'exp-100',
      amount: 499,
      merchant: 'Uber',
      category: 'Travel',
      date: '2026-12-22',
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as Expense;

    // Insert
    storageService.addExpense(expense);
    await new Promise((r) => setTimeout(r, 10));
    expect(storageService.getExpenses()).toHaveLength(1);
    expect(mockSqliteExpenses.has('exp-100')).toBe(true);

    // Update
    storageService.updateExpense({ ...expense, amount: 550, status: 'reimbursed' });
    await new Promise((r) => setTimeout(r, 10));
    expect(storageService.getExpenses()[0].amount).toBe(550);
    expect(mockSqliteExpenses.get('exp-100')?.amount).toBe(550);
    expect(mockSqliteExpenses.get('exp-100')?.status).toBe('reimbursed');

    // Delete
    storageService.deleteExpense('exp-100');
    await new Promise((r) => setTimeout(r, 10));
    expect(storageService.getExpenses()).toHaveLength(0);
    expect(mockSqliteExpenses.has('exp-100')).toBe(false);
  });

  it('exports and restores backup data through SQLite and Preferences', async () => {
    await storageEngine.init();

    await storageEngine.set('reimburse_expenses_v2', JSON.stringify([{ id: 'b1', amount: 120 }]));
    await storageEngine.set('pixel_gym_exercises', JSON.stringify([{ id: 'g1', name: 'Bench' }]));
    await storageEngine.set('reimburse_theme', 'light');

    const exported = dataMigrationService.exportAllData();
    expect(exported.expenses).toHaveLength(1);
    expect(exported.gymExercises).toHaveLength(1);
    expect(exported.theme).toBe('light');

    // Wipe everything
    await storageEngine.clearAll();
    expect(mockSqliteKv.size).toBe(0);
    expect(mockPreferencesStore.size).toBe(0);

    // Restore from backup
    const ok = await dataMigrationService.importData(JSON.stringify(exported), 'json');
    expect(ok).toBe(true);
    expect(mockSqliteKv.has('reimburse_expenses_v2')).toBe(true);
    expect(mockSqliteKv.has('pixel_gym_exercises')).toBe(true);
    expect(mockPreferencesStore.get('reimburse_theme')).toBe('light');
  });
});
