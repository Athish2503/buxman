import React, { useId, useRef, useState, useEffect } from 'react';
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
  const prevIdxRef = useRef<number>(
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const [dashDir, setDashDir] = useState<number>(1);

  useEffect(() => {
    const nextIdx = options.findIndex((o) => o.value === value);
    if (nextIdx !== -1 && nextIdx !== prevIdxRef.current) {
      setDashDir(nextIdx > prevIdxRef.current ? 1 : -1);
      prevIdxRef.current = nextIdx;
    }
  }, [value, options]);

  return (
    <div
      role="tablist"
      className={cn(
        'relative flex items-center p-1 rounded-full bg-surface-2 w-full',
        size === 'sm' ? 'min-h-[44px]' : 'min-h-[48px]',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <motion.button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            whileTap={reducedMotion ? undefined : { scaleX: 1.05, scaleY: 0.93 }}
            transition={{ type: 'spring', stiffness: 500, damping: 26 }}
            onClick={() => {
              if (!active) {
                haptics.selection();
                onChange(opt.value);
              }
            }}
            className={cn(
              'relative z-10 flex-1 flex items-center justify-center gap-1.5 rounded-full transition-colors select-none touch-manipulation',
              options.length >= 5 ? 'px-1.5' : 'px-3',
              size === 'sm' ? 'min-h-[36px] type-micro font-semibold' : 'min-h-[40px] type-label font-semibold',
              active ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${groupId}`}
                transition={
                  reducedMotion
                    ? { duration: 0.01 }
                    : { type: 'spring', stiffness: 380, damping: 20, mass: 0.85 }
                }
                className="absolute inset-0 rounded-full bg-surface-1 shadow-xs dark:shadow-none -z-10 will-change-transform overflow-hidden"
              >
                {!reducedMotion && (
                  <motion.span
                    key={`seg-dash-${opt.value}`}
                    initial={{ x: -dashDir * 48, scaleX: 1.4, opacity: 0.35 }}
                    animate={{ x: dashDir * 40, scaleX: 0.7, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="pointer-events-none absolute inset-y-1 w-10 rounded-full bg-primary/30 blur-[6px]"
                  />
                )}
              </motion.span>
            )}
            <motion.span
              key={active ? `seg-on-${opt.value}` : `seg-off-${opt.value}`}
              initial={
                active && !reducedMotion
                  ? { x: -dashDir * 6, scaleX: 1.32, scaleY: 0.78 }
                  : false
              }
              animate={
                active && !reducedMotion
                  ? {
                      x: [-dashDir * 6, dashDir * 2, 0],
                      scaleX: [1.32, 0.88, 1.07, 0.97, 1],
                      scaleY: [0.78, 1.13, 0.94, 1.03, 1],
                    }
                  : { x: 0, scaleX: 1, scaleY: 1 }
              }
              transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-1.5 truncate will-change-transform"
            >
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
            </motion.span>
          </motion.button>
        );
      })}
    </div>
  );
}
