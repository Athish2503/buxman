import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { isHeavyStorageKey, sqliteStorage } from '@/lib/sqlite-storage';

/**
 * Robust mobile-first storage engine that combines the speed of synchronous
 * localStorage with SQLite (for heavy/relational data) and Capacitor Preferences
 * (for lightweight settings/theme).
 */
export const storageEngine = {
  /**
   * Called once at app startup. Hydrates SQLite heavy data and native Preferences
   * into memory (localStorage) so the app can run synchronously without async
   * loading states on every view. Also performs a one-time migration of heavy
   * keys from Preferences to SQLite on native platforms.
   */
  async init(): Promise<void> {
    try {
      const isNative = Capacitor.isNativePlatform();
      const sqliteReady = isNative ? await sqliteStorage.init() : false;

      // 1. Hydrate heavy data from SQLite into memory
      const sqliteKeys = new Set<string>();
      if (sqliteReady) {
        const heavyEntries = await sqliteStorage.getAllHeavyEntries();
        for (const { key, value } of heavyEntries) {
          localStorage.setItem(key, value);
          sqliteKeys.add(key);
        }
      }

      // 2. Hydrate Preferences (and migrate any legacy heavy keys to SQLite)
      const { keys } = await Preferences.keys();
      for (const key of keys) {
        if (key.startsWith('reimburse_') || key.startsWith('pixel_') || isHeavyStorageKey(key)) {
          const { value } = await Preferences.get({ key });
          if (!value) continue;

          if (sqliteReady && isHeavyStorageKey(key)) {
            if (!sqliteKeys.has(key)) {
              await sqliteStorage.setHeavyEntry(key, value);
              localStorage.setItem(key, value);
            }
            // Remove migrated heavy key from Preferences to keep it lightweight
            await Preferences.remove({ key });
          } else {
            localStorage.setItem(key, value);
          }
        }
      }

      console.log(
        `[Storage Engine] Hydrated (${sqliteReady ? 'SQLite + Preferences' : 'Preferences/Web'}).`
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('storage-hydrated'));
      }
    } catch (e) {
      console.error('[Storage Engine] Failed to sync native storage:', e);
    }
  },

  /**
   * Replaces localStorage.setItem.
   * Writes to memory immediately for fast UI, then persists asynchronously to
   * SQLite (for heavy/relational keys) or Capacitor Preferences (for settings/theme).
   */
  async set(key: string, value: string): Promise<void> {
    localStorage.setItem(key, value);
    try {
      if (Capacitor.isNativePlatform() && isHeavyStorageKey(key)) {
        await sqliteStorage.setHeavyEntry(key, value);
      } else {
        await Preferences.set({ key, value });
      }
    } catch (e) {
      console.error(`[Storage Engine] Failed to persist key ${key}:`, e);
    }
  },

  /**
   * Replaces localStorage.removeItem.
   */
  remove(key: string): void {
    localStorage.removeItem(key);
    if (Capacitor.isNativePlatform() && isHeavyStorageKey(key)) {
      sqliteStorage.removeHeavyEntry(key).catch((e) =>
        console.error(`[Storage Engine] Failed to remove SQLite key ${key}:`, e)
      );
    } else {
      Preferences.remove({ key }).catch((e) =>
        console.error(`[Storage Engine] Failed to remove key ${key}:`, e)
      );
    }
  },

  /**
   * Completely wipes all application data.
   */
  async clearAll(): Promise<void> {
    localStorage.clear();
    await Preferences.clear();
    if (Capacitor.isNativePlatform()) {
      await sqliteStorage.clearAll();
    }
  },
};
