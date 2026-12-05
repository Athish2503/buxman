export type MilestoneType =
  | 'first-expense'
  | 'claim-reimbursed'
  | 'split-settled'
  | 'workout-finished'
  | 'backup-completed';

export interface MilestonePayload {
  type: MilestoneType;
  title: string;
  subtitle?: string;
}

const shownThisSession = new Set<MilestoneType>();

export function triggerBuxMilestone(payload: MilestonePayload): boolean {
  if (shownThisSession.has(payload.type)) {
    return false;
  }
  shownThisSession.add(payload.type);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<MilestonePayload>('bux-milestone', { detail: payload }));
  }
  return true;
}

export function resetBuxMilestonesForTest(): void {
  shownThisSession.clear();
}
