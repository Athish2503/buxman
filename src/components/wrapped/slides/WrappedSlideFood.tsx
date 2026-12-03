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
    <div className="flex flex-col justify-center h-full space-y-5 text-[#ededed] text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="flex items-center gap-2 text-xs font-medium text-[#e89c2e]"
      >
        <Utensils className="w-4 h-4" strokeWidth={1.6} />
        <span>Dining</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
      >
        <h2 className="text-2xl sm:text-3xl font-medium tracking-tight leading-tight text-[#ededed]">
          {insights.foodHeadline}
        </h2>
        <p className="text-xs text-[#a1a1a6] mt-1">{insights.foodSub}</p>
      </motion.div>

      {/* Main Dining Expenditure Card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
        className="p-5 rounded-xl bg-[#19191b] border border-white/10 space-y-2"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#a1a1a6]">Food expenditure</span>
          <span className="text-xs font-mono text-[#a1a1a6] tabular-nums">
            {data.diningVisitsCount} visits
          </span>
        </div>

        <div className="text-3xl sm:text-4xl font-medium text-[#ededed] tracking-tight tabular-nums">
          {formattedFoodSpent}
        </div>

        <p className="text-xs text-[#85858b]">
          Across restaurants, cafes, and dining logs
        </p>
      </motion.div>

      {/* Top Restaurant */}
      {data.topRestaurant ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.15, ease: MOTION_EASE }}
          className="p-4 rounded-xl bg-[#19191b] border border-white/10 space-y-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#a1a1a6]">Most visited</span>
            <span className="text-xs font-mono text-[#a1a1a6] tabular-nums">
              {data.topRestaurant.visits} visits
            </span>
          </div>
          <p className="text-base font-medium text-[#ededed]">{data.topRestaurant.name}</p>
          <p className="text-xs text-[#85858b] tabular-nums">
            Total spent: {formatEditorialCurrency(data.topRestaurant.totalSpent, data.currency)}
          </p>
        </motion.div>
      ) : (
        <div className="p-4 rounded-xl bg-[#19191b] border border-white/10 text-xs text-[#a1a1a6]">
          No top restaurant logged this month.
        </div>
      )}

      {/* Preferred Cuisine */}
      {data.favoriteCuisine && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.2, ease: MOTION_EASE }}
          className="p-3.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2 text-[#a1a1a6]">
            <Compass className="w-4 h-4 text-[#e89c2e]" strokeWidth={1.6} />
            <span>Top cuisine</span>
          </div>
          <span className="font-medium text-[#ededed]">{data.favoriteCuisine}</span>
        </motion.div>
      )}
    </div>
  );
};
