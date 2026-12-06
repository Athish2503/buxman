import { stripSmsNoiseFromVendor } from './vendor-utils';
import { storageEngine } from './storage-engine';

const CUSTOM_RULES_KEY = 'reimburse_custom_sms_rules_v1';

export interface CustomSmsRule {
  id: string;
  keyword: string;
  defaultVendor?: string;
  createdAt: string;
}

export const customSmsRulesService = {
  getRules(): CustomSmsRule[] {
    try {
      const raw = localStorage.getItem(CUSTOM_RULES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },
  addRule(keyword: string, defaultVendor?: string): CustomSmsRule[] {
    const trimmed = keyword.trim();
    if (!trimmed) return this.getRules();
    const existing = this.getRules();
    if (existing.some((r) => r.keyword.toLowerCase() === trimmed.toLowerCase())) {
      return existing;
    }
    const next: CustomSmsRule[] = [
      { id: crypto.randomUUID(), keyword: trimmed, defaultVendor: defaultVendor?.trim() || undefined, createdAt: new Date().toISOString() },
      ...existing,
    ];
    storageEngine.set(CUSTOM_RULES_KEY, JSON.stringify(next));
    return next;
  },
  removeRule(id: string): CustomSmsRule[] {
    const next = this.getRules().filter((r) => r.id !== id);
    storageEngine.set(CUSTOM_RULES_KEY, JSON.stringify(next));
    return next;
  },
};

interface ParsedSMS {
  amount: number;
  vendor: string;
  date: string;
}

export const smsParser = {
  /**
   * Parses common bank/transaction SMS and notification patterns
   * Examples:
   * "Rs.500.00 debited from A/c **1234 on 16-Aug-26 via UPI ref no 6228xxxxxxxx to VPA merchant@paytm (Avl Bal: Rs.14,500.00). Call 18002586161 if not done. -HDFC Bank"
   * "Sent Rs. 500.00 to merchant@paytm via UPI"
   * "HDFC Bank: Rs. 500.00 spent at AMAZON on 01-MAY-26. Info: POS"
   * "You have spent Rs 1,200.00 on your SBI Card at STARBUCKS"
   */
  parse(text: string): ParsedSMS | null {
    if (!text) return null;
    const lowerText = text.toLowerCase();

    // 1. Promotional / Marketing / Telecom / URL Exclusion Filter
    const promoKeywords = [
      'introducing', 'pack!', 'pack', 'recharge', 'ott', 'otts', '30gb', 'gb/day',
      'per day', 'unlimited', 'validity', 'talktime', 'data pack', 'booster', 'plan',
      'subscription', 'recharge now', 'buy now', 'upgrade to', 'free trial', 'bundle',
      'offer', 'discount', 'coupon', 'deal', 'limited time', 'save big', 'all for just',
      'just rs', 'for just', 'cashback offer', 'special price', 'exclusive offer',
      'http://', 'https://', 'www.', 'i.airtel', 'bit.ly', 'tinyurl', 't.co', 'claim',
      'gift voucher', 'congratulations', 'win'
    ];
    if (promoKeywords.some(kw => lowerText.includes(kw))) {
      return null;
    }
    
    // 2. Mandatory Financial Action Verbs Check (or user-whitelisted custom rule)
    const customRules = customSmsRulesService.getRules();
    const matchedCustomRule = customRules.find((r) => lowerText.includes(r.keyword.toLowerCase()));

    const actionVerbs = [
      'debited', 'debit', 'deducted', 'deduction', 'charged', 'spent', 'paid', 'sent', 
      'withdrawn', 'withdrawal', 'transferred', 'credited', 'credit', 'refunded', 'received',
      'auto-debited', 'auto debited', 'purchase', 'payment made'
    ];
    const hasActionVerb = actionVerbs.some(kw => lowerText.includes(kw));
    if (!hasActionVerb && !matchedCustomRule) return null;

    // Strip available balance clauses and trailing security/alert footers
    const cleanText = text
      .replace(/\(?\s*(?:avl|avail|available|net|total|clear|updated)?\s*bal(?:ance)?:?\s*(?:₹|rs\.?|inr|re\.?|rupees?)?\s*[\d,]+\.?\d*\)?/gi, '')
      .replace(/(?:if\s+not\s+(?:done|you|authorized|authorised).*$|call\s+\d+.*$|report\s+(?:to|at)\s+your\s+bank.*$|sms\s+block.*$|to\s+block\s+.*$)/gi, '')
      .trim();

    let amount = 0;
    let vendor = '';

    // Pattern A: "debited for payee SOMASUNDARAM B for Rs. 1200.00"
    const payeeMatch = cleanText.match(/debited\s+for\s+payee\s*(.*?)\s*for\s+(?:rs\.?|inr|₹|re\.?)\s*([\d,]+\.?\d*)/i);
    if (payeeMatch) {
      vendor = payeeMatch[1].trim();
      amount = parseFloat(payeeMatch[2].replace(/,/g, ''));
    }

    // Pattern B: "INR 354 debited from HDFC Bank A/c XX277034 on 07-NOV-25. For: DEBIT CARD ANNUAL FEE-Oct-2025"
    if (!amount) {
      const forMatch = cleanText.match(/(?:inr|rs\.?|₹|re\.?)\s*([\d,]+\.?\d*)\s*debited\s+from.*?for:\s*(.+)/i);
      if (forMatch) {
        amount = parseFloat(forMatch[1].replace(/,/g, ''));
        vendor = forMatch[2].split(/\s+(?:on|ref|txn)/i)[0].trim();
      }
    }

    // Pattern C: Standard amount extraction from cleanText
    if (!amount) {
      const amountMatch = cleanText.match(/(?:rs\.?|inr|amt|debited|purchased|spent|paid|sent|withdrawal|re\.?|₹)\s*(?:of)?\s*([\d,]+\.?\d*)/i) ||
                          cleanText.match(/([\d,]+\.?\d*)\s*(?:rs\.?|inr|amt|debited|purchased|spent|paid|sent|withdrawal|re\.?|₹)/i);

      if (amountMatch) {
        const amountStr = amountMatch[1] || amountMatch[0].match(/[\d,]+\.?\d*/)?.[0];
        if (amountStr) {
          amount = parseFloat(amountStr.replace(/,/g, ''));
        }
      }
    }

    // Vendor / Payee / Merchant extraction if not yet found
    if (amount && !vendor) {
      // 1. POS / Spent at pattern
      const spentAtMatch = cleanText.match(/(?:spent|purchased|paid)\s+(?:at|on|to)\s+([A-Z0-9\s.&\-_@]+?)(?=\s+(?:for\s+(?:rs\.?|inr|₹|re\.?)|on|from|via|using|ref|txn|a\/c|with|bal|\.|,|$))/i);
      if (spentAtMatch && spentAtMatch[1]) {
        vendor = cleanMerchantCandidate(spentAtMatch[1]);
      }

      // 2. Info POS / Info UPI pattern
      if (!vendor) {
        const infoMatch = cleanText.match(/info:\s*(?:pos|upi\/dr|upi)?\s*(?:\d+)?\s*([A-Z0-9\s.&\-_@]+?)(?=\s+(?:for\s+(?:rs\.?|inr|₹|re\.?)|on|via|ref|txn|a\/c|bal|\.|,|$))/i);
        if (infoMatch && infoMatch[1]) {
          vendor = cleanMerchantCandidate(infoMatch[1]);
        }
      }

      // 3. Fallback regex matchers (never match "report to" or capture "FOR RS. x")
      if (!vendor) {
        const vendorMatch = cleanText.match(/(?:to\s+vpa|to\s+upi\s+id|to\s+upi|paid\s+to|sent\s+to|transfer\s+to|trf\s+to|towards|at|(?<!report\s)to)\s+([A-Z0-9\s.*\-_@]+?)(?=\s+(?:\(avl|\(bal|avl|bal:|call|ref|txn|on|via|using|upi:|a\/c|from|to|for\s+(?:rs\.?|inr|₹|re\.?)|for|if\s+not|-|\.|$))/i);
        if (vendorMatch && vendorMatch[1]) {
          vendor = cleanMerchantCandidate(vendorMatch[1]);
        } else {
          const upperMatch = cleanText.match(/(?:spent|paid|sent|(?<!report\s)to)\s+([A-Z][A-Z0-9\s._@]+?)(?=\s+(?:for\s+(?:rs\.?|inr|₹|re\.?)|on|via|ref|txn|bal|if\s+not|$)|$)/);
          if (upperMatch && upperMatch[1]) {
            vendor = cleanMerchantCandidate(upperMatch[1]);
          }
        }
      }
    }

    if (!amount || isNaN(amount)) return null;

    vendor = cleanMerchantCandidate(vendor);
    if (!vendor) {
      vendor = matchedCustomRule?.defaultVendor || 'Unknown Merchant';
    }

    // Extract date if present (e.g. 16-Aug-26, 01-MAY-26, 2026-05-08)
    let dateStr = new Date().toISOString().split('T')[0];
    const dateMatch = text.match(/(\d{1,2}[-/](?:\d{1,2}|[a-zA-Z]{3})[-/]\d{2,4})/);
    if (dateMatch) {
      try {
        const parsedDate = new Date(dateMatch[1]);
        if (!isNaN(parsedDate.getTime())) {
          dateStr = parsedDate.toISOString().split('T')[0];
        }
      } catch (e) {
        // Fallback to today
      }
    }

    return {
      amount,
      vendor: vendor.toUpperCase(),
      date: dateStr
    };
  }
};

function cleanMerchantCandidate(rawCandidate: string): string {
  if (!rawCandidate) return '';
  let result = stripSmsNoiseFromVendor(rawCandidate);
  let lower = result.toLowerCase();

  // Strip VPA/UPI prefixes
  if (lower.startsWith('vpa ')) result = result.substring(4).trim();
  else if (lower.startsWith('upi id ')) result = result.substring(7).trim();
  lower = result.toLowerCase();

  // If VPA handle like merchant@paytm
  if (result.includes('@')) {
    const parts = result.split('@');
    const handle = parts[0].trim();
    if (handle.length >= 2 && !handle.toLowerCase().includes('debited') && !handle.toLowerCase().includes('account')) {
      const cleanHandle = handle.replace(/[._]/g, ' ').trim();
      const invalidSet = ['JUST', 'NOW', 'FREE', 'PACK', 'RECHARGE', 'OFFER', 'PLAN', 'UNKNOWN', 'FOR', 'GET', 'UNKNOWN MERCHANT', 'PURCHASE', 'DEBITED', 'CREDITED', 'PAYMENT', 'INFO', 'TRANSFER', 'YOUR A/C', 'ACCOUNT', 'BANK'];
      if (cleanHandle && !invalidSet.includes(cleanHandle.toUpperCase())) {
        return result.toUpperCase();
      }
    }
  }

  // Clean trailing noise
  result = result.replace(/(?:\s*\b(?:ref|txn|id|no|num|on|via|using|bal|avl|avail|bal:)\b.*$)/i, '').trim();
  result = result.replace(/[.*#_-]+$/, '').trim();
  lower = result.toLowerCase();

  const invalidSentenceKeywords = [
    'debited', 'credited', 'deducted', 'deduction', 'account', 'a/c', 'acct', 'balance', 
    'available', 'avl bal', 'ref no', 'txn id', 'purchase of', 'payment made', 'your a/c',
    'bank a/c', 'transferred', 'withdrawn', 'credited to', 'debited for',
    'your bank', 'immediately', 'if not', 'not done', 'report', 'helpline',
    'customer care', 'toll free', 'block card', 'fraud', 'unauthorized', 'unauthorised',
    'sms block', 'iob'
  ];
  if (invalidSentenceKeywords.some(kw => lower.includes(kw))) {
    return '';
  }

  const invalidMerchants = ['JUST', 'NOW', 'FREE', 'PACK', 'RECHARGE', 'OFFER', 'PLAN', 'UNKNOWN', 'FOR', 'GET', 'UNKNOWN MERCHANT', 'PURCHASE', 'DEBITED', 'CREDITED', 'PAYMENT', 'INFO', 'TRANSFER', 'YOUR A/C', 'ACCOUNT', 'BANK'];
  const upper = result.toUpperCase();
  if (invalidMerchants.includes(upper)) {
    return '';
  }

  if (result.length >= 2 && result.length <= 35) {
    return upper;
  }

  return '';
}

