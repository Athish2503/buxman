import React from 'react';
import { WorkoutLog, MuscleGroup } from '@/types/gym';
import { Dumbbell, Activity, PieChart } from 'lucide-react';

interface MuscleHeatmapProps {
  logs: WorkoutLog[];
}

const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  Chest: '#ef4444',     // Red
  Back: '#3b82f6',      // Blue
  Legs: '#10b981',      // Emerald
  Shoulders: '#f59e0b', // Amber
  Biceps: '#8b5cf6',    // Purple
  Triceps: '#ec4899',   // Pink
  Calves: '#14b8a6',    // Teal
  Abs: '#06b6d4',       // Cyan
  Cardio: '#f97316',    // Orange
  'Full Body': '#6366f1', // Indigo
};

export const MuscleHeatmap: React.FC<MuscleHeatmapProps> = ({ logs }) => {
  // Filter logs in last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const recentLogs = logs.filter((l) => new Date(l.date) >= thirtyDaysAgo);

  // Compute total volume & set count per muscle group
  const muscleStats: Record<string, { sets: number; volume: number }> = {};
  let totalSets = 0;

  recentLogs.forEach((log) => {
    log.exercises.forEach((ex) => {
      const muscle = ex.primaryMuscle || 'Full Body';
      if (!muscleStats[muscle]) {
        muscleStats[muscle] = { sets: 0, volume: 0 };
      }
      const setNum = ex.sets.length;
      const vol = ex.sets.reduce((acc, s) => acc + (s.weightKg || 0) * (s.reps || 0), 0);
      muscleStats[muscle].sets += setNum;
      muscleStats[muscle].volume += vol;
      totalSets += setNum;
    });
  });

  const sortedMuscles = Object.entries(muscleStats)
    .map(([muscle, stat]) => ({
      muscle: muscle as MuscleGroup,
      sets: stat.sets,
      volume: stat.volume,
      pct: totalSets > 0 ? Math.round((stat.sets / totalSets) * 100) : 0,
    }))
    .sort((a, b) => b.sets - a.sets);

  if (logs.length === 0 || totalSets === 0) {
    return (
      <div className="bg-card/70 border border-border/50 rounded-2xl p-5 text-center text-muted-foreground text-xs">
        <Activity className="w-8 h-8 mx-auto mb-2 opacity-40 text-emerald-400" />
        Log workouts to see your 30-day muscle group volume distribution!
      </div>
    );
  }

  return (
    <div className="bg-card/70 border border-border/50 rounded-2xl p-4.5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <PieChart className="w-4 h-4 text-emerald-400" />
            30-Day Training Split & Focus
          </h4>
          <p className="text-[11px] text-muted-foreground">
            Distribution of {totalSets} sets logged across muscle groups
          </p>
        </div>
        <span className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
          {recentLogs.length} sessions
        </span>
      </div>

      {/* Visual Multi-Segment Bar */}
      <div className="h-3.5 w-full bg-muted/50 rounded-full overflow-hidden flex">
        {sortedMuscles.map(({ muscle, pct }) => (
          <div
            key={muscle}
            style={{
              width: `${pct}%`,
              backgroundColor: MUSCLE_COLORS[muscle] || '#10b981',
            }}
            title={`${muscle}: ${pct}%`}
            className="h-full transition-all duration-500"
          />
        ))}
      </div>

      {/* Grid of Muscle Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {sortedMuscles.map(({ muscle, sets, volume, pct }) => (
          <div
            key={muscle}
            className="p-2.5 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: MUSCLE_COLORS[muscle] || '#10b981' }}
              />
              <div>
                <div className="font-semibold text-foreground text-[12px]">{muscle}</div>
                <div className="text-[10px] text-muted-foreground">{sets} sets ({pct}%)</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-foreground">
                {(volume / 1000).toFixed(1)}k
              </div>
              <div className="text-[9px] text-muted-foreground">kg vol</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
