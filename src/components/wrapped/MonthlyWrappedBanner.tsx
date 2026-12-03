import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { wrappedService } from '@/lib/wrapped-service';
import { formatEditorialCurrency } from './wrapped-utils';

interface MonthlyWrappedBannerProps {
  onOpenWrapped: () => void;
  onDismiss?: () => void;
}

export const MonthlyWrappedBanner: React.FC<MonthlyWrappedBannerProps> = ({ onOpenWrapped, onDismiss }) => {
  const data = wrappedService.getMonthlyWrappedData();

  const handleTap = () => {
    audio.shimmer?.();
    haptics.medium();
    wrappedService.markMonthAsViewed();
    onOpenWrapped();
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptics.light();
    wrappedService.markMonthAsViewed();
    onDismiss?.();
  };

  return (
    <div
      onClick={handleTap}
      className="relative rounded-xl p-4 sm:p-5 cursor-pointer bg-card border border-border hover:bg-surface-2/60 transition-colors select-none"
    >
      {onDismiss && (
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 w-7 h-7 rounded-lg hover:bg-surface-2 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
          title="Dismiss banner"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" strokeWidth={1.6} />
        </button>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-primary">
              {data.monthName} summary
            </span>
            {data.financialScore >= 750 && (
              <span className="text-xs font-mono text-muted-foreground">
                · {data.healthScoreBadge}
              </span>
            )}
          </div>

          <h3 className="text-base font-medium text-foreground">
            Monthly spending & activity recap
          </h3>

          <div className="flex items-center gap-4 pt-1 text-xs text-muted-foreground tabular-nums">
            <span>
              <strong className="font-medium text-foreground">{formatEditorialCurrency(data.totalSpent, data.currency)}</strong> spent
            </span>
            <span>
              <strong className="font-medium text-foreground">{data.workoutCount}</strong> workouts
            </span>
            <span>
              <strong className="font-medium text-foreground">{data.transactionCount}</strong> entries
            </span>
          </div>
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium transition-colors shrink-0 self-start sm:self-center"
        >
          <span>View recap</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
};
