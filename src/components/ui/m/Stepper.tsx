import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  ghostValue?: string;
  label?: string;
  allowManualInput?: boolean;
  className?: string;
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  unit,
  ghostValue,
  label,
  allowManualInput = true,
  className,
}: StepperProps) {
  const decrement = () => {
    const next = Math.max(min, Number((value - step).toFixed(2)));
    if (next !== value) {
      haptics.light();
      onChange(next);
    }
  };

  const increment = () => {
    const next = Math.min(max, Number((value + step).toFixed(2)));
    if (next !== value) {
      haptics.light();
      onChange(next);
    }
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {(label || ghostValue) && (
        <div className="flex items-center justify-between px-1">
          {label && <span className="type-label text-muted-foreground">{label}</span>}
          {ghostValue && (
            <span className="type-micro font-mono tabular-nums text-subtle-foreground">
              {ghostValue}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 p-1 rounded-input bg-surface-2">
        <button
          type="button"
          onClick={decrement}
          disabled={value <= min}
          aria-label={label ? `Decrease ${label}` : 'Decrease'}
          className="h-12 w-12 shrink-0 rounded-tile bg-surface-1 flex items-center justify-center text-foreground active:scale-95 transition-transform disabled:opacity-35"
        >
          <Minus className="h-5 w-5" />
        </button>

        <div className="flex-1 flex items-baseline justify-center gap-1 min-w-0">
          {allowManualInput ? (
            <input
              type="number"
              inputMode="decimal"
              value={value}
              min={min}
              max={max === Infinity ? undefined : max}
              step={step}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                if (!Number.isNaN(parsed)) {
                  onChange(Math.min(max, Math.max(min, parsed)));
                } else if (e.target.value === '') {
                  onChange(min);
                }
              }}
              aria-label={label || 'Value'}
              className="w-24 text-center bg-transparent type-title-m font-mono tabular-nums text-foreground outline-none"
            />
          ) : (
            <span className="type-title-m font-mono tabular-nums text-foreground">
              {value}
            </span>
          )}
          {unit && (
            <span className="type-label text-muted-foreground shrink-0">{unit}</span>
          )}
        </div>

        <button
          type="button"
          onClick={increment}
          disabled={value >= max}
          aria-label={label ? `Increase ${label}` : 'Increase'}
          className="h-12 w-12 shrink-0 rounded-tile bg-surface-1 flex items-center justify-center text-foreground active:scale-95 transition-transform disabled:opacity-35"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
