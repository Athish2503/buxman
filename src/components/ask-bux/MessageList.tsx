import { useEffect, useRef } from 'react';
import { Bux } from '@/components/brand/Bux';
import { Expense } from '@/types/expense';
import { AskBuxActionDraft } from '@/lib/rag/ask-bux-engine';
import { QueryPlan } from '@/lib/rag/schema';
import { AskBuxMessage } from './types';
import { EmptyState } from './EmptyState';
import { AnswerCard } from './AnswerCard';
import { DraftCard } from './DraftCard';
import { FollowUpChips } from './FollowUpChips';

interface MessageListProps {
  messages: AskBuxMessage[];
  isComputing?: boolean;
  onSelectPrompt: (q: string) => void;
  onApplyPlan: (plan: QueryPlan) => void;
  onSelectExpense?: (expense: Expense) => void;
  onFlagWrong?: (msg: AskBuxMessage) => void;
  onSkipStream?: (msgId: string) => void;
  onSaveDraft: (msgId: string, draft: AskBuxActionDraft) => void;
  onEditDraftFull: (msgId: string, draft: AskBuxActionDraft) => void;
  onUndoDraft: (msgId: string, ids: { expenseId?: string; fuelLogId?: string }) => void;
  onOpenHelp: () => void;
}

export function MessageList({
  messages,
  isComputing,
  onSelectPrompt,
  onApplyPlan,
  onSelectExpense,
  onFlagWrong,
  onSkipStream,
  onSaveDraft,
  onEditDraftFull,
  onUndoDraft,
  onOpenHelp,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, isComputing]);

  return (
    <div
      ref={scrollRef}
      aria-live="polite"
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 space-y-4"
    >
      {messages.length === 0 ? (
        <EmptyState onSelectPrompt={onSelectPrompt} />
      ) : (
        messages.map((msg, idx) => {
          const prevRole = idx > 0 ? messages[idx - 1].role : null;
          const isFirstInBuxGroup = msg.role === 'bux' && prevRole !== 'bux';

          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-3.5 py-2.5 text-[15px] leading-snug">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex items-start gap-2.5">
              <div className="w-7 shrink-0 pt-0.5">
                {isFirstInBuxGroup && (
                  <Bux pose={msg.pose || 'idle'} size={28} surface="surface" decorative />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                {msg.actionDraft ? (
                  <DraftCard
                    draft={msg.actionDraft}
                    savedRecordIds={msg.savedRecordIds}
                    onSave={(d) => onSaveDraft(msg.id, d)}
                    onEditFull={(d) => onEditDraftFull(msg.id, d)}
                    onUndo={(ids) => onUndoDraft(msg.id, ids)}
                  />
                ) : (
                  <AnswerCard
                    msg={msg}
                    onApplyPlan={onApplyPlan}
                    onSelectExpense={onSelectExpense}
                    onFlagWrong={onFlagWrong}
                    onSkipStream={onSkipStream}
                  />
                )}

                {!msg.isStreaming && (
                  <FollowUpChips
                    followUps={msg.followUps}
                    clarification={msg.clarification}
                    isUnanswerable={msg.pose === 'empty' && !msg.plan}
                    onSelectQuery={onSelectPrompt}
                    onOpenHelp={onOpenHelp}
                  />
                )}
              </div>
            </div>
          );
        })
      )}

      {isComputing && (
        <div className="flex items-start gap-2.5" aria-label="Computing answer">
          <div className="w-7 shrink-0 pt-0.5">
            <Bux pose="loading" size={28} surface="surface" decorative />
          </div>
          <div className="flex-1 rounded-2xl bg-surface-2/80 p-3.5 space-y-2 animate-pulse">
            <div className="h-7 w-28 rounded-lg bg-surface-3" />
            <div className="h-4 w-3/4 rounded-md bg-surface-3" />
          </div>
        </div>
      )}
    </div>
  );
}
