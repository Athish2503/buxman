import React from 'react';
import { motion } from 'framer-motion';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialCurrency, useCountUp } from '../wrapped-utils';
import { UserAvatarIcon } from '@/lib/avatar-icons';
import { Sparkles } from 'lucide-react';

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
  const animatedSpent = useCountUp(data.totalSpent, 1400, isActive);
  const formattedSpent = formatEditorialCurrency(animatedSpent, data.currency);

  return (
    <div className="flex flex-col items-center justify-center text-center h-full px-4 space-y-7">
      {/* Glowing Avatar Frame */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={isActive ? { scale: 1, opacity: 1 } : { scale: 0.5, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 350, damping: 22, delay: 0.1 }}
        className="relative"
      >
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 p-1 shadow-[0_0_40px_rgba(236,72,153,0.4)] animate-pulse-glow">
          <div className="w-full h-full rounded-[1.3rem] bg-purple-950/90 backdrop-blur-md flex items-center justify-center">
            <UserAvatarIcon name={data.avatarIcon} className="w-12 h-12 sm:w-14 sm:h-14 text-amber-300" />
          </div>
        </div>
        <span className="absolute -bottom-2 -right-2 p-1.5 rounded-full bg-pink-500 text-white shadow-lg border border-white/20">
          <Sparkles className="w-4 h-4 text-white" />
        </span>
      </motion.div>

      {/* Greeting & Headline */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="space-y-1.5"
      >
        <p className="text-sm font-black uppercase tracking-[0.25em] text-pink-300">
          Hey {data.userName}
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-black tracking-tight text-white leading-tight">
          {insights.greetingSub}
        </h1>
      </motion.div>

      {/* Hero Display Metric: Large Number */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={isActive ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25, delay: 0.35 }}
        className="p-6 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl w-full max-w-xs space-y-1"
      >
        <p className="text-[10px] font-black uppercase tracking-widest text-purple-200">
          Financial Flow
        </p>
        <div className="text-5xl sm:text-6xl font-display font-black tracking-tighter text-amber-300 my-1">
          {formattedSpent}
        </div>
        <p className="text-xs font-bold text-white/80 uppercase tracking-wide">
          moved through your life
        </p>
      </motion.div>

      {/* Micro Info Line */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={isActive ? { opacity: 0.7 } : { opacity: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="text-xs font-semibold text-white/70 uppercase tracking-widest"
      >
        {data.transactionCount} transactions logged • {data.monthName}
      </motion.p>
    </div>
  );
};
