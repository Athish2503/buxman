export type MilestoneType =
  | 'first-expense'
  | 'claim-reimbursed'
  | 'split-settled'
  | 'workout-finished'
  | 'backup-completed'
  | 'goal-milestone';

export interface MilestonePayload {
  type: MilestoneType;
  title: string;
  subtitle?: string;
  /** Fire a coordinated canvas-confetti burst when the milestone toast appears. */
  confetti?: boolean;
  /** Allow firing every time regardless of session deduplication. */
  repeat?: boolean;
}

const LIFETIME_STORAGE_KEY = 'buxman_lifetime_milestones_v1';
const LIFETIME_MILESTONES = new Set<MilestoneType>(['first-expense']);
const ALWAYS_REPEATABLE_MILESTONES = new Set<MilestoneType>(['split-settled', 'goal-milestone']);
const shownThisSession = new Set<MilestoneType>();

function readLifetimeMilestones(): Set<MilestoneType> {
  if (typeof window === 'undefined' || !window.localStorage) return new Set();
  try {
    const raw = window.localStorage.getItem(LIFETIME_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed as MilestoneType[]) : new Set();
  } catch {
    return new Set();
  }
}

function writeLifetimeMilestone(type: MilestoneType): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const current = readLifetimeMilestones();
    current.add(type);
    window.localStorage.setItem(LIFETIME_STORAGE_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function triggerBuxMilestone(payload: MilestonePayload): boolean {
  const isAlwaysRepeatable = payload.repeat || ALWAYS_REPEATABLE_MILESTONES.has(payload.type);

  if (LIFETIME_MILESTONES.has(payload.type)) {
    const lifetime = readLifetimeMilestones();
    if (lifetime.has(payload.type) || shownThisSession.has(payload.type)) {
      return false;
    }
    shownThisSession.add(payload.type);
    writeLifetimeMilestone(payload.type);
  } else if (!isAlwaysRepeatable) {
    if (shownThisSession.has(payload.type)) {
      return false;
    }
    shownThisSession.add(payload.type);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<MilestonePayload>('bux-milestone', { detail: payload }));
  }
  return true;
}

export function resetBuxMilestonesForTest(): void {
  shownThisSession.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(LIFETIME_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
