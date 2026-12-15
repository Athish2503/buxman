export interface MerchantRule {
  id: string;
  pattern: string;
  category: string;
  isReimbursement?: boolean;
  createdAt: string;
}

const STORAGE_KEY = 'buxman_merchant_rules_v1';

export const merchantRulesService = {
  getRules(): MerchantRule[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MerchantRule[]) : [];
    } catch {
      return [];
    }
  },

  saveRule(input: { pattern: string; category: string; isReimbursement?: boolean }): MerchantRule {
    const normalized = input.pattern.trim().toLowerCase();
    const rules = this.getRules();
    const existingIdx = rules.findIndex((r) => r.pattern.toLowerCase() === normalized);
    const next: MerchantRule = {
      id: existingIdx !== -1 ? rules[existingIdx].id : crypto.randomUUID(),
      pattern: input.pattern.trim(),
      category: input.category,
      isReimbursement: input.isReimbursement,
      createdAt: existingIdx !== -1 ? rules[existingIdx].createdAt : new Date().toISOString(),
    };

    if (existingIdx !== -1) {
      rules[existingIdx] = next;
    } else {
      rules.unshift(next);
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
      } catch {
        // Ignore storage errors
      }
    }
    return next;
  },

  deleteRule(id: string): void {
    const filtered = this.getRules().filter((r) => r.id !== id);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
      } catch {
        // Ignore
      }
    }
  },

  matchRule(vendor: string): MerchantRule | null {
    const target = vendor.trim().toLowerCase();
    if (!target) return null;
    const rules = this.getRules();
    return rules.find((r) => target.includes(r.pattern.toLowerCase())) || null;
  },
};
