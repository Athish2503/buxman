import { BuxPose } from '@/components/brand/Bux';
import { Expense } from '@/types/expense';
import {
  AskBuxActionDraft,
  AskBuxCitation,
  AskBuxResponse,
  ClarificationOption,
  ScopeChip,
} from '@/lib/rag/ask-bux-engine';
import { ComposedAnswer } from '@/lib/rag/composer';
import { QueryPlan, RagModuleName } from '@/lib/rag/schema';

export interface AskBuxMessage {
  id: string;
  role: 'user' | 'bux';
  queryText?: string;
  text: string;
  displayedText?: string;
  isStreaming?: boolean;
  pose?: BuxPose;
  stats?: { label: string; value: string }[];
  citations?: AskBuxCitation[];
  plan?: QueryPlan;
  scopeChips?: ScopeChip[];
  howIGotThis?: ComposedAnswer['howIGotThis'];
  followUps?: string[];
  clarification?: { question: string; options: ClarificationOption[] };
  actionDraft?: AskBuxActionDraft;
  savedRecordIds?: { expenseId?: string; fuelLogId?: string };
  flaggedWrong?: boolean;
  meta?: string;
  rawResponse?: AskBuxResponse;
}

export interface AskBuxContextualLaunch {
  module?: RagModuleName;
  prompt?: string;
  label?: string;
}

const HISTORY_KEY = 'ask_bux_history_v2';
const PREFS_KEY = 'ask_bux_prefs_v1';

export interface AskBuxPrefs {
  voiceReplies: boolean;
  autoSendVoice: boolean;
}

export function loadAskBuxPrefs(): AskBuxPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { voiceReplies: false, autoSendVoice: false };
    const p = JSON.parse(raw);
    return {
      voiceReplies: Boolean(p.voiceReplies),
      autoSendVoice: Boolean(p.autoSendVoice),
    };
  } catch {
    return { voiceReplies: false, autoSendVoice: false };
  }
}

export function saveAskBuxPrefs(prefs: AskBuxPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadPersistedMessages(): AskBuxMessage[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AskBuxMessage[];
    return Array.isArray(parsed) ? parsed.slice(-20) : [];
  } catch {
    return [];
  }
}

export function savePersistedMessages(msgs: AskBuxMessage[]) {
  try {
    // Strip heavy rawResponse / expenseRef copies if needed, keep last 20
    const compact = msgs.slice(-20).map((m) => ({
      ...m,
      isStreaming: false,
      displayedText: m.text,
    }));
    localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
  } catch {
    // ignore
  }
}

export function clearPersistedMessages() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}
