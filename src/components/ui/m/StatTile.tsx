import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

export interface StatTileProps {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  tintColor?: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  onClick?: () => void;
  className?: string;
}

export function StatTile({
  label,
  value,
  icon: Icon,
  tintColor,
  delta,
  deltaTone = 'neutral',
  onClick,
  className,
}: StatTileProps) {
  const deltaClass = {
    positive: 'text-success bg-success/12',
    negative: 'text-destructive bg-destructive/12',
    neutral: 'text-muted-foreground bg-surface-2',
  }[deltaTone];

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={() => {
        if (onClick) {
          haptics.light();
          onClick();
        }
      }}
      className={cn(
        'rounded-tile bg-surface-1 p-4 flex flex-col justify-between gap-2.5 min-w-[136px] shadow-xs dark:shadow-none',
        onClick && 'active:scale-[0.98] transition-transform cursor-pointer',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="type-label text-muted-foreground truncate">{label}</span>
        {Icon && (
          <div
            className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: tintColor ? `${tintColor}1F` : 'hsl(var(--primary-container))',
              color: tintColor || 'hsl(var(--on-primary-container))',
            }}
          >
            <Icon className="h-4 w-4" strokeWidth={2} />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="type-title-m font-mono tabular-nums text-foreground truncate">
          {value}
        </span>
        {delta && (
          <span className={cn('px-2 py-0.5 rounded-full type-micro font-mono tabular-nums shrink-0', deltaClass)}>
            {delta}
          </span>
        )}
      </div>
    </div>
  );
}
