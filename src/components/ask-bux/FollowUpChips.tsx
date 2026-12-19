import { ClarificationOption } from '@/lib/rag/ask-bux-engine';
import { haptics } from '@/lib/haptics';

interface FollowUpChipsProps {
  followUps?: string[];
  clarification?: { question: string; options: ClarificationOption[] };
  isUnanswerable?: boolean;
  onSelectQuery: (q: string) => void;
  onOpenHelp?: () => void;
}

export function FollowUpChips({
  followUps = [],
  clarification,
  isUnanswerable,
  onSelectQuery,
  onOpenHelp,
}: FollowUpChipsProps) {
  if (!followUps.length && !clarification && !isUnanswerable) return null;

  return (
    <div className="flex flex-wrap gap-1.5 pt-0.5">
      {clarification?.options.map((opt) => (
        <button
          key={opt.label}
          type="button"
          onClick={() => {
            haptics.selection();
            onSelectQuery(opt.patchedQuery);
          }}
          className="min-h-[36px] px-3 rounded-xl bg-primary/10 border border-primary/30 text-primary type-micro font-medium active:scale-95 transition-transform"
        >
          {opt.label}
        </button>
      ))}

      {followUps.map((fu) => (
        <button
          key={fu}
          type="button"
          onClick={() => {
            haptics.selection();
            onSelectQuery(fu);
          }}
          className="min-h-[36px] px-3 rounded-xl bg-surface-1 border border-border/60 hover:bg-surface-2 text-foreground type-micro font-medium active:scale-95 transition-transform"
        >
          {fu}
        </button>
      ))}

      {isUnanswerable && onOpenHelp && (
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            onOpenHelp();
          }}
          className="min-h-[36px] px-3 rounded-xl bg-primary/10 text-primary type-micro font-medium"
        >
          What can I ask?
        </button>
      )}
    </div>
  );
}
