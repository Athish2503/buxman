import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';

const DB_NAME = 'pixel_reimburse_db';
const DB_VERSION = 1;

/**
 * Keys that hold large or relational datasets (expenses, transactions, gym, media)
 * and should be persisted in SQLite rather than Capacitor Preferences.
 * Small key-value settings/theme remain in Preferences/localStorage.
 */
const HEAVY_KEY_PATTERNS = [
  'reimburse_expenses',
  'transaction-storage',
  'gym',
  'media',
];

export function isHeavyStorageKey(key: string): boolean {
  const lower = key.toLowerCase();
  return HEAVY_KEY_PATTERNS.some((pattern) => lower.includes(pattern));
}

class SqliteStorageService {
  private sqlite: SQLiteConnection | null = null;
  private db: SQLiteDBConnection | null = null;
  private initPromise: Promise<boolean> | null = null;

  async init(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }

    if (this.db) {
      return true;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        this.sqlite = new SQLiteConnection(CapacitorSQLite);
        const ret = await this.sqlite.checkConnectionsConsistency();
        const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;

        if (ret.result && isConn) {
          this.db = await this.sqlite.retrieveConnection(DB_NAME, false);
        } else {
          this.db = await this.sqlite.createConnection(
            DB_NAME,
            false,
            'no-encryption',
            DB_VERSION,
            false
          );
        }

        await this.db.open();

        await this.db.execute(`
          CREATE TABLE IF NOT EXISTS heavy_kv (
            key TEXT PRIMARY KEY NOT NULL,
            value TEXT NOT NULL,
            updated_at INTEGER NOT NULL
          );
          CREATE TABLE IF NOT EXISTS expenses (
            id TEXT PRIMARY KEY NOT NULL,
            amount REAL,
            merchant TEXT,
            category TEXT,
            status TEXT,
            date TEXT,
            updated_at TEXT,
            payload TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);
          CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
        `);

        console.log('[SQLite] Database initialized successfully.');
        return true;
      } catch (err) {
        console.error('[SQLite] Failed to initialize database:', err);
        this.db = null;
        this.initPromise = null;
        return false;
      }
    })();

    return this.initPromise;
  }

  async getAllHeavyEntries(): Promise<Array<{ key: string; value: string }>> {
    const ready = await this.init();
    if (!ready || !this.db) return [];

    try {
      const res = await this.db.query('SELECT key, value FROM heavy_kv;');
      return (res.values as Array<{ key: string; value: string }>) ?? [];
    } catch (err) {
      console.error('[SQLite] Failed to read heavy_kv:', err);
      return [];
    }
  }

  async setHeavyEntry(key: string, value: string): Promise<void> {
    const ready = await this.init();
    if (!ready || !this.db) return;

    try {
      const now = Date.now();
      await this.db.run(
        'INSERT OR REPLACE INTO heavy_kv (key, value, updated_at) VALUES (?, ?, ?);',
        [key, value, now]
      );

      if (key === 'reimburse_expenses_v2') {
        await this.syncExpensesTable(value);
      }
    } catch (err) {
      console.error(`[SQLite] Failed to write key ${key}:`, err);
    }
  }

  private async syncExpensesTable(rawJson: string): Promise<void> {
    if (!this.db) return;
    try {
      const expenses = JSON.parse(rawJson) as Array<Record<string, unknown>>;
      if (!Array.isArray(expenses)) return;

      const statements = [
        { statement: 'DELETE FROM expenses;', values: [] as unknown[] },
        ...expenses
          .filter((e) => typeof e?.id === 'string')
          .map((e) => ({
            statement:
              'INSERT OR REPLACE INTO expenses (id, amount, merchant, category, status, date, updated_at, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
            values: [
              e.id,
              typeof e.amount === 'number' ? e.amount : null,
              typeof e.merchant === 'string' ? e.merchant : null,
              typeof e.category === 'string' ? e.category : null,
              typeof e.status === 'string' ? e.status : null,
              typeof e.date === 'string' ? e.date : null,
              typeof e.updatedAt === 'string' ? e.updatedAt : null,
              JSON.stringify(e),
            ],
          })),
      ];

      await this.db.executeSet(statements);
    } catch (err) {
      console.error('[SQLite] Failed to sync expenses table:', err);
    }
  }

  async removeHeavyEntry(key: string): Promise<void> {
    const ready = await this.init();
    if (!ready || !this.db) return;

    try {
      await this.db.run('DELETE FROM heavy_kv WHERE key = ?;', [key]);
      if (key === 'reimburse_expenses_v2') {
        await this.db.execute('DELETE FROM expenses;');
      }
    } catch (err) {
      console.error(`[SQLite] Failed to remove key ${key}:`, err);
    }
  }

  async clearAll(): Promise<void> {
    const ready = await this.init();
    if (!ready || !this.db) return;

    try {
      await this.db.execute('DELETE FROM heavy_kv; DELETE FROM expenses;');
    } catch (err) {
      console.error('[SQLite] Failed to clear database:', err);
    }
  }
}

export const sqliteStorage = new SqliteStorageService();
