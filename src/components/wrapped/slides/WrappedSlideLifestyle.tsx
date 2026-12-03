import React from 'react';
import { motion } from 'framer-motion';
import { Film, Star, Tv, Car } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, formatEditorialNumber } from '../wrapped-utils';
import { MOTION_EASE } from '../wrapped-theme';

interface WrappedSlideLifestyleProps {
  data: MonthlyWrappedData;
  insights: WrappedCopyInsights;
  isActive: boolean;
}

export const WrappedSlideLifestyle: React.FC<WrappedSlideLifestyleProps> = ({
  data,
  insights,
  isActive,
}) => {
  return (
    <div className="flex flex-col justify-center h-full space-y-5 text-[#ededed] text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="flex items-center gap-2 text-xs font-medium text-[#3b82f6]"
      >
        <Film className="w-4 h-4" strokeWidth={1.6} />
        <span>Watchlist & mobility</span>
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
        className="text-2xl sm:text-3xl font-medium tracking-tight leading-tight text-[#ededed]"
      >
        Outside the ledger
      </motion.h2>

      {/* Media Highlight */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
        className="p-4 rounded-xl bg-[#19191b] border border-white/10 space-y-3"
      >
        <div className="text-xs font-medium text-[#a1a1a6] flex items-center gap-1.5">
          <Tv className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.6} /> Top rated watch
        </div>

        {data.topRatedMedia ? (
          <div className="flex items-center gap-3.5">
            {data.topRatedMedia.posterUrl ? (
              <img
                src={data.topRatedMedia.posterUrl}
                alt={data.topRatedMedia.title}
                className="w-14 h-20 object-cover rounded-lg border border-white/10 shrink-0"
              />
            ) : (
              <div className="w-14 h-20 rounded-lg bg-[#232325] border border-white/10 flex items-center justify-center shrink-0">
                <Film className="w-5 h-5 text-[#85858b]" strokeWidth={1.6} />
              </div>
            )}
            <div className="space-y-1 min-w-0">
              <p className="text-base font-medium text-[#ededed] leading-snug truncate">
                {data.topRatedMedia.title}
              </p>
              {data.topRatedMedia.rating && (
                <div className="flex items-center gap-1 text-xs font-medium text-[#e89c2e] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#e89c2e] text-[#e89c2e]" />
                  <span>{data.topRatedMedia.rating} / 10</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-1 text-xs text-[#a1a1a6]">
            {data.mediaWatchedCount > 0
              ? `${data.mediaWatchedCount} titles watched this month.`
              : 'No media logs recorded for this month.'}
          </div>
        )}
      </motion.div>

      {/* Mobility & Fuel */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.15, ease: MOTION_EASE }}
        className="p-4 rounded-xl bg-[#19191b] border border-white/10 space-y-3"
      >
        <div className="text-xs font-medium text-[#a1a1a6] flex items-center gap-1.5">
          <Car className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.6} /> Garage & mileage
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-2xl font-medium text-[#ededed] tracking-tight tabular-nums">
              {data.totalDistanceKm > 0 ? formatEditorialNumber(data.totalDistanceKm) : '0'}
              <span className="text-xs font-normal text-[#85858b] ml-1">km</span>
            </div>
            <p className="text-xs text-[#85858b]">Distance logged</p>
          </div>

          <div className="text-right">
            <p className="text-sm font-medium text-[#ededed] tabular-nums">
              {formatEditorialCurrency(data.totalFuelSpent, data.currency)}
            </p>
            <p className="text-xs font-mono text-[#85858b] tabular-nums">
              {data.fuelLogsCount} fuel stops
            </p>
          </div>
        </div>

        <p className="text-xs text-[#a1a1a6] pt-2 border-t border-white/10">
          {insights.mobilitySub}
        </p>
      </motion.div>
    </div>
  );
};
