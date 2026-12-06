import { Expense } from '@/types/expense';
import { storageService } from './storage';
import { contactService } from './contact-service';

export interface SettlementMatch {
  expense: Expense;
  kind: 'split' | 'reimbursement';
  contactId?: string;
  participantName?: string;
}

/**
 * Finds a likely duplicate expense logged on the same day (or ±1 day) with the same amount.
 */
export function findDuplicateExpense(
  candidate: { id?: string; amount: number; date: string; vendor?: string },
  existing: Expense[]
): Expense | null {
  if (!candidate.amount || candidate.amount <= 0) return null;
  const candTime = new Date(candidate.date).getTime();
  const oneDayMs = 86_400_000;

  return (
    existing.find((e) => {
      if (candidate.id && e.id === candidate.id) return false;
      if (Math.abs(e.amount - candidate.amount) > 1) return false;
      const eTime = new Date(e.date).getTime();
      if (!isNaN(candTime) && !isNaN(eTime)) {
        return Math.abs(eTime - candTime) <= oneDayMs;
      }
      return e.date === candidate.date;
    }) || null
  );
}

/**
 * Matches an incoming/outgoing UPI or bank notification against open bill splits
 * or approved reimbursement claims for 1-tap settlement.
 */
export function findMatchingSplitOrClaim(
  tx: { amount: number; merchant: string; type?: string },
  expenses: Expense[]
): SettlementMatch | null {
  if (!tx.amount || tx.amount <= 0) return null;
  const merchantLower = (tx.merchant || '').toLowerCase();

  const contacts = contactService.getContacts();
  const nameById = new Map(contacts.map((c) => [c.id, c.name]));

  // 1. Check pending split members by amount + name
  for (const exp of expenses) {
    if (!exp.split?.members?.length) continue;
    for (const m of exp.split.members) {
      if (!m.paid && Math.abs(m.amount - tx.amount) <= 1) {
        const name = nameById.get(m.contactId) || m.contactId;
        if (!merchantLower || merchantLower.includes(name.toLowerCase()) || name.toLowerCase().includes(merchantLower)) {
          return { expense: exp, kind: 'split', contactId: m.contactId, participantName: name };
        }
      }
    }
  }

  // Fallback: amount-only match on pending split if only one matches cleanly
  for (const exp of expenses) {
    if (!exp.split?.members?.length) continue;
    const match = exp.split.members.find(
      (m) => !m.paid && Math.abs(m.amount - tx.amount) <= 0.5
    );
    if (match) {
      return {
        expense: exp,
        kind: 'split',
        contactId: match.contactId,
        participantName: nameById.get(match.contactId) || match.contactId,
      };
    }
  }

  // 2. Check approved reimbursements on incoming credit
  if (tx.type === 'credit') {
    const claim = expenses.find(
      (e) =>
        e.isReimbursement &&
        e.status === 'approved' &&
        Math.abs(e.amount - tx.amount) <= 1
    );
    if (claim) {
      return { expense: claim, kind: 'reimbursement' };
    }
  }

  return null;
}

/**
 * Applies a 1-tap settlement to either a split participant or a reimbursement claim.
 */
export function applySettlementMatch(match: SettlementMatch): Expense[] {
  if (match.kind === 'reimbursement') {
    return storageService.updateExpense({
      ...match.expense,
      status: 'reimbursed',
      updatedAt: new Date().toISOString(),
    });
  }

  if (match.kind === 'split' && match.expense.split && match.contactId) {
    const updatedMembers = match.expense.split.members.map((m) =>
      m.contactId === match.contactId ? { ...m, paid: true } : m
    );
    return storageService.updateExpense({
      ...match.expense,
      split: {
        ...match.expense.split,
        members: updatedMembers,
      },
      updatedAt: new Date().toISOString(),
    });
  }

  return storageService.getExpenses();
}
