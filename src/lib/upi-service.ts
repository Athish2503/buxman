import { haptics } from './haptics';
import { toast } from '@/lib/toast';

export interface UpiPaymentDetails {
  payeeVpa: string;
  payeeName: string;
  amount: number;
  transactionNote?: string;
  currency?: string;
}

export interface PaymentAppOption {
  id: string;
  name: string;
  shortName: string;
  description: string;
  badge?: string;
  androidPackage?: string;
  schemePrefix?: string;
  gradient: string;
  borderClass: string;
  accentColor: string;
  iconType: 'gpay' | 'phonepe' | 'paytm' | 'cred' | 'bhim' | 'all';
}

export const SUPPORTED_PAYMENT_APPS: PaymentAppOption[] = [
  {
    id: 'system_chooser',
    name: 'Any UPI App (Chooser)',
    shortName: 'System Chooser',
    description: 'Pops up installed UPI apps on your phone',
    badge: 'Recommended',
    gradient: 'from-emerald-500/20 via-teal-500/10 to-transparent',
    borderClass: 'border-emerald-500/40 hover:border-emerald-400',
    accentColor: '#10b981',
    iconType: 'all',
  },
  {
    id: 'gpay',
    name: 'Google Pay',
    shortName: 'GPay',
    description: 'Fast pay with Google Pay',
    androidPackage: 'com.google.android.apps.nbu.paisa.user',
    schemePrefix: 'gpay://upi/pay?',
    gradient: 'from-blue-500/15 via-emerald-500/10 to-amber-500/10',
    borderClass: 'border-blue-500/30 hover:border-blue-400',
    accentColor: '#4285f4',
    iconType: 'gpay',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    shortName: 'PhonePe',
    description: 'Pay directly via PhonePe UPI',
    androidPackage: 'com.phonepe.app',
    schemePrefix: 'phonepe://pay?',
    gradient: 'from-purple-600/20 via-indigo-500/10 to-transparent',
    borderClass: 'border-purple-500/30 hover:border-purple-400',
    accentColor: '#6739b7',
    iconType: 'phonepe',
  },
  {
    id: 'paytm',
    name: 'Paytm UPI',
    shortName: 'Paytm',
    description: 'Instant settlement via Paytm UPI',
    androidPackage: 'net.one97.paytm',
    schemePrefix: 'paytmmp://pay?',
    gradient: 'from-sky-500/20 via-cyan-500/10 to-transparent',
    borderClass: 'border-sky-500/30 hover:border-sky-400',
    accentColor: '#00baf2',
    iconType: 'paytm',
  },
  {
    id: 'cred',
    name: 'CRED UPI',
    shortName: 'CRED',
    description: 'Pay via CRED with rewards',
    androidPackage: 'com.dreamplug.androidapp',
    schemePrefix: 'cred://upi/pay?',
    gradient: 'from-zinc-700/30 via-zinc-800/20 to-transparent',
    borderClass: 'border-zinc-500/30 hover:border-zinc-300',
    accentColor: '#f4f4f5',
    iconType: 'cred',
  },
  {
    id: 'bhim',
    name: 'BHIM UPI',
    shortName: 'BHIM',
    description: 'Official NPCI BHIM app',
    androidPackage: 'in.org.npci.upiapp',
    gradient: 'from-orange-500/20 via-green-500/10 to-transparent',
    borderClass: 'border-orange-500/30 hover:border-orange-400',
    accentColor: '#f97316',
    iconType: 'bhim',
  },
];

/**
 * Builds the canonical upi:// URI with all parameters properly encoded
 */
export function buildUpiUri(details: UpiPaymentDetails, customPrefix?: string): string {
  const vpa = details.payeeVpa.trim();
  const name = details.payeeName.trim() || 'Payee';
  const amountStr = details.amount.toFixed(2);
  const currency = details.currency || 'INR';
  const rawNote = details.transactionNote || 'Split Settlement';
  // Sanitise note to alphanumeric and basic punctuation for UPI safety
  const cleanNote = rawNote.slice(0, 50).replace(/[^\w\s.,-]/g, '');

  const query = `pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(name)}&am=${amountStr}&cu=${currency}&tn=${encodeURIComponent(cleanNote)}`;

  if (customPrefix) {
    return `${customPrefix}${query}`;
  }

  return `upi://pay?${query}`;
}

/**
 * Executes payment launch across Native Android Bridge or browser deep linking
 */
export function executeUpiPayment(
  details: UpiPaymentDetails,
  app?: PaymentAppOption
): boolean {
  haptics.medium();
  const upiUrl = buildUpiUri(details);
  const targetPackage = app?.androidPackage;

  // 1. Native Android Bridge
  const nativeBridge = (window as unknown as { NativeBridge?: { launchUpiPayment: (url: string, pkg?: string | null) => boolean } })?.NativeBridge;
  if (nativeBridge?.launchUpiPayment) {
    try {
      const handled = nativeBridge.launchUpiPayment(upiUrl, targetPackage || null);
      if (handled) {
        toast.info(`Opening ${app ? app.shortName : 'UPI App'}...`);
        return true;
      }
    } catch (e) {
      console.warn('NativeBridge.launchUpiPayment error:', e);
    }
  }

  // 2. Browser / Capacitor Web fallback
  try {
    let launchUrl = upiUrl;
    if (app?.schemePrefix) {
      launchUrl = buildUpiUri(details, app.schemePrefix);
    }

    // Try navigating to custom scheme or standard upi://
    const link = document.createElement('a');
    link.href = launchUrl;
    link.target = '_self';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.info(`Redirecting to ${app ? app.shortName : 'UPI App'}...`);
    return true;
  } catch (err) {
    console.error('Failed to open UPI link in browser:', err);
    // Ultimate fallback: open in window or prompt copy
    window.location.href = upiUrl;
    return false;
  }
}
