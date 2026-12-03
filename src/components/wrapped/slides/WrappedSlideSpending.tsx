import React from 'react';
import { motion } from 'framer-motion';
import { Wallet, TrendingUp, TrendingDown, Store, PieChart } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';
import { MOTION_EASE } from '../wrapped-theme';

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
  const animatedCategoryAmount = useCountUp(topCatAmount, 800, isActive);
  const formattedCategoryAmount = formatEditorialCurrency(animatedCategoryAmount, data.currency);

  return (
    <div className="flex flex-col justify-center h-full space-y-4 text-white text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white w-fit"
      >
        <Wallet className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Spending</span>
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
        className="font-display text-2xl font-bold tracking-tight leading-tight text-white"
      >
        {insights.spendingHeadline}
      </motion.h2>

      {/* Top Category Card */}
      {data.topCategory ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
          className="p-5 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/80 flex items-center gap-1.5">
              <PieChart className="w-3.5 h-3.5 text-white" strokeWidth={1.75} /> Top category
            </span>
            <span className="text-xs font-semibold text-[#383BB5] bg-white px-2.5 py-0.5 rounded-full tabular-nums">
              {data.topCategory.percentage}% of total
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-lg font-semibold text-white truncate">
              {data.topCategory.name}
            </span>
            <span className="font-display text-2xl font-semibold text-white tabular-nums shrink-0">
              {formattedCategoryAmount}
            </span>
          </div>

          <div className="h-2 w-full bg-white/20 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={isActive ? { width: `${data.topCategory.percentage}%` } : { width: 0 }}
              transition={{ duration: 0.45, delay: 0.2, ease: MOTION_EASE }}
              className="h-full bg-white rounded-full"
            />
          </div>
        </motion.div>
      ) : (
        <div className="p-4 rounded-[20px] bg-white/12 border border-white/20 text-xs text-white/80">
          No dominant spending category identified for this period.
        </div>
      )}

      {/* Top Vendor */}
      {data.topVendor && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.15, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[12px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4 text-white" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-white/75">Top vendor</p>
              <p className="text-sm font-semibold text-white truncate">{data.topVendor.name}</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="font-display text-sm font-semibold text-white tabular-nums">
              {formatEditorialCurrency(data.topVendor.amount, data.currency)}
            </p>
            <p className="text-xs text-white/75 tabular-nums">
              {data.topVendor.count} visits
            </p>
          </div>
        </motion.div>
      )}

      {/* MoM Change */}
      {data.spendingTrendPct !== null && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.2, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-[12px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            {data.spendingTrendPct > 0 ? (
              <TrendingUp className="w-4 h-4 text-[#FFE082]" strokeWidth={1.75} />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#A7F3D0]" strokeWidth={1.75} />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-white tabular-nums">
              {data.spendingTrendPct > 0
                ? `+${data.spendingTrendPct}% vs last month`
                : `${Math.abs(data.spendingTrendPct)}% lower vs last month`}
            </p>
            <p className="text-xs text-white/75 tabular-nums">
              Previous month: {formatEditorialCurrency(data.lastMonthSpent, data.currency)}
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
};
