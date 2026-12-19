import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { Bux } from '@/components/brand/Bux';

export interface EmptyStateProps {
  icon: LucideIcon;
  message: string;
  ctaLabel?: string;
  onCta?: () => void;
  tintColor?: string;
  mascot?: boolean;
  className?: string;
}

export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  function EmptyState(
    {
      icon: Icon,
      message,
      ctaLabel,
      onCta,
      tintColor,
      mascot = false,
      className,
    },
    ref
  ) {
    return (
      <div
        ref={ref}
        className={cn(
          'flex flex-col items-center justify-center text-center py-10 px-6 rounded-card bg-surface-1',
          className
        )}
      >
      {mascot ? (
        <div className="mb-3">
          <Bux pose="empty" size={140} surface="surface" decorative interactive />
        </div>
      ) : (
        <div
          className="h-14 w-14 rounded-tile flex items-center justify-center mb-4"
          style={{
            backgroundColor: tintColor ? `${tintColor}1F` : 'hsl(var(--primary-container))',
            color: tintColor || 'hsl(var(--on-primary-container))',
          }}
        >
          <Icon className="h-7 w-7" strokeWidth={1.8} />
        </div>
      )}
      <p className="type-body text-muted-foreground max-w-[260px]">{message}</p>
      {ctaLabel && onCta && (
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onCta();
          }}
          className="mt-5 min-h-[48px] px-6 rounded-full bg-primary-container text-primary-on-container type-label font-semibold active:scale-[0.97] transition-transform"
        >
          {ctaLabel}
        </button>
      )}
      </div>
    );
  }
);
