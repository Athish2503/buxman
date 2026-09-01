import React from 'react';
import { motion } from 'framer-motion';
import { Wallet, TrendingUp, TrendingDown, Store, PieChart } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';

interface WrappedSlideSpendingProps {
  data: MonthlyWrappedData;
  insights: WrappedCopyInsights;
  isActive: boolean;
}

export const WrappedSlideSpending: React.FC<WrappedSlideSpendingProps> = ({
  data,
  insights,
  isActive,
}) => {
  const topCatAmount = data.topCategory ? data.topCategory.amount : 0;
  const animatedCategoryAmount = useCountUp(topCatAmount, 1200, isActive);
  const formattedCategoryAmount = formatEditorialCurrency(animatedCategoryAmount, data.currency);

  return (
    <div className="flex flex-col justify-center h-full space-y-6 text-white text-left px-2">
      {/* Category Pill Tag */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={isActive ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
        transition={{ duration: 0.4 }}
      >
        <span className="px-3.5 py-1.5 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 w-max backdrop-blur-md">
          <Wallet className="w-3.5 h-3.5 text-rose-400" /> Spending Insight
        </span>
      </motion.div>

      {/* Editorial Dynamic Headline */}
      <motion.h2
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-3xl sm:text-4xl font-display font-black tracking-tight leading-tight"
      >
        {insights.spendingHeadline}
      </motion.h2>

      {/* Dominant Category Hero Card */}
      {data.topCategory ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={isActive ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25, delay: 0.25 }}
          className="p-6 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl space-y-3 relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-rose-400" /> Top Spending Category
            </span>
            <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">
              {data.topCategory.percentage}% of total
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <span className="text-2xl sm:text-3xl font-display font-black text-white">
              {data.topCategory.name}
            </span>
            <span className="text-3xl sm:text-4xl font-display font-black text-amber-300 tracking-tighter">
              {formattedCategoryAmount}
            </span>
          </div>

          {/* Progress Visual Bar */}
          <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={isActive ? { width: `${data.topCategory.percentage}%` } : { width: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full shadow-glow"
            />
          </div>
        </motion.div>
      ) : (
        <div className="p-5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/60">
          No dominant spending category identified for this period.
        </div>
      )}

      {/* Supporting Metric: Top Vendor */}
      {data.topVendor && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
          transition={{ duration: 0.4, delay: 0.35 }}
          className="p-4 rounded-2xl bg-black/30 backdrop-blur-md border border-white/15 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-300">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-purple-300">Top Visited Vendor</p>
              <p className="text-base font-black text-white">{data.topVendor.name}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-black text-amber-300">{data.topVendor.count} visits</p>
            <p className="text-[11px] font-medium text-white/70">
              {formatEditorialCurrency(data.topVendor.amount, data.currency)}
            </p>
          </div>
        </motion.div>
      )}

      {/* MoM Change Insight */}
      {data.spendingTrendPct !== null && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
          transition={{ duration: 0.4, delay: 0.45 }}
          className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3"
        >
          {data.spendingTrendPct > 0 ? (
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          ) : (
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <TrendingDown className="w-5 h-5" />
            </div>
          )}
          <div>
            <p className="text-xs font-black text-white">
              {data.spendingTrendPct > 0
                ? `↑ ${data.spendingTrendPct}% higher than previous month`
                : `↓ ${Math.abs(data.spendingTrendPct)}% lower than previous month`}
            </p>
            <p className="text-[11px] text-white/60">
              Previous month total: {formatEditorialCurrency(data.lastMonthSpent, data.currency)}
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
};
