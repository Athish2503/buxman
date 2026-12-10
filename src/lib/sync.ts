import { storageEngine } from './storage-engine';
import { settingsService } from './settings';
import { googleDriveService } from './google-drive';

const QUEUE_KEY = 'reimburse_sync_queue';

interface SyncAction {
  id: string;
  type: 'add' | 'update' | 'delete';
  payload: unknown;
  timestamp: string;
}

class SyncService {
  private queue: SyncAction[] = [];
  private isSyncing = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(QUEUE_KEY) : null;
      if (stored) this.queue = JSON.parse(stored);
    } catch {
      this.queue = [];
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.processQueue();
      });
    }
  }

  private saveQueue() {
    storageEngine.set(QUEUE_KEY, JSON.stringify(this.queue));
  }

  enqueue(type: SyncAction['type'], id: string, payload: unknown) {
    this.queue.push({
      id,
      type,
      payload,
      timestamp: new Date().toISOString(),
    });
    this.saveQueue();

    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.processQueue();
    }, 8000);
  }

  async processQueue() {
    if (this.isSyncing || this.queue.length === 0) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const settings = settingsService.get();
    if (!settings.googleDriveBackupEnabled) {
      return;
    }

    const token = await googleDriveService.getValidAccessToken();
    if (!token) {
      return;
    }

    this.isSyncing = true;
    try {
      const snapshotCount = this.queue.length;
      const ok = await googleDriveService.backup({ silent: true });
      if (ok) {
        this.queue = this.queue.slice(snapshotCount);
        this.saveQueue();
      }
    } catch (e) {
      console.error('[SyncService] Auto-backup sync failed:', e);
    } finally {
      this.isSyncing = false;
    }
  }

  getPendingCount() {
    return this.queue.length;
  }
}

export const syncService = new SyncService();
