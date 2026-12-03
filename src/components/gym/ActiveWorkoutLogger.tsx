import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock, Plus, Trash2, Check, Dumbbell, Play, Pause,
  RotateCcw, Sparkles, ChevronDown, ChevronUp, Trophy, ArrowLeft, Music
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { WorkoutLog, LoggedExercise, ExerciseSet, Exercise } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { toast } from '@/lib/toast';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
import { SpotifyGymWidget } from './SpotifyGymWidget';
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

interface ActiveWorkoutLoggerProps {
  initialWorkout?: WorkoutLog | null;
  onFinish: () => void;
  onCancel: () => void;
  onMinimize?: () => void;
}

export const ActiveWorkoutLogger: React.FC<ActiveWorkoutLoggerProps> = ({
  initialWorkout,
  onFinish,
  onCancel,
  onMinimize,
}) => {
  const [workout, setWorkout] = useState<WorkoutLog>(() => {
    if (initialWorkout) return initialWorkout;
    const existing = gymService.getActiveWorkout();
    if (existing) return existing;
    return {
      id: 'wk_' + Date.now(),
      name: 'Gym Session',
      date: new Date().toISOString(),
      startTime: new Date().toISOString(),
      durationMinutes: 0,
      exercises: [],
      totalVolumeKg: 0,
    };
  });

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState<boolean>(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [showSpotifyWidget, setShowSpotifyWidget] = useState<boolean>(true);
  const [workoutNotes, setWorkoutNotes] = useState<string>(workout.notes || '');

  // Collapsible exercises state
  const [collapsedExercises, setCollapsedExercises] = useState<Record<string, boolean>>({});

  const toggleCollapseExercise = (key: string) => {
    haptics.selection();
    setCollapsedExercises((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleCollapseAll = () => {
    haptics.selection();
    const newCollapsed: Record<string, boolean> = {};
    workout.exercises.forEach((ex, idx) => {
      newCollapsed[`${ex.exerciseId}_${idx}`] = true;
    });
    setCollapsedExercises(newCollapsed);
  };

  const handleExpandAll = () => {
    haptics.selection();
    setCollapsedExercises({});
  };

  // Rest Timer State
  const [restTimerSeconds, setRestTimerSeconds] = useState<number | null>(null);
  const [isRestActive, setIsRestActive] = useState<boolean>(false);

  const isTerminatingRef = useRef<boolean>(false);

  // Auto save active workout state on changes
  useEffect(() => {
    if (!isTerminatingRef.current) {
      gymService.saveActiveWorkout(workout);
    }
  }, [workout]);

  // Main Workout Duration Clock
  useEffect(() => {
    const startMs = new Date(workout.startTime).getTime();
    const interval = setInterval(() => {
      const now = Date.now();
      setElapsedSeconds(Math.floor((now - startMs) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [workout.startTime]);

  // Rest Timer Countdown
  useEffect(() => {
    let interval: any = null;
    if (isRestActive && restTimerSeconds !== null && restTimerSeconds > 0) {
      interval = setInterval(() => {
        setRestTimerSeconds((prev) => (prev && prev > 1 ? prev - 1 : 0));
      }, 1000);
    } else if (restTimerSeconds === 0 && isRestActive) {
      setIsRestActive(false);
      haptics.heavy();
      audio.playNotificationSound?.();
      toast.success('Rest timer complete! Time for the next set 💪', {
        duration: 4000,
      });
    }
    return () => clearInterval(interval);
  }, [isRestActive, restTimerSeconds]);

  const startRestTimer = (seconds: number) => {
    setRestTimerSeconds(seconds);
    setIsRestActive(true);
    haptics.light();
  };

  const stopRestTimer = () => {
    setIsRestActive(false);
    setRestTimerSeconds(null);
  };

  // Format MM:SS or HH:MM:SS
  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Handle adding exercise from library
  const handleAddExercise = (exercise: Exercise) => {
    const newLoggedEx: LoggedExercise = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      primaryMuscle: exercise.primaryMuscle,
      sets: [
        { id: 'set_' + Date.now() + '_1', setNumber: 1, weightKg: 20, reps: 10, completed: false }
      ],
    };
    setWorkout((prev) => ({
      ...prev,
      exercises: [...prev.exercises, newLoggedEx],
    }));
    setIsExerciseModalOpen(false);
    toast.success(`Added ${exercise.name}`);
    haptics.medium();
  };

  // Handle set updates
  const handleUpdateSet = (
    exIdx: number,
    setIdx: number,
    field: keyof ExerciseSet,
    value: any
  ) => {
    setWorkout((prev) => {
      const updatedExercises = [...prev.exercises];
      const targetEx = { ...updatedExercises[exIdx] };
      const updatedSets = [...targetEx.sets];
      
      const targetSet = { ...updatedSets[setIdx], [field]: value };
      updatedSets[setIdx] = targetSet;
      targetEx.sets = updatedSets;
      updatedExercises[exIdx] = targetEx;

      // Recalculate total volume
      let totalVol = 0;
      updatedExercises.forEach((ex) => {
        ex.sets.forEach((s) => {
          if (s.completed) totalVol += s.weightKg * s.reps;
        });
      });

      return {
        ...prev,
        exercises: updatedExercises,
        totalVolumeKg: totalVol,
      };
    });
  };

  const handleToggleSetComplete = (exIdx: number, setIdx: number) => {
    const isCompleted = workout.exercises[exIdx].sets[setIdx].completed;
    handleUpdateSet(exIdx, setIdx, 'completed', !isCompleted);
    haptics.medium();
    if (!isCompleted) {
      // Trigger default 60s rest timer
      startRestTimer(60);
    }
  };

  const handleAddSet = (exIdx: number) => {
    setWorkout((prev) => {
      const updatedExercises = [...prev.exercises];
      const targetEx = { ...updatedExercises[exIdx] };
      const lastSet = targetEx.sets[targetEx.sets.length - 1];
      const nextSetNum = targetEx.sets.length + 1;
      
      const newSet: ExerciseSet = {
        id: 'set_' + Date.now() + '_' + nextSetNum,
        setNumber: nextSetNum,
        weightKg: lastSet ? lastSet.weightKg : 20,
        reps: lastSet ? lastSet.reps : 10,
        completed: false,
      };

      targetEx.sets = [...targetEx.sets, newSet];
      updatedExercises[exIdx] = targetEx;
      return { ...prev, exercises: updatedExercises };
    });
    haptics.light();
  };

  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    setWorkout((prev) => {
      const updatedExercises = [...prev.exercises];
      const targetEx = { ...updatedExercises[exIdx] };
      targetEx.sets = targetEx.sets.filter((_, idx) => idx !== setIdx);
      // Re-index set numbers
      targetEx.sets = targetEx.sets.map((s, idx) => ({ ...s, setNumber: idx + 1 }));
      updatedExercises[exIdx] = targetEx;
      return { ...prev, exercises: updatedExercises };
    });
  };

  const handleRemoveExercise = (exIdx: number) => {
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((_, idx) => idx !== exIdx),
    }));
  };

  const handleFinishWorkout = () => {
    if (workout.exercises.length === 0) {
      toast.error('Add at least one exercise to finish');
      return;
    }

    const finalDuration = Math.max(1, Math.round(elapsedSeconds / 60));
    let totalVol = 0;
    workout.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed) totalVol += s.weightKg * s.reps;
      });
    });

    const completedWorkout: WorkoutLog = {
      ...workout,
      endTime: new Date().toISOString(),
      durationMinutes: finalDuration,
      notes: workoutNotes,
      totalVolumeKg: totalVol,
    };

    isTerminatingRef.current = true;
    gymService.saveWorkoutLog(completedWorkout);
    
    // Celebration!
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
    haptics.heavy();
    toast.success('Workout completed! Great session! 🏋️‍♂️');
    onFinish();
  };

  const handleConfirmDiscard = () => {
    isTerminatingRef.current = true;
    gymService.saveActiveWorkout(null);
    haptics.medium();
    toast.info('Live workout session cancelled');
    setIsCancelModalOpen(false);
    onCancel();
  };

  // Lock body scroll when active logger is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const content = (
    <div className="fixed inset-0 z-[9500] bg-background w-full h-full flex flex-col overflow-hidden pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
      {/* Header Bar */}
      <div className="p-3.5 sm:p-4 border-b border-border/50 bg-card/90 backdrop-blur-md flex items-center justify-between shrink-0 gap-2">
        <button
          onClick={() => {
            haptics.selection();
            if (onMinimize) onMinimize();
            else onCancel();
          }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted/50 transition-colors border border-border/40 shrink-0"
          title="Minimize session to background floating bar"
        >
          <ChevronDown className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">Minimize</span>
        </button>

        <div className="flex flex-col items-center min-w-0 flex-1">
          <Input
            value={workout.name}
            onChange={(e) => setWorkout({ ...workout, name: e.target.value })}
            className="text-center font-bold text-sm sm:text-base h-7 border-none bg-transparent focus-visible:ring-1 focus-visible:ring-emerald-500 w-36 sm:w-48 truncate"
          />
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-success font-mono font-medium tabular-nums mt-0.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            {formatTime(elapsedSeconds)}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              haptics.selection();
              setShowSpotifyWidget(!showSpotifyWidget);
            }}
            className={`text-xs border-emerald-500/30 rounded-xl h-8 px-2 sm:px-2.5 font-bold flex items-center gap-1 transition-all ${
              showSpotifyWidget
                ? 'bg-emerald-500 text-white border-emerald-400 shadow-md shadow-emerald-500/20'
                : 'text-emerald-400 hover:bg-emerald-500/10'
            }`}
            title="Toggle Spotify Workout Music"
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Music</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsExerciseModalOpen(true)}
            className="text-xs text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 rounded-xl h-8 px-2.5 font-bold hidden xs:flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCancelModalOpen(true)}
            className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10 rounded-xl h-8 px-2 sm:px-2.5 font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5 sm:mr-1" />
            <span className="hidden sm:inline">Cancel</span>
          </Button>

          <Button
            onClick={handleFinishWorkout}
            className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold rounded-xl shadow-lg shadow-emerald-500/20 text-xs px-3 h-8"
          >
            Finish
          </Button>
        </div>
      </div>

      {/* Floating Rest Timer Bar */}
      {restTimerSeconds !== null && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="bg-emerald-950/80 border-b border-emerald-500/40 px-4 py-2 flex items-center justify-between backdrop-blur-md"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
            <span className="text-xs text-emerald-200 font-medium">Rest Timer:</span>
            <span className="text-sm font-mono font-bold text-emerald-400">
              {formatTime(restTimerSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {[30, 60, 90, 120].map((s) => (
              <button
                key={s}
                onClick={() => startRestTimer(s)}
                className={`text-[11px] px-2 py-0.5 rounded-lg border font-mono transition-all ${
                  restTimerSeconds === s
                    ? 'bg-emerald-500 text-white border-emerald-400'
                    : 'bg-emerald-900/40 text-emerald-300 border-emerald-500/30 hover:bg-emerald-800/40'
                }`}
              >
                +{s}s
              </button>
            ))}
            <button
              onClick={stopRestTimer}
              className="text-xs text-muted-foreground hover:text-white px-2 py-0.5 ml-1"
            >
              Skip
            </button>
          </div>
        </motion.div>
      )}

      {/* Main Exercises Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
        {/* Spotify Gym Music Widget */}
        <AnimatePresence>
          {showSpotifyWidget && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SpotifyGymWidget />
            </motion.div>
          )}
        </AnimatePresence>
        {workout.exercises.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-400">
              <Dumbbell className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-foreground">Workout is empty</h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1 mb-6">
              Add exercises to start tracking sets, reps, and weights for this workout session.
            </p>
            <Button
              onClick={() => setIsExerciseModalOpen(true)}
              className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-lg shadow-emerald-500/20"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add First Exercise
            </Button>
          </div>
        ) : (
          <>
            {workout.exercises.length > 1 && (
              <div className="flex items-center justify-between text-xs px-1 text-muted-foreground">
                <span className="font-semibold">{workout.exercises.length} Exercises</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCollapseAll}
                    className="text-[11px] font-bold text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Collapse All
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={handleExpandAll}
                    className="text-[11px] font-bold text-emerald-400 hover:underline transition-colors"
                  >
                    Expand All
                  </button>
                </div>
              </div>
            )}

            {workout.exercises.map((ex, exIdx) => {
              const exKey = `${ex.exerciseId}_${exIdx}`;
              const isCollapsed = !!collapsedExercises[exKey];
              const completedSets = ex.sets.filter((s) => s.completed).length;
              const totalSets = ex.sets.length;
              const completedVolume = ex.sets
                .filter((s) => s.completed)
                .reduce((sum, s) => sum + s.weightKg * s.reps, 0);

              return (
                <div
                  key={exKey}
                  className={`bg-card/70 border border-border/60 rounded-2xl shadow-sm backdrop-blur-sm transition-all ${
                    isCollapsed ? 'p-3 hover:border-emerald-500/40' : 'p-4 space-y-3'
                  }`}
                >
                  {/* Exercise Card Header */}
                  <div
                    className="flex items-center justify-between cursor-pointer select-none gap-2"
                    onClick={() => toggleCollapseExercise(exKey)}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <h4 className="font-bold text-base text-foreground truncate">{ex.exerciseName}</h4>
                      <span className="text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md font-medium border border-emerald-500/20 shrink-0">
                        {ex.primaryMuscle}
                      </span>

                      {/* Quick Summary Pill when collapsed or expanded */}
                      {completedSets > 0 ? (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono font-bold shrink-0 flex items-center gap-1">
                          <Check className="w-3 h-3 text-emerald-400" /> {completedSets}/{totalSets} sets ({completedVolume} kg)
                        </span>
                      ) : (
                        <span className="text-[10px] bg-muted/60 text-muted-foreground px-2 py-0.5 rounded-full font-mono shrink-0">
                          {totalSets} {totalSets === 1 ? 'set' : 'sets'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveExercise(exIdx);
                        }}
                        className="p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded-lg hover:bg-destructive/10"
                        title="Remove exercise"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <div className="p-1 text-muted-foreground">
                        {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <>
                      {/* Sets Table Header */}
                      <div className="grid grid-cols-12 text-[11px] font-semibold text-muted-foreground px-1 pb-1">
                        <span className="col-span-2">SET</span>
                        <span className="col-span-4 text-center">WEIGHT (KG)</span>
                        <span className="col-span-4 text-center">REPS</span>
                        <span className="col-span-2 text-right">DONE</span>
                      </div>

                      {/* Sets Rows */}
                      <div className="space-y-2">
                        {ex.sets.map((set, setIdx) => (
                          <div
                            key={set.id}
                            className={`grid grid-cols-12 items-center p-2 rounded-xl border transition-all ${
                              set.completed
                                ? 'bg-emerald-500/10 border-emerald-500/30'
                                : 'bg-muted/30 border-border/40'
                            }`}
                          >
                            {/* Set Number */}
                            <div className="col-span-2 flex items-center gap-1">
                              <span className="w-6 h-6 rounded-full bg-muted/60 text-xs font-bold flex items-center justify-center text-foreground">
                                {set.setNumber}
                              </span>
                            </div>

                            {/* Weight Input */}
                            <div className="col-span-4 px-1">
                              <Input
                                type="number"
                                step="0.5"
                                value={set.weightKg === 0 ? '' : set.weightKg}
                                onChange={(e) =>
                                  handleUpdateSet(exIdx, setIdx, 'weightKg', parseFloat(e.target.value) || 0)
                                }
                                className="h-8 text-center font-bold text-sm bg-background/80 rounded-lg border-border/50"
                              />
                            </div>

                            {/* Reps Input */}
                            <div className="col-span-4 px-1">
                              <Input
                                type="number"
                                value={set.reps === 0 ? '' : set.reps}
                                onChange={(e) =>
                                  handleUpdateSet(exIdx, setIdx, 'reps', parseInt(e.target.value) || 0)
                                }
                                className="h-8 text-center font-bold text-sm bg-background/80 rounded-lg border-border/50"
                              />
                            </div>

                            {/* Complete Checkbox */}
                            <div className="col-span-2 flex items-center justify-end gap-1">
                              <button
                                onClick={() => handleToggleSetComplete(exIdx, setIdx)}
                                className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                                  set.completed
                                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                                    : 'bg-muted/80 text-muted-foreground hover:bg-emerald-500/20 hover:text-emerald-400'
                                }`}
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              {ex.sets.length > 1 && (
                                <button
                                  onClick={() => handleRemoveSet(exIdx, setIdx)}
                                  className="p-1 text-muted-foreground hover:text-destructive opacity-40 hover:opacity-100"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Add Set Button */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleAddSet(exIdx)}
                        className="w-full text-xs text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded-xl h-8 border border-dashed border-emerald-500/30 mt-1"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Add Set
                      </Button>
                    </>
                  )}
                </div>
              );
            })}
          </>
        )}

        {workout.exercises.length > 0 && (
          <Button
            onClick={() => setIsExerciseModalOpen(true)}
            variant="outline"
            className="w-full py-5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-2xl font-semibold"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Another Exercise
          </Button>
        )}

        {/* Notes textarea */}
        <div className="bg-card/50 border border-border/40 rounded-2xl p-3">
          <label className="text-xs font-medium text-muted-foreground">Session Notes</label>
          <textarea
            placeholder="How did the workout feel? Any PRs or injuries?"
            value={workoutNotes}
            onChange={(e) => setWorkoutNotes(e.target.value)}
            className="w-full mt-1 bg-transparent text-xs text-foreground resize-none focus:outline-none h-16"
          />
        </div>
      </div>

      {/* Exercise Picker Dialog */}
      <ExerciseLibraryModal
        isOpen={isExerciseModalOpen}
        onClose={() => setIsExerciseModalOpen(false)}
        onSelectExercise={handleAddExercise}
      />

      {/* Cancel Confirmation Alert Dialog */}
      <AlertDialog open={isCancelModalOpen} onOpenChange={setIsCancelModalOpen}>
        <AlertDialogContent className="max-w-xs sm:max-w-md bg-background/95 backdrop-blur-xl border-border/60 rounded-3xl p-5 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              Cancel Live Workout?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Are you sure you want to discard this live session? All logged sets and progress in this session will be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <AlertDialogCancel className="rounded-xl text-xs h-10 border-border/60">
              Keep Workout
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDiscard}
              className="bg-destructive hover:bg-destructive/90 text-white rounded-xl text-xs h-10 font-bold shadow-md shadow-destructive/20"
            >
              Yes, Discard Session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  return createPortal(content, document.body);
};
