import React from 'react';
import { motion } from 'framer-motion';
import { Film, Fuel, Star, Navigation, Tv, Car } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, formatEditorialNumber } from '../wrapped-utils';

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
    <div className="flex flex-col justify-center h-full space-y-5 text-white text-left px-2">
      {/* Category Pill Tag */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={isActive ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
        transition={{ duration: 0.4 }}
      >
        <span className="px-3.5 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-300 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 w-max backdrop-blur-md">
          <Film className="w-3.5 h-3.5 text-purple-400" /> Media & Mobility
        </span>
      </motion.div>

      {/* Main Headline */}
      <motion.h2
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-3xl sm:text-4xl font-display font-black tracking-tight leading-tight"
      >
        Your Life Outside Money
      </motion.h2>

      {/* Chapter 1: Cinematic Moment */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.4, delay: 0.25 }}
        className="p-4 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl space-y-3"
      >
        <div className="text-[10px] font-black uppercase tracking-widest text-purple-300 flex items-center gap-1">
          <Tv className="w-3.5 h-3.5 text-purple-400" /> Cinematic Highlight
        </div>

        {data.topRatedMedia ? (
          <div className="flex items-center gap-4">
            {data.topRatedMedia.posterUrl ? (
              <img
                src={data.topRatedMedia.posterUrl}
                alt={data.topRatedMedia.title}
                className="w-16 h-22 object-cover rounded-2xl shadow-xl border border-white/20 shrink-0"
              />
            ) : (
              <div className="w-16 h-22 rounded-2xl bg-purple-900/50 flex items-center justify-center border border-white/20 shrink-0">
                <Film className="w-8 h-8 text-purple-300" />
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs font-black uppercase text-purple-200">Top Rated Watch</p>
              <p className="text-lg font-black text-white leading-snug">{data.topRatedMedia.title}</p>
              {data.topRatedMedia.rating && (
                <div className="flex items-center gap-1 text-xs font-bold text-amber-300 bg-amber-400/20 px-2.5 py-0.5 rounded-full w-max border border-amber-400/30">
                  <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                  <span>{data.topRatedMedia.rating} / 10</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-2 text-xs text-white/70">
            {data.mediaWatchedCount > 0
              ? `${data.mediaWatchedCount} movies/shows watched this month.`
              : 'No media logs recorded for this month.'}
          </div>
        )}
      </motion.div>

      {/* Chapter 2: Mobility & Garage Mileage */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        className="p-4 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl space-y-3"
      >
        <div className="text-[10px] font-black uppercase tracking-widest text-sky-300 flex items-center gap-1">
          <Car className="w-3.5 h-3.5 text-sky-400" /> Garage & Mobility
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-3xl font-display font-black text-white tracking-tighter">
              {data.totalDistanceKm > 0 ? `${formatEditorialNumber(data.totalDistanceKm)}` : '0'}{' '}
              <span className="text-sm font-bold text-sky-300">KM</span>
            </div>
            <p className="text-xs text-white/70">driven across your trips</p>
          </div>

          <div className="text-right">
            <p className="text-xs font-black text-amber-300">
              {formatEditorialCurrency(data.totalFuelSpent, data.currency)}
            </p>
            <p className="text-[10px] text-white/50">{data.fuelLogsCount} fuel stops</p>
          </div>
        </div>

        <p className="text-[11px] font-medium text-sky-200/80 pt-1 border-t border-white/10">
          {insights.mobilitySub}
        </p>
      </motion.div>
    </div>
  );
};
