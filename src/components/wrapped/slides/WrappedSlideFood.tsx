import React from 'react';
import { motion } from 'framer-motion';
import { Utensils, Heart, Sparkles, MapPin, Compass } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';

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
  const animatedFoodSpent = useCountUp(data.totalFoodSpent, 1200, isActive);
  const formattedFoodSpent = formatEditorialCurrency(animatedFoodSpent, data.currency);

  return (
    <div className="flex flex-col justify-center h-full space-y-6 text-white text-left px-2">
      {/* Category Pill Tag */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={isActive ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
        transition={{ duration: 0.4 }}
      >
        <span className="px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 w-max backdrop-blur-md">
          <Utensils className="w-3.5 h-3.5 text-amber-400" /> Culinary Journey
        </span>
      </motion.div>

      {/* Editorial Headline */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <h2 className="text-3xl sm:text-4xl font-display font-black tracking-tight leading-tight">
          {insights.foodHeadline}
        </h2>
        <p className="text-xs font-semibold text-amber-200/80 mt-1 uppercase tracking-wider">
          {insights.foodSub}
        </p>
      </motion.div>

      {/* Main Dining Expenditure Hero Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={isActive ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 350, damping: 25, delay: 0.25 }}
        className="p-6 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl space-y-2 relative overflow-hidden"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-amber-300">
            Total Food Expenditure
          </span>
          <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
            {data.diningVisitsCount} experiences
          </span>
        </div>

        <div className="text-4xl sm:text-5xl font-display font-black text-amber-300 tracking-tighter pt-1">
          {formattedFoodSpent}
        </div>

        <p className="text-xs text-white/70">
          spent across restaurants, cafes & dining logs
        </p>
      </motion.div>

      {/* Top Restaurant Spotlight */}
      {data.topRestaurant ? (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
          transition={{ duration: 0.4, delay: 0.35 }}
          className="p-4 rounded-2xl bg-amber-950/40 backdrop-blur-md border border-amber-500/30 space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1">
              <Heart className="w-3 h-3 text-rose-400 fill-rose-400" /> Favorite Spot
            </span>
            <span className="text-xs font-bold text-amber-300">
              {data.topRestaurant.visits} visits
            </span>
          </div>
          <p className="text-xl font-black text-white">{data.topRestaurant.name}</p>
          <p className="text-xs text-white/70">
            Total spent here: {formatEditorialCurrency(data.topRestaurant.totalSpent, data.currency)}
          </p>
        </motion.div>
      ) : (
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/60">
          No top restaurant logged this month.
        </div>
      )}

      {/* Favorite Cuisine */}
      {data.favoriteCuisine && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
          transition={{ duration: 0.4, delay: 0.45 }}
          className="p-3.5 rounded-2xl bg-black/30 backdrop-blur-md border border-white/15 flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-white/80">Preferred Cuisine</span>
          </div>
          <span className="font-black text-amber-300 text-sm">{data.favoriteCuisine}</span>
        </motion.div>
      )}
    </div>
  );
};
