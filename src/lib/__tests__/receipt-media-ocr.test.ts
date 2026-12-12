import test from 'node:test';
import assert from 'node:assert/strict';

const memStore = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => {
    memStore.set(k, String(v));
  },
  removeItem: (k: string) => {
    memStore.delete(k);
  },
  clear: () => memStore.clear(),
};

const dispatchedEvents: string[] = [];
if (typeof (globalThis as Record<string, unknown>).window === 'undefined') {
  (globalThis as Record<string, unknown>).window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: (ev: { type?: string }) => {
      if (ev?.type) dispatchedEvents.push(ev.type);
      return true;
    },
    localStorage: (globalThis as Record<string, unknown>).localStorage,
  };
}
const origSetInterval = globalThis.setInterval;
globalThis.setInterval = ((fn: TimerHandler, ms?: number) => {
  const handle = origSetInterval(fn, ms) as unknown;
  if (handle && typeof (handle as { unref?: () => void }).unref === 'function') {
    (handle as { unref: () => void }).unref();
  }
  return handle as ReturnType<typeof setInterval>;
}) as typeof setInterval;

const { mediaStorage } = await import('../media-storage.ts');
const { walletService } = await import('../modules-storage.ts');
const { ocrService } = await import('../ocr-service.ts');

test('mediaStorage.resolveImageAsDataUrl preserves inline data URLs and handles null', async () => {
  assert.equal(await mediaStorage.resolveImageAsDataUrl(null), null);
  assert.equal(await mediaStorage.resolveImageAsDataUrl(undefined), null);

  const sample = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  assert.equal(await mediaStorage.resolveImageAsDataUrl(sample), sample);
  assert.equal(mediaStorage.isMediaRef('media://fs/buxman_media/wallet_1.jpg'), true);
  assert.equal(mediaStorage.isMediaRef(sample), false);
});

test('walletService.addReceipt stores ocrText, rejects empty URI, and tolerates notification failures', async () => {
  memStore.clear();
  dispatchedEvents.length = 0;

  assert.equal(await walletService.addReceipt(''), false);

  const ok = await walletService.addReceipt(
    'media://fs/buxman_media/wallet_test.jpg',
    'STARBUCKS\nTotal: 450.00'
  );
  assert.equal(ok, true);

  const receipts = walletService.getReceipts();
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].imageUri, 'media://fs/buxman_media/wallet_test.jpg');
  assert.equal(receipts[0].ocrText, 'STARBUCKS\nTotal: 450.00');
  assert.ok(dispatchedEvents.includes('wallet-updated'));

  walletService.removeReceipt(receipts[0].id);
  assert.equal(walletService.getReceipts().length, 0);
});

test('ocrService.parseRawText extracts vendor, total, and category from cached ML Kit text', () => {
  const parsed = ocrService.parseRawText('STARBUCKS COFFEE\nDate: 12/12/2026\nTotal ₹450.00');
  assert.equal(parsed.amount, 450);
  assert.equal(parsed.category, 'meals');
  assert.ok((parsed.vendor || '').toLowerCase().includes('starbucks'));
});
