import React from 'react';
import { Delete, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { settingsService } from '@/lib/settings';

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$',
};

export function getCurrencySymbol(currency?: string): string {
  const code = currency || settingsService.get().currency || 'INR';
  return CURRENCY_SYMBOLS[code] || code;
}

export interface AmountInputProps {
  /** String representation while typing (e.g. "0", "1250.5") */
  value: string;
  currency?: string;
  onPress?: () => void;
  active?: boolean;
  error?: string;
  className?: string;
}

export function AmountInput({
  value,
  currency,
  onPress,
  active = false,
  error,
  className,
}: AmountInputProps) {
  const symbol = getCurrencySymbol(currency);
  const displayValue = value && value !== '' ? value : '0';

  return (
    <div className={cn('flex flex-col items-center justify-center py-4', className)}>
      <button
        type="button"
        onClick={() => {
          haptics.light();
          onPress?.();
        }}
        aria-label={`Amount ${symbol}${displayValue}`}
        className={cn(
          'inline-flex items-baseline justify-center gap-1.5 px-4 py-2 rounded-card transition-colors',
          active && 'bg-primary-container/40'
        )}
      >
        <span className="type-title-m font-mono text-muted-foreground font-normal select-none">
          {symbol}
        </span>
        <span
          className={cn(
            'type-display font-mono tabular-nums tracking-tight',
            displayValue === '0' ? 'text-subtle-foreground' : 'text-foreground'
          )}
        >
          {displayValue}
        </span>
        {active && (
          <span
            aria-hidden="true"
            className="w-0.5 h-8 bg-primary rounded-full animate-pulse ml-0.5 self-center"
          />
        )}
      </button>
      {error && (
        <p role="alert" className="type-micro text-destructive mt-1">
          {error}
        </p>
      )}
    </div>
  );
}

export interface NumpadProps {
  value: string;
  onChange: (next: string) => void;
  onDone?: () => void;
  doneLabel?: string;
  maxLength?: number;
  className?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'] as const;

export function Numpad({
  value,
  onChange,
  onDone,
  maxLength = 10,
  className,
}: NumpadProps) {
  const handleKey = (key: (typeof KEYS)[number]) => {
    haptics.light();

    if (key === 'backspace') {
      if (value.length <= 1) {
        onChange('0');
      } else {
        onChange(value.slice(0, -1));
      }
      return;
    }

    if (key === '.') {
      if (value.includes('.')) return;
      onChange((value === '' ? '0' : value) + '.');
      return;
    }

    // Digit 0-9
    const dotIdx = value.indexOf('.');
    if (dotIdx !== -1 && value.length - dotIdx > 2) {
      // Max 2 decimal places
      return;
    }
    if (value.length >= maxLength) return;

    if (value === '0' || value === '') {
      onChange(key);
    } else {
      onChange(value + key);
    }
  };

  return (
    <div className={cn('w-full select-none', className)}>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => {
          const isBackspace = key === 'backspace';
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleKey(key)}
              aria-label={isBackspace ? 'Delete' : key === '.' ? 'Decimal point' : key}
              className="h-14 rounded-tile bg-surface-2 active:bg-surface-3 active:scale-[0.96] transition-all flex items-center justify-center type-title-m font-mono tabular-nums text-foreground"
            >
              {isBackspace ? (
                <Delete className="h-5 w-5 text-muted-foreground" />
              ) : (
                key
              )}
            </button>
          );
        })}
      </div>

      {onDone && (
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            onDone();
          }}
          className="mt-2 w-full h-12 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center gap-1.5 type-label font-semibold active:scale-[0.98] transition-transform"
        >
          <Check className="h-4 w-4" />
          <span>Done</span>
        </button>
      )}
    </div>
  );
}
