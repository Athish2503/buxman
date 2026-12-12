import { registerPlugin } from '@capacitor/core';

export interface FinancialNotificationPlugin {
  checkFinancialPermissions(): Promise<{ notifications: boolean; overlay: boolean; sms?: boolean; isMiui?: boolean }>;
  checkSmsPermission(): Promise<{ granted: boolean }>;
  requestSmsPermission(): Promise<{ granted: boolean }>;
  openAppSettings(): Promise<{ success: boolean }>;
  scanSmsInbox(options: { startDate?: number }): Promise<{
    transactions: Array<{
      amount: number;
      merchant: string;
      source: string;
      type: string;
      confidence: number;
      rawText: string;
      timestamp: number;
      transactionId: string;
      account?: string;
    }>;
    count: number;
  }>;
  openNotificationSettings(): Promise<void>;
  openOverlaySettings(): Promise<void>;
  openMiuiPermissionSettings(): Promise<{ success: boolean }>;
  updateCategories(options: { categories: string[] }): Promise<void>;
  flushPendingQueue(): Promise<void>;
  requestIgnoreBatteryOptimizations(): Promise<void>;
  isIgnoringBatteryOptimizations(): Promise<{ isIgnoring: boolean }>;
  updateWidgets(): Promise<void>;
  scheduleReminder(options: { id: string; title: string; body: string; delaySeconds: number }): Promise<void>;
  cancelReminder(options: { id: string }): Promise<void>;
  setPrivacyScreen(options: { enabled: boolean }): Promise<void>;
  recognizeText(options: { imageBase64?: string; filePath?: string }): Promise<{ text: string }>;
  scanDocument(): Promise<{ dataUrl: string; mediaRef?: string; text: string }>;
  recognizeSpeech(options?: { prompt?: string; language?: string; preferOffline?: boolean }): Promise<{ text: string; matches: string[] }>;
  
  // Simulations
  simulateTransaction(options: { amount?: number; merchant?: string; appName?: string }): Promise<void>;
  simulateNotification(options: { title?: string; text?: string; packageName?: string }): Promise<void>;
  simulateSms(options: { sender?: string; body?: string }): Promise<void>;
  simulateGPayTransaction(options: { amount?: number; merchant?: string }): Promise<void>;
  forceOverlay(options: { amount?: number; merchant?: string; appName?: string }): Promise<void>;

  acknowledgeEvent(options: { id: string }): Promise<void>;
  getDiagnostics(): Promise<{ history: any[] }>;
  clearDiagnostics(): Promise<void>;

  addListener(eventName: 'transactionDetected', listenerFunc: (data: {
    eventId?: string;
    amount: number;
    merchant: string;
    source: string;
    appName: string;
    confidence: number;
    type: string;
    rawText: string;
    timestamp: number;
    reference?: string;
    transactionId?: string;
    normalizedText?: string;
    matchedKeywords?: string[];
    isPromotional?: boolean;
  }) => void): Promise<any>;
  
  addListener(eventName: 'overlayAction', listenerFunc: (data: {
    eventId?: string;
    action: 'save' | 'dismiss';
    amount: number;
    merchant: string;
    category?: string;
    notes?: string;
    type?: string;
    persistedNatively?: boolean;
    isReimbursement?: boolean;
  }) => void): Promise<any>;
}

const FinancialNotification = registerPlugin<FinancialNotificationPlugin>('FinancialNotification');

export default FinancialNotification;

export const syncCategoriesToNative = async (categories: string[]) => {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return;
    await FinancialNotification.updateCategories({ categories });
  } catch (e) {
    console.error('Failed to sync categories to native', e);
  }
};
