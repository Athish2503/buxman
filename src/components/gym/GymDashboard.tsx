import React, { useState, useEffect } from 'react';
import {
  Dumbbell, Flame, Scale, Camera, Plus, Trophy,
  Calendar, Clock, Trash2, Activity, ArrowUpRight, ArrowDownRight,
  Play, ChevronDown, ChevronUp, Share2, RotateCcw, Sparkles, Target, Zap, Edit3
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

  // Compute Weekly Stats
  const now = new Date();
  const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
  const thisWeekLogs = workoutLogs.filter(w => new Date(w.date) >= startOfWeek);
  const totalVolumeThisWeek = thisWeekLogs.reduce((sum, w) => sum + (w.totalVolumeKg || 0), 0);

  // Compute Personal Records (PRs)
  let topLiftWeight = 0;
  let topLiftName = '';
  workoutLogs.forEach((log) => {
    log.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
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
      <div className="grid grid-cols-3 gap-2">
        <Button
          onClick={() => {
            haptics.medium();
            setIsLiveWorkoutOpen(true);
          }}
          className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl h-12 flex items-center justify-center gap-1.5 font-bold shadow-lg shadow-emerald-500/20 text-xs"
        >
          <Zap className="w-4 h-4 fill-current" /> Live Workout
        </Button>

        <Button
          onClick={() => {
            haptics.medium();
            setIsGymFormOpen(true);
          }}
          variant="outline"
          className="border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-400 rounded-2xl h-12 flex items-center justify-center gap-1.5 font-bold text-xs"
        >
          <Plus className="w-4 h-4" /> Quick Log
        </Button>

        <Button
          onClick={() => {
            haptics.medium();
            setIsWeightModalOpen(true);
          }}
          variant="outline"
          className="border-border/60 hover:bg-muted/50 text-foreground rounded-2xl h-12 flex items-center justify-center gap-1.5 font-bold text-xs"
        >
          <Scale className="w-4 h-4" /> Weight Goal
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

          {workoutLogs.length === 0 ? (
            <div className="text-center py-12 bg-card/40 border border-border/40 rounded-2xl p-6">
              <Dumbbell className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-50" />
              <h4 className="text-sm font-semibold text-foreground">No workouts completed yet</h4>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1 mb-4">
                Hit "Live Workout" to start tracking sets, reps, and rest timers in real-time.
              </p>
              <Button
                onClick={() => setIsLiveWorkoutOpen(true)}
                className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold"
              >
                Start Live Workout
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {workoutLogs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <div
                    key={log.id}
                    className="bg-card/70 border border-border/50 rounded-2xl p-4 space-y-3 hover:border-emerald-500/40 transition-all cursor-pointer shadow-sm"
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-base text-foreground">{log.name}</h4>
                          <span className="text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                            {log.exercises.length} Exercises
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 font-mono">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                            {new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                            {log.durationMinutes} min
                          </span>
                          <span className="text-emerald-400 font-bold">
                            {log.totalVolumeKg.toLocaleString()} kg
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingLogId(log.id);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded-lg"
                          title="Delete workout"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <div className="p-1.5 text-muted-foreground">
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                      </div>
                    </div>

                    {/* Summary Chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {log.exercises.map((ex, i) => (
                        <span
                          key={i}
                          className="text-[11px] bg-muted/60 text-foreground px-2.5 py-1 rounded-lg border border-border/40 font-medium"
                        >
                          {ex.exerciseName} ({ex.sets.length} sets)
                        </span>
                      ))}
                    </div>

                    {/* EXPANDED SET DETAILS */}
                    {isExpanded && (
                      <div
                        className="pt-3 border-t border-border/40 space-y-3 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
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
        onOpenChange={setIsGymFormOpen}
        onSuccess={refreshData}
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
