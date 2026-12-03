import React from 'react';
import { motion } from 'framer-motion';
import { Dumbbell, Flame } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialNumber, getElephantEquivalents, useCountUp } from '../wrapped-utils';
import { MOTION_EASE } from '../wrapped-theme';

interface WrappedSlideFitnessProps {
  data: MonthlyWrappedData;
  insights: WrappedCopyInsights;
  isActive: boolean;
}

export const WrappedSlideFitness: React.FC<WrappedSlideFitnessProps> = ({
  data,
  insights,
  isActive,
}) => {
  const animatedWorkouts = useCountUp(data.workoutCount, 700, isActive);
  const elephantCount = getElephantEquivalents(data.totalVolumeKg);

  return (
    <div className="flex flex-col justify-center h-full space-y-5 text-[#ededed] text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="flex items-center gap-2 text-xs font-medium text-[#4cc38a]"
      >
        <Dumbbell className="w-4 h-4" strokeWidth={1.6} />
        <span>Fitness</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
      >
        <h2 className="text-2xl sm:text-3xl font-medium tracking-tight leading-tight text-[#ededed]">
          {insights.fitnessHeadline}
        </h2>
        <p className="text-xs text-[#a1a1a6] mt-1">{insights.fitnessSub}</p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
          className="p-4 rounded-xl bg-[#19191b] border border-white/10 space-y-1"
        >
          <p className="text-xs text-[#a1a1a6]">Workouts</p>
          <div className="text-3xl font-medium tracking-tight text-[#ededed] tabular-nums">
            {animatedWorkouts}
          </div>
          <p className="text-xs font-mono text-[#85858b]">sessions</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.14, ease: MOTION_EASE }}
          className="p-4 rounded-xl bg-[#19191b] border border-white/10 space-y-1"
        >
          <p className="text-xs text-[#a1a1a6]">Total volume</p>
          <div className="text-3xl font-medium tracking-tight text-[#ededed] tabular-nums">
            {data.totalVolumeKg > 0 ? formatEditorialNumber(data.totalVolumeKg) : '0'}
            <span className="text-xs font-normal text-[#85858b] ml-1">kg</span>
          </div>
          <p className="text-xs font-mono text-[#85858b] tabular-nums">
            {data.totalVolumeLbs.toLocaleString()} lbs
          </p>
        </motion.div>
      </div>

      {/* Volume Comparison */}
      {data.totalVolumeKg > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.18, ease: MOTION_EASE }}
          className="p-4 rounded-xl bg-[#19191b] border border-white/10 space-y-1"
        >
          <p className="text-xs text-[#a1a1a6]">Volume equivalent</p>
          <p className="text-sm text-[#ededed] leading-snug">
            Roughly <span className="font-medium text-[#4cc38a] tabular-nums">{elephantCount}</span> African elephants lifted this month.
          </p>
        </motion.div>
      ) : (
        <div className="p-4 rounded-xl bg-[#19191b] border border-white/10 text-xs text-[#a1a1a6]">
          No workout volume recorded this month.
        </div>
      )}

      {/* Top Exercise */}
      {data.topExercise && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.22, ease: MOTION_EASE }}
          className="p-3.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2 text-[#a1a1a6]">
            <Flame className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.6} />
            <span>Top exercise</span>
          </div>
          <span className="font-medium text-[#ededed] tabular-nums">
            {data.topExercise.name} ({data.topExercise.count}×)
          </span>
        </motion.div>
      )}
    </div>
  );
};
