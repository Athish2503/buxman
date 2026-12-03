import React from 'react';
import { motion } from 'framer-motion';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';
import { UserAvatarIcon } from '@/lib/avatar-icons';
import { MOTION_EASE } from '../wrapped-theme';

interface WrappedSlideCoverProps {
  data: MonthlyWrappedData;
  insights: WrappedCopyInsights;
  isActive: boolean;
}

export const WrappedSlideCover: React.FC<WrappedSlideCoverProps> = ({
  data,
  insights,
  isActive,
}) => {
  const animatedSpent = useCountUp(data.totalSpent, 900, isActive);
  const formattedSpent = formatEditorialCurrency(animatedSpent, data.currency);

  return (
    <div className="flex flex-col items-center justify-center text-center h-full px-2 space-y-6">
      {/* Avatar Frame */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.25, ease: MOTION_EASE }}
      >
        <div className="w-16 h-16 rounded-2xl bg-[#19191b] border border-white/10 flex items-center justify-center">
          <UserAvatarIcon name={data.avatarIcon} className="w-8 h-8 text-[#3b82f6]" />
        </div>
      </motion.div>

      {/* Title & Subtitle */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.25, delay: 0.06, ease: MOTION_EASE }}
        className="space-y-1.5"
      >
        <p className="text-xs font-medium text-[#a1a1a6]">
          {data.monthName} · {data.userName}
        </p>
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#ededed] leading-tight">
          {insights.greetingSub}
        </h1>
      </motion.div>

      {/* Hero Display Metric */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.25, delay: 0.12, ease: MOTION_EASE }}
        className="p-6 rounded-xl bg-[#19191b] border border-white/10 w-full max-w-xs space-y-1.5"
      >
        <p className="text-xs font-medium text-[#a1a1a6]">
          Total flow
        </p>
        <div className="text-4xl sm:text-5xl font-medium tracking-tight text-[#ededed] tabular-nums py-1">
          {formattedSpent}
        </div>
        <p className="text-xs text-[#85858b] font-mono tabular-nums">
          {data.transactionCount} entries logged
        </p>
      </motion.div>
    </div>
  );
};
