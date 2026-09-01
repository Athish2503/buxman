import React from 'react';
import { motion } from 'framer-motion';
import { Dumbbell, Trophy, Flame, Activity } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { formatEditorialNumber, getElephantEquivalents, useCountUp } from '../wrapped-utils';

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
  const animatedWorkouts = useCountUp(data.workoutCount, 1000, isActive);
  const elephantCount = getElephantEquivalents(data.totalVolumeKg);

  return (
    <div className="flex flex-col justify-center h-full space-y-6 text-white text-left px-2">
      {/* Category Pill Tag */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={isActive ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
        transition={{ duration: 0.4 }}
      >
        <span className="px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 w-max backdrop-blur-md">
          <Dumbbell className="w-3.5 h-3.5 text-emerald-400" /> Physical Discipline
        </span>
      </motion.div>

      {/* Headline & Interpretation */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <h2 className="text-3xl sm:text-4xl font-display font-black tracking-tight leading-tight">
          {insights.fitnessHeadline}
        </h2>
        <p className="text-xs font-semibold text-emerald-200/80 mt-1 uppercase tracking-wider">
          {insights.fitnessSub}
        </p>
      </motion.div>

      {/* Hero Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={isActive ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25, delay: 0.25 }}
          className="p-5 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 text-center space-y-1"
        >
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
            Workouts Logged
          </p>
          <div className="text-5xl font-display font-black tracking-tighter text-white">
            {animatedWorkouts}
          </div>
          <p className="text-[10px] font-bold text-emerald-200/70 uppercase">Sessions</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={isActive ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25, delay: 0.3 }}
          className="p-5 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 text-center space-y-1"
        >
          <p className="text-[10px] font-black uppercase tracking-widest text-cyan-300">
            Total Volume
          </p>
          <div className="text-4xl sm:text-5xl font-display font-black tracking-tighter text-amber-300">
            {data.totalVolumeKg > 0 ? formatEditorialNumber(data.totalVolumeKg) : '0'}{' '}
            <span className="text-xs font-bold text-white/70">kg</span>
          </div>
          <p className="text-[10px] font-bold text-cyan-200/70 uppercase">
            {data.totalVolumeLbs.toLocaleString()} lbs
          </p>
        </motion.div>
      </div>

      {/* Elephant Comparison Card */}
      {data.totalVolumeKg > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="p-4 rounded-2xl bg-emerald-950/50 backdrop-blur-md border border-emerald-400/30 flex items-center gap-3.5"
        >
          <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-300 shrink-0 text-2xl">
            🐘
          </div>
          <div>
            <p className="text-[10px] font-black text-emerald-300 uppercase tracking-widest">
              Heavy Lifter Insight
            </p>
            <p className="text-xs font-bold text-white leading-snug">
              That’s roughly <span className="text-emerald-300 font-black text-sm">{elephantCount} African Elephants</span> lifted this month.
            </p>
          </div>
        </motion.div>
      ) : (
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/60">
          No workout volume recorded this month. Time for your next gym session!
        </div>
      )}

      {/* Signature Move / Primary Muscle */}
      {data.topExercise && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="p-3.5 rounded-2xl bg-black/30 backdrop-blur-md border border-white/15 flex items-center justify-between text-xs"
        >
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-white/80">Signature Move</span>
          </div>
          <span className="font-black text-emerald-300 text-sm">{data.topExercise.name} ({data.topExercise.count}x)</span>
        </motion.div>
      )}
    </div>
  );
};
