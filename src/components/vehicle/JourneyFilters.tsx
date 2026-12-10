import React from 'react';
import { DateFilterOption } from './roadway-utils';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

interface JourneyFiltersProps {
  filter: DateFilterOption;
  onChange: (filter: DateFilterOption) => void;
}

const FILTER_OPTIONS: { id: DateFilterOption; label: string }[] = [
  { id: '7D', label: '7D' },
  { id: '30D', label: '30D' },
  { id: '6M', label: '6M' },
  { id: '1Y', label: '1Y' },
  { id: 'ALL', label: 'ALL' },
];

export const JourneyFilters: React.FC<JourneyFiltersProps> = ({ filter, onChange }) => {
  return (
    <div className="flex items-center justify-center gap-1 p-1 garage-glass-pill rounded-2xl">
      {FILTER_OPTIONS.map((opt) => {
        const isActive = filter === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              haptics.selection();
              onChange(opt.id);
            }}
            className={cn(
              'px-2.5 py-1.5 rounded-xl text-[11px] font-medium tracking-wide transition-all duration-200 cursor-pointer',
              isActive
                ? 'bg-card/95 dark:bg-surface-3/95 text-foreground shadow-sm border border-border/60 font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
