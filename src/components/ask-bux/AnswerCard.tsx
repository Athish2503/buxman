import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, ThumbsDown } from 'lucide-react';
import { Expense } from '@/types/expense';
import { QueryPlan } from '@/lib/rag/schema';
import { formatCurrency, cn } from '@/lib/utils';
import { AskBuxMessage } from './types';
import { ScopeChips } from './ScopeChips';
import { HowIGotThis } from './HowIGotThis';
import { CitationList } from './CitationList';

interface AnswerCardProps {
  msg: AskBuxMessage;
  onApplyPlan: (plan: QueryPlan) => void;
  onSelectExpense?: (expense: Expense) => void;
  onFlagWrong?: (msg: AskBuxMessage) => void;
  onSkipStream?: (msgId: string) => void;
}

function renderBoldText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-foreground tabular-nums">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function AnimatedHeroStat({ valueStr }: { valueStr: string }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(valueStr);

  useEffect(() => {
    if (reduceMotion) {
      setShown(valueStr);
      return;
    }
    const numMatch = valueStr.match(/[\d,]+(?:\.\d+)?/);
    if (!numMatch) {
      setShown(valueStr);
      return;
    }
    const target = parseFloat(numMatch[0].replace(/,/g, ''));
    if (Number.isNaN(target) || target === 0) {
      setShown(valueStr);
      return;
    }
    const prefix = valueStr.slice(0, numMatch.index);
    const suffix = valueStr.slice((numMatch.index || 0) + numMatch[0].length);
    const hasDecimal = numMatch[0].includes('.');
    let frame = 0;
    const totalFrames = 14;
    const id = requestAnimationFrame(function step() {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      const formatted = hasDecimal
        ? current.toFixed(1)
        : Math.round(current).toLocaleString('en-IN');
      setShown(`${prefix}${formatted}${suffix}`);
      if (frame < totalFrames) requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [valueStr, reduceMotion]);

  return (
    <span className="text-[32px] leading-[1.12] font-semibold font-mono tabular-nums text-foreground tracking-tight">
      {shown}
    </span>
  );
}

export function AnswerCard({
  msg,
  onApplyPlan,
  onSelectExpense,
  onFlagWrong,
  onSkipStream,
}: AnswerCardProps) {
  const reduceMotion = useReducedMotion();
  const content = msg.displayedText ?? msg.text;
  const heroStat = msg.stats?.[0];
  const secondaryStats = msg.stats?.slice(1) || [];
  const isCompare = msg.plan?.metric === 'compare' && (msg.stats?.length || 0) >= 2;
  const isList = msg.plan?.metric === 'list';

  // Comparison delta calculation
  let deltaPct: number | null = null;
  let deltaPositive = false;
  if (isCompare && msg.stats && msg.stats.length >= 2) {
    const parseNum = (s: string) => parseFloat(s.replace(/[^0-9.-]/g, '')) || 0;
    const a = parseNum(msg.stats[0].value);
    const b = parseNum(msg.stats[1].value);
    if (b > 0) {
      deltaPct = Math.round(((a - b) / b) * 100);
      deltaPositive = a >= b;
    }
  }

  // Horizontal bar values for top_n
  const barRows =
    msg.plan?.metric === 'top_n' && msg.citations && msg.citations.length > 0
      ? msg.citations.slice(0, 4)
      : [];
  const maxBar = Math.max(...barRows.map((r) => r.amount || 0), 1);

  return (
    <motion.div
      layout={!reduceMotion}
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="w-full space-y-2.5"
    >
      {/* Main Answer Surface (soft indigo tint, calm border) */}
      <div
        onClick={() => msg.isStreaming && onSkipStream?.(msg.id)}
        className={cn(
          'rounded-2xl bg-primary/[0.05] dark:bg-primary/[0.08] border border-primary/15 p-3.5 space-y-2.5',
          msg.isStreaming && 'cursor-pointer'
        )}
      >
        {!msg.isStreaming && heroStat && !isList && (
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <AnimatedHeroStat valueStr={heroStat.value} />
            {deltaPct !== null && (
              <span
                className={cn(
                  'px-2.5 py-1 rounded-full type-micro font-mono tabular-nums font-medium inline-flex items-center gap-1',
                  deltaPositive
                    ? 'bg-warning/15 text-warning'
                    : 'bg-success/15 text-success'
                )}
              >
                {deltaPositive ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                <span>{Math.abs(deltaPct)}% diff</span>
              </span>
            )}
          </div>
        )}

        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {renderBoldText(content)}
          {msg.isStreaming && (
            <span
              aria-hidden="true"
              className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary animate-pulse rounded-xs"
            />
          )}
        </p>

        {!msg.isStreaming && secondaryStats.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-0.5">
            {secondaryStats.map((st) => (
              <div
                key={st.label}
                className="px-2.5 py-1.5 rounded-xl bg-surface-1/80 border border-border/50"
              >
                <span className="type-micro text-muted-foreground">{st.label}: </span>
                <span className="type-micro font-mono tabular-nums font-semibold text-foreground">
                  {st.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Mini horizontal bars for Top-N */}
        {!msg.isStreaming && barRows.length > 1 && (
          <div className="space-y-1.5 pt-1">
            {barRows.map((row) => {
              const pct = Math.max(8, Math.round(((row.amount || 0) / maxBar) * 100));
              return (
                <div key={row.id} className="space-y-0.5">
                  <div className="flex justify-between type-micro">
                    <span className="text-foreground truncate pr-2">{row.title}</span>
                    <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                      {formatCurrency(row.amount || 0, row.currency || 'INR')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary/80"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Editable Scope Chips */}
      {!msg.isStreaming && msg.scopeChips && msg.scopeChips.length > 0 && (
        <ScopeChips plan={msg.plan} chips={msg.scopeChips} onApplyPlan={onApplyPlan} />
      )}

      {/* Citations (compact rows, max 3 + Show all) */}
      {!msg.isStreaming && msg.citations && msg.citations.length > 0 && (
        <CitationList citations={msg.citations} onSelectExpense={onSelectExpense} />
      )}

      {/* Footer row: How I got this + Thumbs down feedback */}
      {!msg.isStreaming && msg.id !== 'welcome' && (
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            {msg.howIGotThis && <HowIGotThis info={msg.howIGotThis} />}
          </div>
          {msg.queryText && msg.rawResponse && onFlagWrong && (
            <button
              type="button"
              disabled={msg.flaggedWrong}
              onClick={() => onFlagWrong(msg)}
              aria-label={msg.flaggedWrong ? 'Feedback recorded' : 'Report wrong answer'}
              className="h-11 w-11 shrink-0 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-2 disabled:opacity-40 transition-colors"
            >
              <ThumbsDown className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
