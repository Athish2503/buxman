import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  badge?: string | number;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
}: SegmentedControlProps<T>) {
  const groupId = useId();
  const reducedMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      className={cn(
        'relative flex items-center p-1 rounded-full bg-surface-2 w-full',
        size === 'sm' ? 'min-h-[40px]' : 'min-h-[46px]',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (!active) {
                haptics.selection();
                onChange(opt.value);
              }
            }}
            className={cn(
              'relative z-10 flex-1 flex items-center justify-center gap-1.5 rounded-full px-3 transition-colors select-none',
              size === 'sm' ? 'min-h-[32px] type-micro font-semibold' : 'min-h-[38px] type-label font-semibold',
              active ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${groupId}`}
                transition={
                  reducedMotion
                    ? { duration: 0.01 }
                    : { type: 'spring', stiffness: 420, damping: 34 }
                }
                className="absolute inset-0 rounded-full bg-surface-1 shadow-xs dark:shadow-none -z-10"
              />
            )}
            <span className="truncate">{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full type-micro font-mono tabular-nums',
                  active
                    ? 'bg-primary-container text-primary-on-container'
                    : 'bg-surface-3 text-muted-foreground'
                )}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
