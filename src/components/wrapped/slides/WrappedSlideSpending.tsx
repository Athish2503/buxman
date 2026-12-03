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
    <div className="flex flex-col justify-center h-full space-y-5 text-[#ededed] text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="flex items-center gap-2 text-xs font-medium text-[#3b82f6]"
      >
        <Wallet className="w-4 h-4" strokeWidth={1.6} />
        <span>Spending</span>
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
        className="text-2xl sm:text-3xl font-medium tracking-tight leading-tight text-[#ededed]"
      >
        {insights.spendingHeadline}
      </motion.h2>

      {/* Top Category Card */}
      {data.topCategory ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
          className="p-5 rounded-xl bg-[#19191b] border border-white/10 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#a1a1a6] flex items-center gap-1.5">
              <PieChart className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.6} /> Top category
            </span>
            <span className="text-xs font-mono text-[#a1a1a6] tabular-nums">
              {data.topCategory.percentage}% of total
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-medium text-[#ededed] truncate">
              {data.topCategory.name}
            </span>
            <span className="text-2xl font-medium text-[#ededed] tabular-nums shrink-0">
              {formattedCategoryAmount}
            </span>
          </div>

          <div className="h-1.5 w-full bg-[#232325] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={isActive ? { width: `${data.topCategory.percentage}%` } : { width: 0 }}
              transition={{ duration: 0.45, delay: 0.2, ease: MOTION_EASE }}
              className="h-full bg-[#3b82f6] rounded-full"
            />
          </div>
        </motion.div>
      ) : (
        <div className="p-4 rounded-xl bg-[#19191b] border border-white/10 text-xs text-[#a1a1a6]">
          No dominant spending category identified for this period.
        </div>
      )}

      {/* Top Vendor */}
      {data.topVendor && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.15, ease: MOTION_EASE }}
          className="p-4 rounded-xl bg-[#19191b] border border-white/10 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#232325] border border-white/10 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#a1a1a6]">Top vendor</p>
              <p className="text-sm font-medium text-[#ededed] truncate">{data.topVendor.name}</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-medium text-[#ededed] tabular-nums">
              {formatEditorialCurrency(data.topVendor.amount, data.currency)}
            </p>
            <p className="text-xs font-mono text-[#85858b] tabular-nums">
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
          className="p-3.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-3"
        >
          <div className="w-8 h-8 rounded-lg bg-[#232325] border border-white/10 flex items-center justify-center shrink-0">
            {data.spendingTrendPct > 0 ? (
              <TrendingUp className="w-4 h-4 text-[#e5484d]" strokeWidth={1.6} />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.6} />
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-[#ededed] tabular-nums">
              {data.spendingTrendPct > 0
                ? `+${data.spendingTrendPct}% vs last month`
                : `${Math.abs(data.spendingTrendPct)}% lower vs last month`}
            </p>
            <p className="text-xs text-[#85858b] tabular-nums">
              Previous month: {formatEditorialCurrency(data.lastMonthSpent, data.currency)}
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
};
