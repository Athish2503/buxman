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
      className="relative overflow-hidden rounded-[24px] p-5 sm:p-6 cursor-pointer bg-indigo-gradient text-white shadow-glow transition-[transform,box-shadow] duration-[150ms] active:scale-[0.99] select-none"
    >
      {/* Subtle geometric ring accent */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full border border-white/15 bg-white/[0.04]" />
      <div className="pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full border border-white/10" />

      {onDismiss && (
        <button
          onClick={handleDismiss}
          className="relative z-10 absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          title="Dismiss banner"
          aria-label="Dismiss banner"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      )}

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-7">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-medium text-white">
              {data.monthName} summary
            </span>
            {data.financialScore >= 750 && (
              <span className="text-[11px] font-medium text-white/80">
                · {data.healthScoreBadge}
              </span>
            )}
          </div>

          <h3 className="font-display text-base sm:text-lg font-semibold text-white">
            Monthly spending & activity recap
          </h3>

          <div className="flex items-center gap-4 pt-0.5 text-xs text-white/80 tabular-nums">
            <span>
              <strong className="font-semibold text-white">{formatEditorialCurrency(data.totalSpent, data.currency)}</strong> spent
            </span>
            <span>
              <strong className="font-semibold text-white">{data.workoutCount}</strong> workouts
            </span>
            <span>
              <strong className="font-semibold text-white">{data.transactionCount}</strong> entries
            </span>
          </div>
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-white/95 text-[#383BB5] text-xs font-semibold transition-colors shrink-0 self-start sm:self-center shadow-xs"
        >
          <span>View recap</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
};
