import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';

const MEDIA_DIR = 'buxman_media';
const MEDIA_SCHEME = 'media://';
const IDB_NAME = 'buxman_media_db';
const IDB_STORE = 'media';

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(key: string, value: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve((req.result as string) || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function stripDataUrlPrefix(dataUrl: string): { mime: string; base64: string; ext: string } {
  const match = dataUrl.match(/^data:(image\/([a-zA-Z0-9+.-]+));base64,(.+)$/);
  if (!match) {
    return { mime: 'image/jpeg', base64: dataUrl, ext: 'jpg' };
  }
  const subtype = match[2].toLowerCase();
  const ext = subtype === 'jpeg' ? 'jpg' : subtype;
  return { mime: match[1], base64: match[3], ext };
}

function inferMimeFromPath(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to convert blob to data URL'));
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Mobile-first binary media storage:
 * - Native Android/iOS: writes to private app Directory.Data via @capacitor/filesystem
 * - Web fallback: writes to IndexedDB
 * Keeps localStorage/Preferences lightweight and avoids QuotaExceededError.
 */
export const mediaStorage = {
  isMediaRef(value?: string | null): boolean {
    return typeof value === 'string' && value.startsWith(MEDIA_SCHEME);
  },

  async saveImage(id: string, dataUrl: string): Promise<string> {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return dataUrl;
    }

    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const { ext, base64 } = stripDataUrlPrefix(dataUrl);
    const filename = `${safeId}.${ext}`;

    if (Capacitor.isNativePlatform()) {
      try {
        await Filesystem.mkdir({
          path: MEDIA_DIR,
          directory: Directory.Data,
          recursive: true,
        }).catch(() => {});

        const filePath = `${MEDIA_DIR}/${filename}`;
        await Filesystem.writeFile({
          path: filePath,
          data: base64,
          directory: Directory.Data,
        });
        return `${MEDIA_SCHEME}fs/${filePath}`;
      } catch (err) {
        console.warn('[mediaStorage] Filesystem write failed:', err);
        if (dataUrl.length <= 180_000) {
          return dataUrl;
        }
        throw err;
      }
    }

    try {
      await idbPut(safeId, dataUrl);
      return `${MEDIA_SCHEME}idb/${safeId}`;
    } catch (err) {
      console.warn('[mediaStorage] IndexedDB write failed:', err);
      if (dataUrl.length <= 180_000) {
        return dataUrl;
      }
      throw err;
    }
  },

  async resolveImage(refOrDataUrl?: string | null): Promise<string | null> {
    if (!refOrDataUrl) return null;
    if (!this.isMediaRef(refOrDataUrl)) return refOrDataUrl;

    if (refOrDataUrl.startsWith(`${MEDIA_SCHEME}fs/`)) {
      const filePath = refOrDataUrl.slice(`${MEDIA_SCHEME}fs/`.length);
      try {
        const uriResult = await Filesystem.getUri({
          path: filePath,
          directory: Directory.Data,
        });
        return Capacitor.convertFileSrc(uriResult.uri);
      } catch {
        return this.resolveImageAsDataUrl(refOrDataUrl);
      }
    }

    if (refOrDataUrl.startsWith(`${MEDIA_SCHEME}idb/`)) {
      const key = refOrDataUrl.slice(`${MEDIA_SCHEME}idb/`.length);
      try {
        return await idbGet(key);
      } catch (err) {
        console.error('[mediaStorage] Failed to resolve IDB media:', err);
        return null;
      }
    }

    return refOrDataUrl;
  },

  /**
   * Resolves a stored media:// reference (or URL) into a base64 data URL
   * suitable for OCR engines (ML Kit / Tesseract) and PDF embedding (jsPDF).
   */
  async resolveImageAsDataUrl(refOrDataUrl?: string | null): Promise<string | null> {
    if (!refOrDataUrl) return null;
    if (refOrDataUrl.startsWith('data:image/')) return refOrDataUrl;

    if (refOrDataUrl.startsWith(`${MEDIA_SCHEME}fs/`)) {
      const filePath = refOrDataUrl.slice(`${MEDIA_SCHEME}fs/`.length);
      try {
        const read = await Filesystem.readFile({
          path: filePath,
          directory: Directory.Data,
        });
        const dataStr = typeof read.data === 'string' ? read.data : await blobToDataUrl(read.data);
        if (!dataStr) return null;
        if (dataStr.startsWith('data:')) return dataStr;
        const mime = inferMimeFromPath(filePath);
        return `data:${mime};base64,${dataStr}`;
      } catch (err) {
        console.error('[mediaStorage] Failed to read native media as data URL:', err);
        return null;
      }
    }

    if (refOrDataUrl.startsWith(`${MEDIA_SCHEME}idb/`)) {
      const key = refOrDataUrl.slice(`${MEDIA_SCHEME}idb/`.length);
      try {
        return await idbGet(key);
      } catch (err) {
        console.error('[mediaStorage] Failed to read IDB media as data URL:', err);
        return null;
      }
    }

    if (
      typeof fetch !== 'undefined' &&
      (refOrDataUrl.startsWith('http://') ||
        refOrDataUrl.startsWith('https://') ||
        refOrDataUrl.startsWith('blob:') ||
        refOrDataUrl.startsWith('capacitor://'))
    ) {
      try {
        const res = await fetch(refOrDataUrl);
        if (!res.ok) return null;
        const blob = await res.blob();
        return await blobToDataUrl(blob);
      } catch (err) {
        console.error('[mediaStorage] Failed to fetch media as data URL:', err);
        return null;
      }
    }

    return refOrDataUrl;
  },

  async deleteImage(refOrDataUrl?: string | null): Promise<void> {
    if (!refOrDataUrl || !this.isMediaRef(refOrDataUrl)) return;
    if (refOrDataUrl.startsWith(`${MEDIA_SCHEME}fs/`)) {
      const filePath = refOrDataUrl.slice(`${MEDIA_SCHEME}fs/`.length);
      await Filesystem.deleteFile({ path: filePath, directory: Directory.Data }).catch(() => {});
    } else if (refOrDataUrl.startsWith(`${MEDIA_SCHEME}idb/`)) {
      const key = refOrDataUrl.slice(`${MEDIA_SCHEME}idb/`.length);
      await idbDelete(key).catch(() => {});
    }
  },
};
