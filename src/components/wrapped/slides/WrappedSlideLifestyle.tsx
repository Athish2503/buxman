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
    <div className="flex flex-col justify-center h-full space-y-4 text-white text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white w-fit"
      >
        <Film className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Watchlist & mobility</span>
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
        className="font-display text-2xl font-bold tracking-tight leading-tight text-white"
      >
        Outside the ledger
      </motion.h2>

      {/* Media Highlight */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
        className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-3"
      >
        <div className="text-xs font-medium text-white/80 flex items-center gap-1.5">
          <Tv className="w-3.5 h-3.5 text-white" strokeWidth={1.75} /> Top rated watch
        </div>

        {data.topRatedMedia ? (
          <div className="flex items-center gap-3.5">
            {data.topRatedMedia.posterUrl ? (
              <img
                src={data.topRatedMedia.posterUrl}
                alt={data.topRatedMedia.title}
                className="w-14 h-20 object-cover rounded-[12px] border border-white/20 shrink-0"
              />
            ) : (
              <div className="w-14 h-20 rounded-[12px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Film className="w-5 h-5 text-white/80" strokeWidth={1.75} />
              </div>
            )}
            <div className="space-y-1 min-w-0">
              <p className="font-display text-base font-semibold text-white leading-snug truncate">
                {data.topRatedMedia.title}
              </p>
              {data.topRatedMedia.rating && (
                <div className="flex items-center gap-1 text-xs font-semibold text-[#FFE082] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#FFE082] text-[#FFE082]" />
                  <span>{data.topRatedMedia.rating} / 10</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-1 text-xs text-white/80">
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
        className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-3"
      >
        <div className="text-xs font-medium text-white/80 flex items-center gap-1.5">
          <Car className="w-3.5 h-3.5 text-white" strokeWidth={1.75} /> Garage & mileage
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="font-display text-2xl font-semibold text-white tracking-tight tabular-nums">
              {data.totalDistanceKm > 0 ? formatEditorialNumber(data.totalDistanceKm) : '0'}
              <span className="text-xs font-normal text-white/75 ml-1">km</span>
            </div>
            <p className="text-xs text-white/75">Distance logged</p>
          </div>

          <div className="text-right">
            <p className="font-display text-sm font-semibold text-white tabular-nums">
              {formatEditorialCurrency(data.totalFuelSpent, data.currency)}
            </p>
            <p className="text-xs text-white/75 tabular-nums">
              {data.fuelLogsCount} fuel stops
            </p>
          </div>
        </div>

        <p className="text-xs text-white/80 pt-2 border-t border-white/15">
          {insights.mobilitySub}
        </p>
      </motion.div>
    </div>
  );
};
