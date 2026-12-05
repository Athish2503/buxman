/**
 * Shared vendor name cleanup, alias unification, and data-quality checks.
 * Used at both SMS parse time and PDF/UI render time.
 */

const PRESERVED_ACRONYMS = new Set([
  'PVR', 'INOX', 'UPI', 'ATM', 'IOB', 'HDFC', 'SBI', 'ICICI', 'AXIS',
  'HPCL', 'BPCL', 'IOCL', 'IRCTC', 'KFC', 'BB', 'DMART', 'EMI', 'POS',
]);

/**
 * Canonical vendor alias map (keys are lowercase, punctuation-stripped).
 */
const VENDOR_ALIASES: Record<string, string> = {
  'velan stor': 'Velan Store',
  'velan store': 'Velan Store',
  'velan stores': 'Velan Store',
  'vasantham': 'Vasantham Supermarket',
  'vasantham super market': 'Vasantham Supermarket',
  'vasantham supermarket': 'Vasantham Supermarket',
  'vasantham supermart': 'Vasantham Supermarket',
  'pvr': 'PVR INOX',
  'inox': 'PVR INOX',
  'pvr inox': 'PVR INOX',
  'pvr cinemas': 'PVR INOX',
  'swiggy': 'Swiggy',
  'swiggy instamart': 'Swiggy Instamart',
  'instamart': 'Swiggy Instamart',
  'zomato': 'Zomato',
  'blinkit': 'Blinkit',
  'zepto': 'Zepto',
  'bigbasket': 'BigBasket',
  'big basket': 'BigBasket',
  'dmart': 'DMart',
  'd mart': 'DMart',
  'amazon': 'Amazon',
  'amazon pay': 'Amazon',
  'amazon in': 'Amazon',
  'flipkart': 'Flipkart',
  'uber': 'Uber',
  'uber india': 'Uber',
  'ola': 'Ola',
  'ola cabs': 'Ola',
  'rapido': 'Rapido',
  'irctc': 'IRCTC',
  'indigo': 'IndiGo',
  'apollo': 'Apollo Pharmacy',
  'apollo pharmacy': 'Apollo Pharmacy',
  'jio': 'Jio',
  'airtel': 'Airtel',
  'starbucks': 'Starbucks',
  'third wave': 'Third Wave Coffee',
  'blue tokai': 'Blue Tokai',
  'dominos': "Domino's",
  'mcdonalds': "McDonald's",
  'kfc': 'KFC',
  'haldiram': 'Haldiram',
  'haldirams': 'Haldiram',
  'decathlon': 'Decathlon',
  'bookmyshow': 'BookMyShow',
  'netflix': 'Netflix',
  'spotify': 'Spotify',
};

const BANK_ALERT_PATTERNS = [
  /\byour\s+bank\b/i,
  /\bimmediately\b/i,
  /\bif\s+not\s+(?:done|you|authorized|authorised)\b/i,
  /\breport\s+(?:to|at)\b/i,
  /\bsms\s+block\b/i,
  /\bhelpline\b/i,
  /\bcustomer\s+care\b/i,
  /\bunknown\s+merchant\b/i,
];

/**
 * Strips raw SMS artifacts like "FOR RS. 100.00", "FOR INR 50", trailing bank codes, etc.
 */
export function stripSmsNoiseFromVendor(raw: string): string {
  if (!raw) return '';
  let s = raw.trim();

  // Strip VPA / UPI ID prefixes
  s = s.replace(/^(?:vpa|upi\s+id)\s+/i, '');

  // Strip "FOR RS. 100.00", "FOR INR 100", "FOR ₹100.00", "FOR RE. 50"
  s = s.replace(/\s+\bfor\s+(?:rs\.?|inr|re\.?|rupees?|₹)\s*[\d,]*\.?\d*.*$/i, '');

  // Strip trailing standalone amount like "RS. 100.00" or "INR 100"
  s = s.replace(/\s+\b(?:rs\.?|inr|re\.?|rupees?|₹)\s*[\d,]+\.?\d*$/i, '');

  // Strip trailing bank/ref noise
  s = s.replace(/\s+(?:ref|txn|upi|avl|bal)\b.*$/i, '');

  // Trim stray punctuation & collapse spaces
  s = s.replace(/^[\s.,\-_*#]+|[\s.,\-_*#]+$/g, '').replace(/\s+/g, ' ').trim();
  return s;
}

/**
 * Smart Title Case that preserves known acronyms and single-letter initials.
 */
export function toSmartTitleCase(input: string): string {
  if (!input) return '';
  return input
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      const upper = word.toUpperCase();
      if (PRESERVED_ACRONYMS.has(upper)) return upper;
      // Preserve VPA handles in lowercase
      if (word.includes('@')) return word.toLowerCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Cleans SMS artifacts, applies alias unification, and formats into clean Title Case.
 */
export function cleanAndNormalizeVendor(raw: string): string {
  const stripped = stripSmsNoiseFromVendor(raw);
  if (!stripped) return 'Unknown Merchant';

  const lookupKey = stripped
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (VENDOR_ALIASES[lookupKey]) {
    return VENDOR_ALIASES[lookupKey];
  }

  // Fuzzy prefix/containment check against known aliases (for truncated SMS names like "VELAN STOR")
  for (const [aliasKey, canonical] of Object.entries(VENDOR_ALIASES)) {
    if (aliasKey.length >= 6 && (lookupKey === aliasKey || lookupKey.startsWith(aliasKey + ' '))) {
      return canonical;
    }
  }

  return toSmartTitleCase(stripped);
}

/**
 * Assesses whether a vendor name looks low-confidence / questionable for pre-export review.
 */
export function assessVendorQuality(rawVendor: string): {
  suspicious: boolean;
  reason?: string;
} {
  if (!rawVendor || !rawVendor.trim()) {
    return { suspicious: true, reason: 'Missing vendor name' };
  }

  const trimmed = rawVendor.trim();

  if (BANK_ALERT_PATTERNS.some((re) => re.test(trimmed))) {
    return { suspicious: true, reason: 'Looks like bank alert/marketing text' };
  }

  if (/\bfor\s+(?:rs\.?|inr|₹)\s*[\d,]+/i.test(trimmed)) {
    return { suspicious: true, reason: 'Contains raw SMS amount text' };
  }

  const cleaned = cleanAndNormalizeVendor(trimmed);
  if (cleaned === 'Unknown Merchant' || cleaned.length < 3) {
    return { suspicious: true, reason: 'Unidentified or too short' };
  }

  // Flag likely OCR typos (e.g. "UEIR Honey" — 3+ consecutive vowels or unusual consonant-only tokens)
  const tokens = cleaned.split(/\s+/);
  for (const t of tokens) {
    const alpha = t.replace(/[^a-zA-Z]/g, '');
    if (alpha.length >= 3 && /[aeiouy]{3,}/i.test(alpha) && !/^(?:beautiful|queue|quiet|sweet|food|good|book|cook|cool|pool|room|moon|noon|soon|look|took|wood|door|poor|floor|green|queen|three|agree|coffee|street|speed|cheese|please|receive|believe|receipt|groceries|utilities|service|account|amount|awesome|juice|fruit|cruise|studio|audio|video|radio|india|indian|apollo|google|yahoo|biryani|tandoori|sweets|bakery|supermarket|vasantham|velan|sureshkuma|prabhu|swiggy|zomato|amazon|flipkart|blinkit|zepto|instamart|bigbasket|dmart|starbucks|dominos|haldiram|decathlon|bookmyshow|netflix|spotify|indigo|airtel|honey|sugar)$/i.test(alpha)) {
      return { suspicious: true, reason: `Possible OCR typo ("${t}")` };
    }
  }

  return { suspicious: false };
}
