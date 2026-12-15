import React from 'react';
import { motion } from 'framer-motion';
import { Receipt } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';
import { UserAvatarIcon } from '@/lib/avatar-icons';
import { Bux } from '@/components/brand/Bux';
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
    <div className="flex flex-col items-center justify-center text-center h-full px-2 space-y-6 text-white">
      {/* Mascot Celebrate */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.25, ease: MOTION_EASE }}
      >
        <div className="relative flex items-center justify-center">
          <Bux pose="celebrate" size={112} surface="indigo" decorative />
          <div className="absolute -bottom-1 -right-2 w-8 h-8 rounded-full bg-white/20 ring-2 ring-white/30 flex items-center justify-center backdrop-blur-sm">
            <UserAvatarIcon iconId={data.avatarIcon} className="w-4 h-4 text-white" />
          </div>
        </div>
      </motion.div>

      {/* Title & Subtitle */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.25, delay: 0.06, ease: MOTION_EASE }}
        className="space-y-1.5"
      >
        <p className="text-xs font-medium text-white/80">
          {data.monthName} · {data.userName}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
          {insights.greetingSub}
        </h1>
      </motion.div>

      {/* Frosted Hero Metric Card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.25, delay: 0.12, ease: MOTION_EASE }}
        className="p-6 rounded-[24px] bg-white/12 border border-white/20 backdrop-blur-sm w-full max-w-xs space-y-3"
      >
        <p className="text-xs font-medium text-white/80">
          Total flow this month
        </p>
        <div className="font-display text-[40px] sm:text-[44px] font-semibold tracking-tight text-white leading-none tabular-nums py-1">
          {formattedSpent}
        </div>
        <div className="flex justify-center pt-1">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-xs font-medium text-white tabular-nums">
            <Receipt className="w-3.5 h-3.5" strokeWidth={1.75} />
            {data.transactionCount} {data.transactionCount === 1 ? 'entry' : 'entries'} logged
          </span>
        </div>
      </motion.div>
    </div>
  );
};
