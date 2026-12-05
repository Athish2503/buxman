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
  const [draft, setDraft] = React.useState<string | null>(null);

  const decrement = () => {
    setDraft(null);
    const next = Math.max(min, Number((value - step).toFixed(2)));
    if (next !== value) {
      haptics.light();
      onChange(next);
    }
  };

  const increment = () => {
    setDraft(null);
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

      <div className="flex items-center justify-between gap-1.5 p-1 rounded-input bg-surface-2">
        <button
          type="button"
          onClick={decrement}
          disabled={value <= min}
          aria-label={label ? `Decrease ${label}` : 'Decrease'}
          className="h-11 w-11 shrink-0 rounded-tile bg-surface-1 flex items-center justify-center text-foreground active:scale-95 transition-transform disabled:opacity-35"
        >
          <Minus className="h-5 w-5" />
        </button>

        <div className="flex-1 flex items-baseline justify-center gap-1 min-w-0 px-1">
          {allowManualInput ? (
            <input
              type="number"
              inputMode="decimal"
              value={draft !== null ? draft : value}
              min={min}
              max={max === Infinity ? undefined : max}
              step={step}
              onFocus={() => setDraft(String(value))}
              onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                const parsed = parseFloat(raw);
                if (!Number.isNaN(parsed)) {
                  onChange(Math.min(max, Math.max(min, parsed)));
                }
              }}
              onBlur={() => {
                if (draft !== null) {
                  const parsed = parseFloat(draft);
                  if (Number.isNaN(parsed)) {
                    onChange(min);
                  } else {
                    onChange(Math.min(max, Math.max(min, parsed)));
                  }
                  setDraft(null);
                }
              }}
              aria-label={label || 'Value'}
              className="flex-1 w-full min-w-0 text-center bg-transparent text-[18px] leading-[24px] font-semibold font-mono tabular-nums text-foreground outline-none"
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
          className="h-11 w-11 shrink-0 rounded-tile bg-surface-1 flex items-center justify-center text-foreground active:scale-95 transition-transform disabled:opacity-35"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
