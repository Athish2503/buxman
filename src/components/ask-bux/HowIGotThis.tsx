import { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { ComposedAnswer } from '@/lib/rag/composer';
import { cn } from '@/lib/utils';

interface HowIGotThisProps {
  info: ComposedAnswer['howIGotThis'];
}

export function HowIGotThis({ info }: HowIGotThisProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="min-h-[36px] px-1 type-micro text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"
      >
        <Info className="h-3.5 w-3.5" />
        <span>How I got this</span>
        <ChevronDown
          className={cn('h-3 w-3 transition-transform duration-150', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="rounded-xl bg-surface-1 border border-border/60 p-3 space-y-1 type-micro text-muted-foreground">
          <p>
            <strong className="text-foreground">Module:</strong> {info.module} ·{' '}
            <strong className="text-foreground">Range:</strong> {info.dateRange} ·{' '}
            <strong className="text-foreground">Records:</strong> {info.matchedCount}
          </p>
          {info.filters.length > 0 && (
            <p>
              <strong className="text-foreground">Filters:</strong> {info.filters.join(', ')}
            </p>
          )}
          {info.assumptions.length > 0 && (
            <p>
              <strong className="text-foreground">Assumptions:</strong> {info.assumptions.join(' · ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
