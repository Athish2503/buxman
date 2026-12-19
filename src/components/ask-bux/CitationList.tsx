import { useState } from 'react';
import { ChevronRight, Receipt } from 'lucide-react';
import { Expense } from '@/types/expense';
import { AskBuxCitation } from '@/lib/rag/ask-bux-engine';
import { formatCurrency } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

interface CitationListProps {
  citations: AskBuxCitation[];
  onSelectExpense?: (expense: Expense) => void;
}

export function CitationList({ citations, onSelectExpense }: CitationListProps) {
  const [expanded, setExpanded] = useState(false);

  if (citations.length === 0) return null;

  const visible = expanded ? citations : citations.slice(0, 3);
  const hasMore = citations.length > 3;

  return (
    <div className="space-y-1.5 w-full">
      {visible.map((cit, idx) => (
        <button
          key={`${cit.id}-${idx}`}
          type="button"
          disabled={!cit.expenseRef}
          onClick={() => {
            if (cit.expenseRef && onSelectExpense) {
              haptics.selection();
              onSelectExpense(cit.expenseRef);
            }
          }}
          className="w-full min-h-[48px] text-left px-3 py-2 rounded-xl bg-surface-1 border border-border/60 hover:bg-surface-2/70 flex items-center justify-between gap-2.5 transition-colors disabled:opacity-90"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-surface-2 text-muted-foreground flex items-center justify-center shrink-0">
              <Receipt className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <p className="type-label font-medium text-foreground truncate">{cit.title}</p>
              <p className="type-micro text-muted-foreground truncate">{cit.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {cit.amount !== undefined && (
              <span className="type-label font-mono tabular-nums font-medium text-foreground">
                {formatCurrency(cit.amount, cit.currency || 'INR')}
              </span>
            )}
            {cit.expenseRef && (
              <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            )}
          </div>
        </button>
      ))}

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="min-h-[36px] px-2 type-micro font-medium text-primary hover:underline"
        >
          {expanded ? 'Show fewer' : `Show all ${citations.length}`}
        </button>
      )}
    </div>
  );
}
