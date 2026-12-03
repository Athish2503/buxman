import React from 'react';
import { motion } from 'framer-motion';
import { Utensils, Compass } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';
import { MOTION_EASE } from '../wrapped-theme';

interface WrappedSlideFoodProps {
  data: MonthlyWrappedData;
  insights: WrappedCopyInsights;
  isActive: boolean;
}

export const WrappedSlideFood: React.FC<WrappedSlideFoodProps> = ({
  data,
  insights,
  isActive,
}) => {
  const animatedFoodSpent = useCountUp(data.totalFoodSpent, 800, isActive);
  const formattedFoodSpent = formatEditorialCurrency(animatedFoodSpent, data.currency);

  return (
    <div className="flex flex-col justify-center h-full space-y-4 text-white text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white w-fit"
      >
        <Utensils className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Dining</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
      >
        <h2 className="font-display text-2xl font-bold tracking-tight leading-tight text-white">
          {insights.foodHeadline}
        </h2>
        <p className="text-xs text-white/80 mt-1">{insights.foodSub}</p>
      </motion.div>

      {/* Main Dining Expenditure Card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
        className="p-5 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-2"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-white/80">Food expenditure</span>
          <span className="text-xs font-semibold text-[#383BB5] bg-white px-2.5 py-0.5 rounded-full tabular-nums">
            {data.diningVisitsCount} visits
          </span>
        </div>

        <div className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight tabular-nums">
          {formattedFoodSpent}
        </div>

        <p className="text-xs text-white/75">
          Across restaurants, cafes, and dining logs
        </p>
      </motion.div>

      {/* Top Restaurant */}
      {data.topRestaurant ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.15, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/80">Most visited</span>
            <span className="text-xs text-white/75 tabular-nums">
              {data.topRestaurant.visits} visits
            </span>
          </div>
          <p className="font-display text-base font-semibold text-white">{data.topRestaurant.name}</p>
          <p className="text-xs text-white/75 tabular-nums">
            Total spent: {formatEditorialCurrency(data.topRestaurant.totalSpent, data.currency)}
          </p>
        </motion.div>
      ) : (
        <div className="p-4 rounded-[20px] bg-white/12 border border-white/20 text-xs text-white/80">
          No top restaurant logged this month.
        </div>
      )}

      {/* Preferred Cuisine */}
      {data.favoriteCuisine && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.2, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2 text-white/80">
            <Compass className="w-4 h-4 text-[#FFE082]" strokeWidth={1.75} />
            <span>Top cuisine</span>
          </div>
          <span className="font-semibold text-white">{data.favoriteCuisine}</span>
        </motion.div>
      )}
    </div>
  );
};
