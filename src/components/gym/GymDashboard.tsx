import React, { useState, useEffect } from 'react';
import {
  Dumbbell, Flame, Scale, Camera, Plus, Trophy,
  Calendar, Clock, Trash2, Activity, ArrowUpRight, ArrowDownRight,
  Play, ChevronDown, ChevronUp, Share2, RotateCcw, Sparkles, Target, Zap, Edit3, Pencil, Footprints, Medal
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import { Button } from '@/components/ui/button';
import { WorkoutLog, BodyMetricLog, WorkoutRoutine } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { GymEntryForm } from './GymEntryForm';
import { WeightTrackerModal } from './WeightTrackerModal';
import { ProgressPhotoGallery } from './ProgressPhotoGallery';
import { RoutineManager } from './RoutineManager';
import { ActiveWorkoutLogger } from './ActiveWorkoutLogger';
import { MuscleHeatmap } from './MuscleHeatmap';
import { WorkoutShareCard } from './WorkoutShareCard';
import { toast } from 'sonner';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export const GymDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'workouts' | 'routines' | 'weight' | 'photos'>('workouts');
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>(() => gymService.getWorkoutLogs());
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetricLog[]>(() => gymService.getBodyMetrics());
  const [activeWorkout, setActiveWorkout] = useState<WorkoutLog | null>(() => gymService.getActiveWorkout());
  const [targetWeight, setTargetWeight] = useState<number | null>(() => gymService.getTargetWeight());

  // UI States & Modals
  const [isGymFormOpen, setIsGymFormOpen] = useState<boolean>(false);
  const [isWeightModalOpen, setIsWeightModalOpen] = useState<boolean>(false);
  const [isLiveWorkoutOpen, setIsLiveWorkoutOpen] = useState<boolean>(() => gymService.getActiveWorkout() !== null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [sharingLog, setSharingLog] = useState<WorkoutLog | null>(null);
  const [isCancelBannerOpen, setIsCancelBannerOpen] = useState<boolean>(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [editingWeightMetric, setEditingWeightMetric] = useState<BodyMetricLog | null>(null);
  const [editingLog, setEditingLog] = useState<WorkoutLog | null>(null);

  const refreshData = () => {
    setWorkoutLogs(gymService.getWorkoutLogs());
    setBodyMetrics(gymService.getBodyMetrics());
    const currentActive = gymService.getActiveWorkout();
    setActiveWorkout(currentActive);
    setTargetWeight(gymService.getTargetWeight());
  };

  const handleStartLiveWorkout = () => {
    haptics.medium();
    window.dispatchEvent(new CustomEvent('start-live-workout'));
  };

  useEffect(() => {
    if (sessionStorage.getItem('pixel_gym_auto_open_live') === 'true') {
      sessionStorage.removeItem('pixel_gym_auto_open_live');
      handleStartLiveWorkout();
    }
  }, []);

  useEffect(() => {
    const handleUpdate = () => refreshData();
    window.addEventListener('gym-updated', handleUpdate);
    return () => {
      window.removeEventListener('gym-updated', handleUpdate);
    };
  }, []);

  // Activity Feed Filter state
  const [feedCategory, setFeedCategory] = useState<'ALL' | 'Gym' | 'Sports' | 'Cardio'>('ALL');

  // Compute Weekly Stats
  const now = new Date();
  const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
  const thisWeekLogs = workoutLogs.filter(w => new Date(w.date) >= startOfWeek);
  const totalVolumeThisWeek = thisWeekLogs.reduce((sum, w) => sum + (w.totalVolumeKg || 0), 0);
  const totalDistanceThisWeek = thisWeekLogs.reduce((sum, w) => sum + (w.distanceKm || 0), 0);
  const totalCaloriesThisWeek = thisWeekLogs.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);

  // Compute Personal Records (PRs)
  let topLiftWeight = 0;
  let topLiftName = '';
  workoutLogs.forEach((log) => {
    log.exercises?.forEach((ex) => {
      ex.sets?.forEach((s) => {
        if (s.weightKg > topLiftWeight) {
          topLiftWeight = s.weightKg;
          topLiftName = ex.exerciseName;
        }
      });
    });
  });

  // Latest weight & delta
  const latestMetric = bodyMetrics[bodyMetrics.length - 1];
  const previousMetric = bodyMetrics.length >= 2 ? bodyMetrics[bodyMetrics.length - 2] : null;
  const weightDelta = latestMetric && previousMetric ? latestMetric.weightKg - previousMetric.weightKg : 0;

  // Launch routine as live workout
  const handleStartRoutine = (routine: WorkoutRoutine) => {
    haptics.medium();
    const newSession: WorkoutLog = {
      id: 'wk_' + Date.now(),
      name: routine.name,
      date: new Date().toISOString(),
      startTime: new Date().toISOString(),
      durationMinutes: 0,
      exercises: routine.templateExercises.map((te) => ({
        exerciseId: te.exerciseId,
        exerciseName: te.exerciseName,
        primaryMuscle: te.primaryMuscle,
        sets: Array.from({ length: te.defaultSets }).map((_, idx) => ({
          id: 'set_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substr(2, 4),
          setNumber: idx + 1,
          weightKg: 20,
          reps: te.defaultTargetReps,
          completed: false,
        })),
      })),
      totalVolumeKg: 0,
    };
    gymService.saveActiveWorkout(newSession);
    setActiveWorkout(newSession);
    setIsLiveWorkoutOpen(true);
  };

  // Repeat a past workout
  const handleRepeatWorkout = (log: WorkoutLog) => {
    haptics.medium();
    const repeated: WorkoutLog = {
      id: 'wk_' + Date.now(),
      name: log.name,
      date: new Date().toISOString(),
      startTime: new Date().toISOString(),
      durationMinutes: 0,
      exercises: log.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s, idx) => ({
          ...s,
          id: 'set_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substr(2, 4),
          completed: false,
        })),
      })),
      totalVolumeKg: 0,
    };
    gymService.saveActiveWorkout(repeated);
    setActiveWorkout(repeated);
    setIsLiveWorkoutOpen(true);
    toast.success(`Duplicated "${log.name}" into live session!`);
  };

  const handleDeleteWorkout = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    gymService.deleteWorkoutLog(id);
    toast.success('Workout deleted');
    refreshData();
  };

  // Recharts weight data
  const chartData = bodyMetrics.map((m) => ({
    date: m.date.slice(5),
    weight: m.weightKg,
    bodyFat: m.bodyFatPercentage,
  }));

  return (
    <div className="space-y-5 pb-20">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <Dumbbell className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-400" />
            Gym & Fitness
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Log workouts, track daily body weight, and measure transformation.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            onClick={handleStartLiveWorkout}
            className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl h-10 px-4 font-bold shadow-lg shadow-emerald-500/20 text-xs flex items-center gap-1.5 shrink-0"
          >
            <Zap className="w-4 h-4 fill-current" /> Live Session
          </Button>
        </div>
      </div>

      {/* ACTIVE WORKOUT PERSISTENT BANNER (If session in progress) */}
      {activeWorkout && (
        <div className="bg-gradient-to-r from-emerald-950/80 via-slate-900 to-slate-900 border border-emerald-500/50 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg shadow-emerald-500/10">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping shrink-0" />
            <div>
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 flex-wrap">
                <span className="tracking-wide">WORKOUT IN PROGRESS</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md font-mono">
                  {activeWorkout.exercises.length} Exercises
                </span>
              </div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {activeWorkout.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              onClick={() => setIsCancelBannerOpen(true)}
              size="sm"
              variant="outline"
              className="border-destructive/40 text-destructive hover:bg-destructive/10 font-bold rounded-xl text-xs px-3 h-9 flex-1 sm:flex-none"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              Cancel
            </Button>

            <Button
              onClick={handleStartLiveWorkout}
              size="sm"
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold rounded-xl text-xs px-4 h-9 flex-1 sm:flex-none whitespace-nowrap"
            >
              Resume Live Workout
            </Button>
          </div>
        </div>
      )}

      {/* Hero Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Workouts this week */}
        <div className="bg-card/70 border border-border/50 rounded-2xl p-3.5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-semibold">This Week</span>
            <Flame className="w-4 h-4 text-orange-400" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-black text-foreground">{thisWeekLogs.length} Sessions</div>
            <span className="text-[10px] text-emerald-400 font-medium">Goal: 4/week</span>
          </div>
        </div>

        {/* Current Body Weight & Target */}
        <div className="bg-card/70 border border-border/50 rounded-2xl p-3.5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-semibold">Body Weight</span>
            <Scale className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-black text-foreground">
              {latestMetric ? `${latestMetric.weightKg} kg` : '--'}
            </div>
            {targetWeight ? (
              <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-0.5">
                <Target className="w-3 h-3 inline" /> Goal: {targetWeight} kg
              </span>
            ) : weightDelta !== 0 ? (
              <span className={`text-[10px] font-medium flex items-center gap-0.5 ${weightDelta < 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {weightDelta < 0 ? <ArrowDownRight className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                {Math.abs(weightDelta).toFixed(1)} kg delta
              </span>
            ) : null}
          </div>
        </div>

        {/* Weekly Volume */}
        <div className="bg-card/70 border border-border/50 rounded-2xl p-3.5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-semibold">Volume Lifted</span>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-black text-foreground">
              {(totalVolumeThisWeek / 1000).toFixed(1)}k kg
            </div>
            <span className="text-[10px] text-muted-foreground font-medium">This week total</span>
          </div>
        </div>

        {/* Top Personal Record */}
        <div className="bg-card/70 border border-border/50 rounded-2xl p-3.5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-semibold">Top Lift PR</span>
            <Sparkles className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-black text-foreground">
              {topLiftWeight > 0 ? `${topLiftWeight} kg` : '--'}
            </div>
            <span className="text-[10px] text-muted-foreground font-medium truncate block">
              {topLiftName || 'All time max'}
            </span>
          </div>
        </div>
      </div>

      {/* Primary Action Hero Bar */}
      <div className="grid grid-cols-2 gap-3">
        <Button
          onClick={() => {
            haptics.medium();
            setEditingLog(null);
            setIsGymFormOpen(true);
          }}
          className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl h-12 flex items-center justify-center gap-1.5 font-bold shadow-lg shadow-emerald-500/20 text-xs"
        >
          <Plus className="w-4.5 h-4.5" /> Quick Log Session
        </Button>

        <Button
          onClick={() => {
            haptics.medium();
            setIsWeightModalOpen(true);
          }}
          variant="outline"
          className="border-border/60 hover:bg-muted/50 text-foreground rounded-2xl h-12 flex items-center justify-center gap-1.5 font-bold text-xs"
        >
          <Scale className="w-4.5 h-4.5 text-emerald-400" /> Weight Goal
        </Button>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex gap-2 border-b border-border/50 pb-2 overflow-x-auto scrollbar-none">
        {[
          { id: 'workouts', label: 'Workout History' },
          { id: 'routines', label: 'Routines' },
          { id: 'weight', label: 'Weight Chart' },
          { id: 'photos', label: 'Progress Photos' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB CONTENT: WORKOUT HISTORY */}
      {activeTab === 'workouts' && (
        <div className="space-y-4">
          {/* Muscle Heatmap Split */}
          <MuscleHeatmap logs={workoutLogs} />

          {/* Activity Category Feed Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'ALL', label: 'All Activities', icon: Zap },
              { id: 'Gym', label: 'Gym Strength', icon: Dumbbell },
              { id: 'Sports', label: 'Sports & Badminton', icon: Trophy },
              { id: 'Cardio', label: 'Run, Walk & Biking', icon: Activity },
            ].map((f) => {
              const Icon = f.icon;
              const isSel = feedCategory === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { haptics.selection(); setFeedCategory(f.id as any); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5 ${
                    isSel
                      ? 'bg-sky-500 text-white border-sky-400 shadow-sm shadow-sky-500/20'
                      : 'bg-muted/40 text-muted-foreground border-border/40 hover:bg-muted/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {f.label}
                </button>
              );
            })}
          </div>

          {workoutLogs.length === 0 ? (
            <div className="text-center py-12 bg-card/40 border border-border/40 rounded-2xl p-6">
              <Dumbbell className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-50" />
              <h4 className="text-sm font-semibold text-foreground">No activities logged yet</h4>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1 mb-4">
                Log a workout or sport session (Badminton, Run, Walk, Biking) using Quick Log.
              </p>
              <Button
                onClick={() => {
                  setEditingLog(null);
                  setIsGymFormOpen(true);
                }}
                className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold"
              >
                Log Activity
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {workoutLogs
                .filter((log) => {
                  if (feedCategory === 'ALL') return true;
                  const cat = log.activityCategory;
                  const name = (log.name || '').toLowerCase();
                  if (feedCategory === 'Gym') return cat === 'Gym Strength' || (!cat && log.totalVolumeKg > 0);
                  if (feedCategory === 'Sports') return cat === 'Racket & Ball Sports' || cat === 'Other Sports' || name.includes('badminton') || name.includes('tennis') || name.includes('match');
                  if (feedCategory === 'Cardio') return cat === 'Outdoor & Cardio' || (log.distanceKm || 0) > 0 || name.includes('run') || name.includes('walk') || name.includes('bike');
                  return true;
                })
                .map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  const isSport = log.activityCategory === 'Racket & Ball Sports' || log.activityCategory === 'Other Sports' || log.name.toLowerCase().includes('badminton') || log.name.toLowerCase().includes('tennis');
                  const isCardio = log.activityCategory === 'Outdoor & Cardio' || (log.distanceKm && log.distanceKm > 0);
                  const isMobility = log.activityCategory === 'Mind & Mobility';

                  // Dynamic Styled Icon Container
                  const CategoryIcon = isSport ? Trophy : isCardio ? Activity : isMobility ? Sparkles : Dumbbell;
                  const iconBg = isSport ? 'bg-sky-500/15 text-sky-400 border-sky-500/30' : isCardio ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' : isMobility ? 'bg-purple-500/15 text-purple-400 border-purple-500/30' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';

                  return (
                    <div
                      key={log.id}
                      className="bg-card/70 border border-border/50 rounded-2xl p-3 space-y-2 hover:border-emerald-500/40 transition-all cursor-pointer shadow-sm"
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={cn("w-8 h-8 rounded-xl border flex items-center justify-center shrink-0", iconBg)}>
                            <CategoryIcon className="w-4 h-4" />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-extrabold text-sm text-foreground truncate">{log.name}</h4>
                              {log.activityCategory && (
                                <span className="text-[9px] font-bold bg-muted/60 text-muted-foreground border border-border/40 px-1.5 py-0.5 rounded">
                                  {log.activityCategory}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground font-mono mt-0.5 flex-wrap">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-emerald-400" />
                                {new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                {log.durationMinutes}m
                              </span>

                              {log.distanceKm && log.distanceKm > 0 ? (
                                <span className="text-sky-400 font-bold">
                                  📍 {log.distanceKm} km
                                </span>
                              ) : null}

                              {log.caloriesBurned ? (
                                <span className="text-amber-400 font-bold">
                                  🔥 {log.caloriesBurned} kcal
                                </span>
                              ) : null}

                              {log.totalVolumeKg > 0 ? (
                                <span className="text-emerald-400 font-bold">
                                  {(log.totalVolumeKg / 1000).toFixed(1)}k kg
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons: Edit, Share, Delete, Chevron */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.medium();
                              setEditingLog(log);
                              setIsGymFormOpen(true);
                            }}
                            className="p-1.5 text-muted-foreground hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                            title="Edit activity"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.medium();
                              setSharingLog(log);
                            }}
                            className="p-1.5 text-muted-foreground hover:text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-colors"
                            title="Share card"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingLogId(log.id);
                            }}
                            className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                            title="Delete activity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          <div className="p-1 text-muted-foreground">
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </div>
                        </div>
                      </div>

                      {/* Sport Match Details Badge if present */}
                      {log.sportDetails && (log.sportDetails.opponent || log.sportDetails.score || log.sportDetails.intensity) && (
                        <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground flex-wrap">
                          {log.sportDetails.opponent && (
                            <span className="bg-muted/60 text-foreground px-2.5 py-0.5 rounded-lg border border-border/40 text-[11px] font-bold">
                              👤 Vs {log.sportDetails.opponent}
                            </span>
                          )}
                          {log.sportDetails.score && (
                            <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-bold">
                              🏆 Score: {log.sportDetails.score}
                            </span>
                          )}
                          {log.sportDetails.intensity && (
                            <span className="bg-amber-500/10 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded-lg text-[11px] font-bold">
                              ⚡ {log.sportDetails.intensity} Effort
                            </span>
                          )}
                        </div>
                      )}

                      {/* Collapsed Exercise Summary Line */}
                      {!isExpanded && log.exercises && log.exercises.length > 0 && (
                        <div className="flex items-center justify-between text-xs text-muted-foreground pt-0.5 gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden text-[11px]">
                            <span className="font-semibold text-foreground bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md shrink-0">
                              {log.exercises.length} {log.exercises.length === 1 ? 'Exercise' : 'Exercises'}
                            </span>
                            <span className="truncate text-muted-foreground">
                              {log.exercises.map(e => e.exerciseName).join(' • ')}
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground/70 group-hover:text-emerald-400 font-medium shrink-0">
                            Details →
                          </span>
                        </div>
                      )}

                      {/* EXPANDED SET & EXERCISE DETAILS */}
                      {isExpanded && (
                        <div
                          className="pt-3 border-t border-border/40 space-y-3 text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Exercise Badges List when expanded */}
                          {log.exercises && log.exercises.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pb-1">
                              {log.exercises.map((ex, i) => (
                                <span
                                  key={i}
                                  className="text-[11px] bg-muted/60 text-foreground px-2.5 py-1 rounded-lg border border-border/40 font-medium"
                                >
                                  {ex.exerciseName} {ex.sets && ex.sets.length > 0 ? `(${ex.sets.length} sets)` : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          {log.exercises.map((ex, idx) => (
                            <div key={idx} className="bg-muted/30 border border-border/40 rounded-xl p-3 space-y-2">
                              <div className="flex items-center justify-between font-bold text-foreground">
                                <span>{ex.exerciseName}</span>
                                <span className="text-[10px] text-emerald-400 font-mono">{ex.primaryMuscle}</span>
                              </div>

                              <div className="space-y-1">
                                {ex.sets.map((s, sIdx) => {
                                  // Estimated 1RM formula: Weight * (1 + Reps/30)
                                  const est1RM = Math.round(s.weightKg * (1 + s.reps / 30));
                                  return (
                                    <div
                                      key={sIdx}
                                      className="flex items-center justify-between py-1 border-b border-border/20 text-[11px] font-mono text-muted-foreground"
                                    >
                                      <span>Set {s.setNumber}: <strong className="text-foreground">{s.weightKg} kg</strong> × <strong className="text-foreground">{s.reps} reps</strong></span>
                                      <span className="text-[10px] text-emerald-400/80">Est 1RM: {est1RM}kg</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}

                        {/* Action Buttons inside expanded card */}
                        <div className="flex gap-2 pt-1">
                          <Button
                            size="sm"
                            onClick={() => handleRepeatWorkout(log)}
                            className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-sm"
                          >
                            <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Repeat Workout
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSharingLog(log)}
                            className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-xl text-xs font-bold"
                          >
                            <Share2 className="w-3.5 h-3.5 mr-1.5" /> Share Summary
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: ROUTINES */}
      {activeTab === 'routines' && (
        <RoutineManager onStartRoutine={handleStartRoutine} />
      )}

      {/* TAB CONTENT: WEIGHT & BODY METRICS */}
      {activeTab === 'weight' && (
        <div className="space-y-4">
          <div className="bg-card/70 border border-border/50 rounded-2xl p-4 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-foreground">Body Weight Trend</h4>
                <p className="text-[11px] text-muted-foreground">Historical weigh-ins with target goal curve</p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingWeightMetric(null);
                  setIsWeightModalOpen(true);
                }}
                className="bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-white border border-emerald-500/30 rounded-xl text-xs font-bold"
              >
                + Log Weight / Goal
              </Button>
            </div>

            <div className="h-56 w-full pt-3">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#888888" fontSize={11} tickLine={false} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} stroke="#888888" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.9)',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  {targetWeight && (
                    <ReferenceLine
                      y={targetWeight}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{ value: `Goal: ${targetWeight}kg`, fill: '#10b981', fontSize: 10 }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="weight"
                    stroke="#10b981"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#weightGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card/70 border border-border/50 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-foreground">Log History</h4>
            <div className="space-y-2">
              {bodyMetrics.slice().reverse().map((m) => (
                <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-muted/30 border border-border/40 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-muted-foreground">{m.date}</span>
                    <span className="font-bold text-emerald-400">{m.weightKg} kg</span>
                    {m.bodyFatPercentage && (
                      <span className="text-[11px] text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-md">
                        {m.bodyFatPercentage}% BF
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingWeightMetric(m);
                        setIsWeightModalOpen(true);
                      }}
                      className="p-1 text-muted-foreground hover:text-emerald-400 transition-colors"
                      title="Edit weight log"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        gymService.deleteBodyMetric(m.id);
                        refreshData();
                      }}
                      className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete weight log"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: PROGRESS PHOTOS */}
      {activeTab === 'photos' && <ProgressPhotoGallery />}

      {/* Modals */}
      <GymEntryForm
        open={isGymFormOpen}
        onOpenChange={(open) => {
          setIsGymFormOpen(open);
          if (!open) setEditingLog(null);
        }}
        initialLog={editingLog}
        onSuccess={() => {
          setEditingLog(null);
          refreshData();
        }}
      />
      <WeightTrackerModal
        isOpen={isWeightModalOpen}
        onClose={() => {
          setIsWeightModalOpen(false);
          setEditingWeightMetric(null);
        }}
        onSuccess={refreshData}
        editingMetric={editingWeightMetric}
      />
      <WorkoutShareCard
        log={sharingLog}
        isOpen={!!sharingLog}
        onClose={() => setSharingLog(null)}
      />

      {/* Banner Cancel Confirmation AlertDialog */}
      <AlertDialog open={isCancelBannerOpen} onOpenChange={setIsCancelBannerOpen}>
        <AlertDialogContent className="max-w-xs sm:max-w-md bg-background/95 backdrop-blur-xl border-border/60 rounded-3xl p-5 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              Cancel Active Workout?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Are you sure you want to discard this live session? Current session progress will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <AlertDialogCancel className="rounded-xl text-xs h-10 border-border/60">
              Keep Active Session
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                gymService.saveActiveWorkout(null);
                refreshData();
                setIsCancelBannerOpen(false);
                toast.info('Live workout session cancelled');
              }}
              className="bg-destructive hover:bg-destructive/90 text-white rounded-xl text-xs h-10 font-bold shadow-md shadow-destructive/20"
            >
              Yes, Cancel Session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Log Delete Confirmation AlertDialog */}
      <AlertDialog open={!!deletingLogId} onOpenChange={(o) => !o && setDeletingLogId(null)}>
        <AlertDialogContent className="max-w-xs sm:max-w-md bg-background/95 backdrop-blur-xl border-border/60 rounded-3xl p-5 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              Delete Workout Log?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              This action cannot be undone. This workout log entry will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <AlertDialogCancel className="rounded-xl text-xs h-10 border-border/60">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deletingLogId) {
                  gymService.deleteWorkoutLog(deletingLogId);
                  setDeletingLogId(null);
                  toast.success('Workout deleted');
                  refreshData();
                }
              }}
              className="bg-destructive hover:bg-destructive/90 text-white rounded-xl text-xs h-10 font-bold shadow-md shadow-destructive/20"
            >
              Delete Log
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
