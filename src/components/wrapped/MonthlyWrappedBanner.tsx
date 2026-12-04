import React from 'react';
import { ArrowRight, X, Sparkles } from 'lucide-react';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { wrappedService } from '@/lib/wrapped-service';
import { formatEditorialCurrency } from './wrapped-utils';

interface MonthlyWrappedBannerProps {
  onOpenWrapped: () => void;
  onDismiss?: () => void;
}

export const MonthlyWrappedBanner: React.FC<MonthlyWrappedBannerProps> = ({
  onOpenWrapped,
  onDismiss,
}) => {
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
      role="button"
      tabIndex={0}
      onClick={handleTap}
      className="relative overflow-hidden rounded-card p-5 cursor-pointer bg-hero-surface text-white shadow-glow active:scale-[0.985] transition-transform select-none"
    >
      {/* Story-ring preview accent */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-2 border-white/20 bg-white/[0.05]" />

      {onDismiss && (
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss monthly recap"
          className="absolute top-2 right-2 z-10 h-11 w-11 rounded-full flex items-center justify-center text-white/80 active:bg-white/15 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="relative z-10 flex items-center gap-4 pr-8">
        <div className="h-12 w-12 rounded-full p-0.5 bg-gradient-to-tr from-white/90 to-white/30 shrink-0">
          <div className="h-full w-full rounded-full bg-primary-deep flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <span className="type-micro text-white/80 font-medium">
            {data.monthName} Wrapped
          </span>
          <h3 className="type-title-s text-white truncate">
            Your monthly recap is ready
          </h3>
          <p className="type-micro text-white/80 font-mono tabular-nums mt-0.5 truncate">
            {formatEditorialCurrency(data.totalSpent, data.currency)} · {data.transactionCount} entries · {data.workoutCount} workouts
          </p>
        </div>

        <ArrowRight className="h-5 w-5 text-white/90 shrink-0" />
      </div>
    </div>
  );
};
