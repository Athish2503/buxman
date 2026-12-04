import React from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

export interface RatingInputProps {
  value: number;
  onChange: (rating: number) => void;
  max?: number;
  label?: string;
  className?: string;
}

export function RatingInput({
  value,
  onChange,
  max = 5,
  label,
  className,
}: RatingInputProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <span className="type-label text-muted-foreground px-1">{label}</span>}
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label || 'Rating'}>
        {Array.from({ length: max }, (_, idx) => {
          const starValue = idx + 1;
          const active = starValue <= value;
          return (
            <button
              key={starValue}
              type="button"
              role="radio"
              aria-checked={value === starValue}
              aria-label={`${starValue} star${starValue > 1 ? 's' : ''}`}
              onClick={() => {
                haptics.selection();
                onChange(starValue === value ? 0 : starValue);
              }}
              className="h-11 w-11 flex items-center justify-center rounded-tile active:scale-90 transition-transform"
            >
              <Star
                className={cn(
                  'h-7 w-7 transition-colors',
                  active
                    ? 'fill-warning text-warning'
                    : 'text-surface-4 dark:text-surface-4'
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
