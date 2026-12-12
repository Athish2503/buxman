import { Capacitor } from '@capacitor/core';
import FinancialNotification from './financial-notifications';
import { localIntelligence } from './intelligence';
import { mediaStorage } from './media-storage';
import { format } from 'date-fns';

export interface ParsedOCRData {
  vendor?: string;
  amount?: number;
  date?: string;
  category?: string;
  taxAmount?: number;
  rawText: string;
}

export interface ParsedRestaurantDish {
  name: string;
  qty: number;
  price: number;
  unitPrice: number;
}

export interface ParsedRestaurantReceipt {
  restaurantName: string;
  visitDate: string;
  cuisine?: string;
  priceRange: 'budget' | 'mid' | 'premium' | 'luxury';
  address?: string;
  dishes: ParsedRestaurantDish[];
  totalAmount?: number;
  taxAmount?: number;
  rawText: string;
}

function parseCurrencyNumber(raw: string): number {
  const cleaned = raw.trim().replace(/[₹$]/g, '');
  // If both comma and dot exist (e.g. 1,331.00), commas are thousands separators
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return parseFloat(cleaned.replace(/,/g, ''));
  }
  // If comma is followed by exactly 2 digits at the end (European decimal e.g. 12,50)
  if (/^\d+,\d{2}$/.test(cleaned)) {
    return parseFloat(cleaned.replace(',', '.'));
  }
  // Otherwise strip commas as thousands separators (e.g. 1,200)
  return parseFloat(cleaned.replace(/,/g, ''));
}

export const ocrService = {
  /**
   * Launches native Android ML Kit Document Scanner (auto-crop, perspective fix, OCR).
   * Returns `{ cancelled: true }` if user cancelled, or null on web/unavailable.
   */
  async scanDocumentNative(): Promise<{
    dataUrl: string;
    mediaRef?: string;
    text: string;
    cancelled?: boolean;
  } | null> {
    if (!Capacitor.isNativePlatform()) return null;
    try {
      const res = await FinancialNotification.scanDocument();
      if (res && (res.mediaRef || res.dataUrl)) {
        return res;
      }
      return null;
    } catch (err: unknown) {
      const msg = String((err as { message?: unknown })?.message || err || '').toLowerCase();
      if (msg.includes('cancel')) {
        return { dataUrl: '', text: '', cancelled: true };
      }
      return null;
    }
  },

  /**
   * Scans a receipt image (base64 dataUrl or media:// reference) completely offline.
   * Uses native Android ML Kit Text Recognition first, falling back to Tesseract.js Wasm.
   */
  async scanReceipt(
    imageOrRef: string,
    onStatus?: (status: string, progress: number) => void
  ): Promise<ParsedOCRData> {
    if (Capacitor.isNativePlatform()) {
      try {
        if (onStatus) onStatus('Reading receipt with ML Kit...', 0.45);
        const res = imageOrRef.startsWith('media://fs/')
          ? await FinancialNotification.recognizeText({ filePath: imageOrRef })
          : await FinancialNotification.recognizeText({
              imageBase64: (await mediaStorage.resolveImageAsDataUrl(imageOrRef)) || imageOrRef,
            });
        if (res?.text && res.text.trim().length > 0) {
          if (onStatus) onStatus('Categorizing details...', 0.95);
          return this.parseRawText(res.text);
        }
      } catch (err) {
        console.warn('[ocrService] Native ML Kit fallback to Tesseract:', err);
      }
    }

    const resolvedImage = await mediaStorage.resolveImageAsDataUrl(imageOrRef);
    if (!resolvedImage) {
      throw new Error('Could not load receipt image for OCR');
    }

    let worker: any = null;
    try {
      if (onStatus) onStatus('Initializing local Wasm worker...', 0.15);
      const { createWorker } = await import('tesseract.js');
      
      // Initialize Tesseract.js worker using modern v5 syntax:
      // createWorker(language, oem, options)
      worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m && m.status === 'recognizing' && onStatus) {
            const pct = Math.floor(m.progress * 100);
            onStatus(`Reading text... ${pct}%`, 0.3 + m.progress * 0.6);
          }
        }
      });
      
      if (onStatus) onStatus('Analyzing pixels...', 0.3);
      const { data: { text } } = await worker.recognize(resolvedImage);
      
      if (onStatus) onStatus('Categorizing details...', 0.95);
      const parsed = this.parseRawText(text);
      
      await worker.terminate();
      return parsed;
    } catch (error) {
      console.error('OCR Offline processing error:', error);
      if (worker) {
        try { await worker.terminate(); } catch {}
      }
      throw error;
    }
  },

  /**
   * Applies rigorous heuristic analysis to OCR text to isolate key finance entities.
   */
  parseRawText(text: string): ParsedOCRData {
    const rawText = text || '';
    const lines = rawText
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0);

    const data: ParsedOCRData = { rawText };
    const lowerText = rawText.toLowerCase();

    // 1. EXTRACT VENDOR NAME
    // Usually the very first lines contain the brand/store name
    const ignoredVendorWords = [
      'tax', 'invoice', 'receipt', 'bill', 'tel', 'phone', 'date', 'gst', 'order',
      'welcome', 'cashier', 'store', 'terminal', 'card', 'payment', 'cash', 'original',
      'copy', 'duplicate', 'customer', 'retail', 'pos', 'pax', 'total', 'grand'
    ];

    let foundVendor = '';
    for (const line of lines) {
      const isHeaderLine = line.length > 2 && line.length < 40 && !line.includes('/') && !line.includes(':');
      if (isHeaderLine) {
        const containsIgnored = ignoredVendorWords.some(w => line.toLowerCase().includes(w));
        // Also avoid pure number lines (like zip codes or phone numbers)
        const isPureNumber = /^\d+$/.test(line.replace(/[\s\-\(\)\+]+/g, ''));
        
        if (!containsIgnored && !isPureNumber) {
          foundVendor = line;
          break;
        }
      }
    }

    if (foundVendor) {
      // Capitalise and clean
      data.vendor = foundVendor.replace(/[^a-zA-Z0-9\s'&]/g, '').trim();
    } else {
      data.vendor = 'Offline Merchant';
    }

    // 2. EXTRACT TRANSACTION DATE
    // Match common date patterns: DD/MM/YYYY, DD-MM-YYYY, YYYY/MM/DD, DD MMM YYYY
    const dateRegexes = [
      /\b(\d{2})[\/\.-](\d{2})[\/\.-](\d{4})\b/, // 15/05/2026
      /\b(\d{4})[\/\.-](\d{2})[\/\.-](\d{2})\b/, // 2026-05-15
      /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})\b/i, // 15 May 2026
      /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\s*,\s*(\d{4})\b/i // May 15, 2026
    ];

    let parsedDate: Date | null = null;

    for (const regex of dateRegexes) {
      const match = rawText.match(regex);
      if (match) {
        try {
          if (regex === dateRegexes[0]) {
            // DD/MM/YYYY
            const day = parseInt(match[1]);
            const month = parseInt(match[2]) - 1;
            const year = parseInt(match[3]);
            parsedDate = new Date(year, month, day);
          } else if (regex === dateRegexes[1]) {
            // YYYY/MM/DD
            const year = parseInt(match[1]);
            const month = parseInt(match[2]) - 1;
            const day = parseInt(match[3]);
            parsedDate = new Date(year, month, day);
          } else if (regex === dateRegexes[2]) {
            // DD MMM YYYY
            const day = parseInt(match[1]);
            const monthStr = match[2].toLowerCase().substring(0, 3);
            const year = parseInt(match[3]);
            const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            const month = months.indexOf(monthStr);
            if (month !== -1) {
              parsedDate = new Date(year, month, day);
            }
          } else {
            // MMM DD, YYYY
            const monthStr = match[1].toLowerCase().substring(0, 3);
            const day = parseInt(match[2]);
            const year = parseInt(match[3]);
            const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            const month = months.indexOf(monthStr);
            if (month !== -1) {
              parsedDate = new Date(year, month, day);
            }
          }
          if (parsedDate && !isNaN(parsedDate.getTime())) break;
        } catch (e) {}
      }
    }

    if (parsedDate && !isNaN(parsedDate.getTime())) {
      data.date = format(parsedDate, 'yyyy-MM-dd');
    } else {
      data.date = format(new Date(), 'yyyy-MM-dd'); // Default to today
    }

    // 3. EXTRACT TOTAL AMOUNT
    // Find lines containing words like: TOTAL, GRAND, NET, DUE, PAID, AMOUNT followed by decimal
    const totalLines = lines.filter(line => {
      const l = line.toLowerCase();
      return (l.includes('total') || l.includes('grand') || l.includes('net') || l.includes('due') || l.includes('paid') || l.includes('amount')) && 
             (l.includes('rs') || l.includes('inr') || l.includes('₹') || l.includes('$') || /\d+\.\d{2}/.test(l));
    });

    let foundAmount = 0;

    for (const line of totalLines) {
      // Find all numbers with decimals (supporting comma thousands like 1,331.00)
      const matches = line.match(/\d[\d,]*[\.,]\d{2}/g) || line.match(/\d[\d,]*[\.,]\d{1,2}/g) || line.match(/\d[\d,]*/g);
      if (matches) {
        const vals = matches.map(parseCurrencyNumber).filter(v => !isNaN(v));
        if (vals.length > 0) {
          const maxVal = Math.max(...vals);
          if (maxVal > foundAmount) {
            foundAmount = maxVal;
          }
        }
      }
    }

    // Fallback: If no dedicated "Total" line parsed, find the largest float on the receipt.
    // Often receipts have card numbers or timestamps, so we filter out numbers > 100,000 (usually account numbers)
    // and numbers matching date patterns.
    if (foundAmount === 0) {
      const allFloats = rawText.match(/\b\d[\d,]*[\.,]\d{2}\b/g);
      if (allFloats) {
        const cleanedFloats = allFloats
          .map(parseCurrencyNumber)
          .filter(val => !isNaN(val) && val > 1 && val < 50000); // realistic boundaries for expense limits
        if (cleanedFloats.length > 0) {
          foundAmount = Math.max(...cleanedFloats);
        }
      }
    }

    if (foundAmount > 0) {
      data.amount = foundAmount;
    } else {
      data.amount = 0;
    }

    // 4. EXTRACT TAX / GST AMOUNT
    // Search for CGST, SGST, IGST, VAT, TAX (excluding GSTIN registration numbers)
    const taxLines = lines.filter(line => {
      const l = line.toLowerCase();
      if (l.includes('gstin') || l.includes('fssai')) return false;
      return /\b(gst|cgst|sgst|igst|ugst|vat|tax)\b/.test(l) || l.includes('service charge');
    });

    let maxTax = 0;
    for (const line of taxLines) {
      const matches = line.match(/\b\d[\d,]*[\.,]\d{2}\b/g) || line.match(/\b\d+\b/g);
      if (matches) {
        const vals = matches
          .map(parseCurrencyNumber)
          .filter(v => !isNaN(v) && v < (data.amount || 100000));
        if (vals.length > 0) {
          const mTax = Math.max(...vals);
          if (mTax > maxTax) maxTax = mTax;
        }
      }
    }
    if (maxTax > 0) {
      data.taxAmount = maxTax;
    }

    // 5. RUN AUTO-CATEGORIZATION PREDICTION
    data.category = localIntelligence.predictCategory(data.vendor || '', data.amount || 0);

    return data;
  },

  /**
   * Scans a restaurant receipt image offline via Tesseract.js and extracts
   * restaurant metadata + itemized dishes.
   */
  async scanRestaurantReceipt(
    imageOrRef: string,
    onStatus?: (status: string, progress: number) => void
  ): Promise<ParsedRestaurantReceipt> {
    if (Capacitor.isNativePlatform()) {
      try {
        if (onStatus) onStatus('Reading bill with ML Kit...', 0.45);
        const res = imageOrRef.startsWith('media://fs/')
          ? await FinancialNotification.recognizeText({ filePath: imageOrRef })
          : await FinancialNotification.recognizeText({
              imageBase64: (await mediaStorage.resolveImageAsDataUrl(imageOrRef)) || imageOrRef,
            });
        if (res?.text && res.text.trim().length > 0) {
          if (onStatus) onStatus('Detecting dishes & prices...', 0.95);
          return this.parseRestaurantReceipt(res.text);
        }
      } catch (err) {
        console.warn('[ocrService] Native ML Kit restaurant fallback to Tesseract:', err);
      }
    }

    const resolvedImage = await mediaStorage.resolveImageAsDataUrl(imageOrRef);
    if (!resolvedImage) {
      throw new Error('Could not load restaurant receipt image for OCR');
    }

    let worker: any = null;
    try {
      if (onStatus) onStatus('Initializing local Wasm worker...', 0.15);
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m && m.status === 'recognizing' && onStatus) {
            const pct = Math.floor(m.progress * 100);
            onStatus(`Reading bill... ${pct}%`, 0.3 + m.progress * 0.6);
          }
        }
      });

      if (onStatus) onStatus('Analyzing restaurant bill...', 0.3);
      const { data: { text } } = await worker.recognize(resolvedImage);

      if (onStatus) onStatus('Detecting dishes & prices...', 0.95);
      const parsed = this.parseRestaurantReceipt(text);

      await worker.terminate();
      return parsed;
    } catch (error) {
      console.error('Restaurant OCR error:', error);
      if (worker) {
        try { await worker.terminate(); } catch {}
      }
      throw error;
    }
  },

  /**
   * Parses raw OCR text from a restaurant bill into restaurant metadata and itemized dishes.
   */
  parseRestaurantReceipt(text: string): ParsedRestaurantReceipt {
    const rawText = text || '';
    const base = this.parseRawText(rawText);
    const lines = rawText
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0);

    const restaurantName =
      base.vendor && base.vendor !== 'Offline Merchant' ? base.vendor : 'Restaurant Visit';
    const visitDate = base.date || format(new Date(), 'yyyy-MM-dd');

    // 1. Extract Address from top header lines
    const addressSkipRegex = /(gstin|fssai|tel|phone|mob|bill\s*no|invoice|order|date|time|table|pax|cashier|www\.|http)/i;
    const addressHintRegex = /(road|rd\b|street|st\b|ave|avenue|lane|ln\b|nagar|sector|block|floor|marg|layout|phase|cross|main|circle|plaza|mall|indiranagar|koramangala|bandra|connaught|bengaluru|bangalore|mumbai|delhi|pune|hyderabad|chennai|kolkata|\b\d{5,6}\b)/i;
    let address: string | undefined;
    for (let i = 1; i < Math.min(lines.length, 7); i++) {
      const line = lines[i];
      if (!addressSkipRegex.test(line) && addressHintRegex.test(line) && line.length >= 6) {
        address = line;
        break;
      }
    }

    // 2. Extract Itemized Dishes
    const nonDishRegex = /\b(sub\s*-?\s*total|subtotal|grand\s*total|net\s*total|net\s*amount|net\s*payable|amount\s*due|total\s*due|total\s*amount|total|cgst|sgst|igst|ugst|gst|vat|tax|service\s*charge|s\.?c\.?|round\s*off|rounding|discount|coupon|promo|tip|gratuity|cash|card|upi|gpay|phonepe|paytm|change|balance|paid|tendered|gstin|fssai|bill\s*no|invoice|order\s*no|table\s*no|pax|cashier|server|waiter|date|time|thank\s*you|visit\s*again|welcome|powered\s*by|item\s+qty|particulars|description)\b/i;
    const separatorRegex = /^[\s\-=_*.:]+$/;

    const dishes: ParsedRestaurantDish[] = [];

    for (const rawLine of lines) {
      if (separatorRegex.test(rawLine)) continue;
      if (nonDishRegex.test(rawLine)) continue;
      if (rawLine.length < 4) continue;

      let name = '';
      let qty = 1;
      let price = 0;
      let unitPrice = 0;

      // Pattern A: Prefix quantity like "2x Margherita Pizza 900.00" or "2 x Garlic Bread 180" or "1 Chicken Alfredo $18.99"
      const prefixQtyMatch = rawLine.match(
        /^(\d{1,2})\s*[xX×]?\s+([A-Za-z][A-Za-z0-9\s&'()\/\-.,]+?)\s+(?:₹|Rs\.?|INR|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/
      );

      // Pattern B: Tabular columns at end: "<name> <qty> <rate> <amount>"
      const threeNumMatch = rawLine.match(
        /^([A-Za-z0-9][A-Za-z0-9\s&'()\/\-.,]+?)\s+(\d{1,2})\s+(?:₹|Rs\.?|INR|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s+(?:₹|Rs\.?|INR|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/
      );

      // Pattern C: "<name> <qty> <amount>" (separated by whitespace)
      const twoNumMatch = rawLine.match(
        /^([A-Za-z][A-Za-z0-9\s&'()\/\-.,]+?)\s+(\d{1,2})\s+(?:₹|Rs\.?|INR|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/
      );

      // Pattern D: "<name> <price>" (price has decimal OR >=2 spaces/currency symbol before it)
      const singleNumMatch = rawLine.match(
        /^([A-Za-z][A-Za-z0-9\s&'()\/\-.,]+?)(?:\s{2,}|\s+(?:₹|Rs\.?|INR|\$)\s*|\s+(?=\d[\d,]*\.\d{2}\s*$))(?:₹|Rs\.?|INR|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/
      );

      if (threeNumMatch) {
        const candidateName = threeNumMatch[1].trim();
        const q = parseInt(threeNumMatch[2], 10);
        const rate = parseCurrencyNumber(threeNumMatch[3]);
        const amt = parseCurrencyNumber(threeNumMatch[4]);
        if (q >= 1 && q <= 50 && amt > 0 && Math.abs(q * rate - amt) <= Math.max(1, amt * 0.02)) {
          name = candidateName;
          qty = q;
          unitPrice = rate;
          price = amt;
        }
      }

      if (!name && prefixQtyMatch) {
        const q = parseInt(prefixQtyMatch[1], 10);
        const amt = parseCurrencyNumber(prefixQtyMatch[3]);
        if (q >= 1 && q <= 50 && amt > 0) {
          name = prefixQtyMatch[2].trim();
          qty = q;
          price = amt;
          unitPrice = Number((amt / q).toFixed(2));
        }
      }

      if (!name && twoNumMatch) {
        const q = parseInt(twoNumMatch[2], 10);
        const amt = parseCurrencyNumber(twoNumMatch[3]);
        if (q >= 1 && q <= 30 && amt >= 10) {
          name = twoNumMatch[1].trim();
          qty = q;
          price = amt;
          unitPrice = Number((amt / q).toFixed(2));
        }
      }

      if (!name && singleNumMatch) {
        const amt = parseCurrencyNumber(singleNumMatch[2]);
        if (amt > 0) {
          name = singleNumMatch[1].trim();
          qty = 1;
          price = amt;
          unitPrice = amt;
        }
      }

      if (name && price > 0 && price < 50000) {
        // Clean serial prefixes like "1." or "2)" and trailing separators
        const cleanedName = name
          .replace(/^\d+[\.\)]\s*/, '')
          .replace(/[\s\-:]+$/, '')
          .replace(/\s+/g, ' ')
          .trim();

        if (cleanedName.length >= 2 && /[a-zA-Z]{2,}/.test(cleanedName)) {
          dishes.push({
            name: cleanedName,
            qty,
            price,
            unitPrice,
          });
        }
      }
    }

    // 3. Infer Cuisine from restaurant name + detected dishes
    const corpus = `${restaurantName} ${dishes.map(d => d.name).join(' ')}`.toLowerCase();
    let cuisine: string | undefined;
    const cuisineRules: Array<[string, string[]]> = [
      ['Indian', ['biryani', 'paneer', 'masala', 'naan', 'roti', 'dosa', 'idli', 'tikka', 'tandoori', 'dal', 'curry', 'thali', 'butter chicken']],
      ['Italian', ['pizza', 'pasta', 'risotto', 'tiramisu', 'alfredo', 'margherita', 'lasagna', 'bruschetta', 'garlic bread', 'pizzeria']],
      ['Japanese', ['sushi', 'ramen', 'tempura', 'sashimi', 'udon', 'teriyaki', 'miso', 'bento']],
      ['Mexican', ['taco', 'burrito', 'quesadilla', 'nachos', 'enchilada', 'guacamole', 'salsa']],
      ['Chinese', ['noodles', 'manchurian', 'fried rice', 'dim sum', 'dumpling', 'schezwan', 'hakka', 'wonton']],
      ['Cafe', ['coffee', 'latte', 'espresso', 'cappuccino', 'croissant', 'muffin', 'cold coffee', 'mocha', 'cafe']],
      ['American', ['burger', 'fries', 'steak', 'wings', 'hot dog', 'sandwich', 'milkshake', 'bbq']],
    ];
    for (const [label, keywords] of cuisineRules) {
      if (keywords.some(kw => corpus.includes(kw))) {
        cuisine = label;
        break;
      }
    }

    // 4. Infer Price Range
    const isUSD = rawText.includes('$') && !rawText.includes('₹') && !/\b(rs|inr)\b/i.test(rawText);
    const avgUnitPrice =
      dishes.length > 0
        ? dishes.reduce((sum, d) => sum + d.unitPrice, 0) / dishes.length
        : base.amount || 0;

    let priceRange: 'budget' | 'mid' | 'premium' | 'luxury' = 'mid';
    if (avgUnitPrice > 0) {
      if (isUSD) {
        if (avgUnitPrice < 15) priceRange = 'budget';
        else if (avgUnitPrice < 35) priceRange = 'mid';
        else if (avgUnitPrice < 75) priceRange = 'premium';
        else priceRange = 'luxury';
      } else {
        if (avgUnitPrice < 250) priceRange = 'budget';
        else if (avgUnitPrice < 700) priceRange = 'mid';
        else if (avgUnitPrice < 1500) priceRange = 'premium';
        else priceRange = 'luxury';
      }
    }

    return {
      restaurantName,
      visitDate,
      cuisine,
      priceRange,
      address,
      dishes,
      totalAmount: base.amount && base.amount > 0 ? base.amount : undefined,
      taxAmount: base.taxAmount,
      rawText,
    };
  }
};
