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
    <div className="flex flex-col justify-center h-full space-y-4 text-white text-left">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white w-fit"
      >
        <Dumbbell className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Fitness</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.24, delay: 0.05, ease: MOTION_EASE }}
      >
        <h2 className="font-display text-2xl font-bold tracking-tight leading-tight text-white">
          {insights.fitnessHeadline}
        </h2>
        <p className="text-xs text-white/80 mt-1">{insights.fitnessSub}</p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.1, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-1"
        >
          <p className="text-xs font-medium text-white/80">Workouts</p>
          <div className="font-display text-3xl font-semibold tracking-tight text-white tabular-nums">
            {animatedWorkouts}
          </div>
          <p className="text-xs text-white/75">sessions</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.14, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-1"
        >
          <p className="text-xs font-medium text-white/80">Total volume</p>
          <div className="font-display text-3xl font-semibold tracking-tight text-white tabular-nums">
            {data.totalVolumeKg > 0 ? formatEditorialNumber(data.totalVolumeKg) : '0'}
            <span className="text-xs font-normal text-white/75 ml-1">kg</span>
          </div>
          <p className="text-xs text-white/75 tabular-nums">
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
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm space-y-1"
        >
          <p className="text-xs font-medium text-white/80">Volume equivalent</p>
          <p className="text-sm text-white leading-snug">
            Roughly <span className="font-semibold text-[#A7F3D0] tabular-nums">{elephantCount}</span> African elephants lifted this month.
          </p>
        </motion.div>
      ) : (
        <div className="p-4 rounded-[20px] bg-white/12 border border-white/20 text-xs text-white/80">
          No workout volume recorded this month.
        </div>
      )}

      {/* Top Exercise */}
      {data.topExercise && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.24, delay: 0.22, ease: MOTION_EASE }}
          className="p-4 rounded-[20px] bg-white/12 border border-white/20 backdrop-blur-sm flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2 text-white/80">
            <Flame className="w-4 h-4 text-[#A7F3D0]" strokeWidth={1.75} />
            <span>Top exercise</span>
          </div>
          <span className="font-semibold text-white tabular-nums">
            {data.topExercise.name} ({data.topExercise.count}×)
          </span>
        </motion.div>
      )}
    </div>
  );
};
