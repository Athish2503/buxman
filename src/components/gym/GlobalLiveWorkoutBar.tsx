import React, { useState, useEffect } from 'react';
import {
  Clock, Dumbbell, Plus, Trash2, Check, Zap, ChevronUp, Sparkles, X, Music
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Button } from '@/components/ui/button';
import { WorkoutLog, Exercise, LoggedExercise } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { ActiveWorkoutLogger } from './ActiveWorkoutLogger';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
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

export const GlobalLiveWorkoutBar: React.FC = () => {
  const [activeWorkout, setActiveWorkout] = useState<WorkoutLog | null>(() => gymService.getActiveWorkout());
  const [isLoggerOpen, setIsLoggerOpen] = useState<boolean>(false);
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState<boolean>(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // Sync state with gymService updates
  const refreshActiveWorkout = () => {
    const current = gymService.getActiveWorkout();
    setActiveWorkout(current);
  };

  useEffect(() => {
    refreshActiveWorkout();

    const handleGymUpdate = () => {
      refreshActiveWorkout();
    };

    const handleStartLiveEvent = () => {
      haptics.medium();
      let existing = gymService.getActiveWorkout();
      if (!existing) {
        existing = {
          id: 'wk_' + Date.now(),
          name: 'Gym Session',
          date: new Date().toISOString(),
          startTime: new Date().toISOString(),
          durationMinutes: 0,
          exercises: [],
          totalVolumeKg: 0,
        };
        gymService.saveActiveWorkout(existing);
      }
      setActiveWorkout(existing);
      setIsLoggerOpen(true);
    };

    window.addEventListener('gym-updated', handleGymUpdate);
    window.addEventListener('start-live-workout', handleStartLiveEvent);

    // Auto open if auto_open_live flag set
    if (sessionStorage.getItem('pixel_gym_auto_open_live') === 'true') {
      sessionStorage.removeItem('pixel_gym_auto_open_live');
      handleStartLiveEvent();
    }

    return () => {
      window.removeEventListener('gym-updated', handleGymUpdate);
      window.removeEventListener('start-live-workout', handleStartLiveEvent);
    };
  }, []);

  // Timer counter
  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSeconds(0);
      return;
    }
    const startMs = new Date(activeWorkout.startTime).getTime();
    const updateTimer = () => {
      const now = Date.now();
      setElapsedSeconds(Math.floor((now - startMs) / 1000));
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeWorkout?.startTime, activeWorkout?.id]);

  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleFinishWorkout = () => {
    if (!activeWorkout) return;
    if (activeWorkout.exercises.length === 0) {
      toast.error('Add at least one exercise to finish');
      setIsLoggerOpen(true);
      return;
    }

    const finalDuration = Math.max(1, Math.round(elapsedSeconds / 60));
    let totalVol = 0;
    activeWorkout.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed) totalVol += s.weightKg * s.reps;
      });
    });

    const completedWorkout: WorkoutLog = {
      ...activeWorkout,
      endTime: new Date().toISOString(),
      durationMinutes: finalDuration,
      totalVolumeKg: totalVol,
    };

    gymService.saveWorkoutLog(completedWorkout);

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
    haptics.heavy();
    toast.success('Workout completed! Great session! 🏋️‍♂️');
    setIsLoggerOpen(false);
    setActiveWorkout(null);
  };

  const handleConfirmDiscard = () => {
    gymService.saveActiveWorkout(null);
    haptics.medium();
    toast.info('Live workout session cancelled');
    setIsCancelModalOpen(false);
    setIsLoggerOpen(false);
    setActiveWorkout(null);
  };

  const handleAddExerciseFromBar = (exercise: Exercise) => {
    if (!activeWorkout) return;
    const newLoggedEx: LoggedExercise = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      primaryMuscle: exercise.primaryMuscle,
      sets: [
        { id: 'set_' + Date.now() + '_1', setNumber: 1, weightKg: 20, reps: 10, completed: false }
      ],
    };
    const updatedWorkout: WorkoutLog = {
      ...activeWorkout,
      exercises: [...activeWorkout.exercises, newLoggedEx],
    };
    gymService.saveActiveWorkout(updatedWorkout);
    setActiveWorkout(updatedWorkout);
    haptics.medium();
    toast.success(`Added ${exercise.name}`);
    setIsExerciseModalOpen(false);
  };

  if (!activeWorkout) {
    return null;
  }

  return (
    <>
      {/* ── Persistent Floating Bar (Visible everywhere when session active) ── */}
      {!isLoggerOpen && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fixed z-[45] inset-x-4 flex justify-center pointer-events-none"
          style={{
            bottom: 'calc(max(14px, var(--safe-area-bottom, 0px) + 10px) + 74px)',
          }}
        >
          <div className="w-full max-w-[410px] pointer-events-auto bg-surface-1/95 border border-border/60 rounded-full px-3.5 py-2 shadow-lg backdrop-blur-xl flex items-center justify-between gap-2 text-foreground">
            {/* Left: Status & Info */}
            <div
              onClick={() => {
                haptics.selection();
                setIsLoggerOpen(true);
              }}
              className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
            >
              <div className="relative shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-success/12 border border-success/25 text-success">
                <Dumbbell className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-success rounded-full ring-2 ring-card" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-success">Live session</span>
                  <span className="text-[11px] font-mono font-medium text-foreground bg-surface-2 border border-border px-1.5 py-0.5 rounded-md tabular-nums">
                    {formatTime(elapsedSeconds)}
                  </span>
                  <span className="text-[11px] text-success bg-success/10 border border-success/20 px-1.5 py-0.5 rounded-md font-medium flex items-center gap-1">
                    <Music className="w-3 h-3" />
                    Spotify
                  </span>
                </div>
                <div className="text-xs font-medium truncate text-foreground mt-0.5">
                  {activeWorkout.name} <span className="text-[11px] text-muted-foreground font-normal">({activeWorkout.exercises.length} ex)</span>
                </div>
              </div>
            </div>

            {/* Right: Quick Action Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                onClick={() => {
                  haptics.light();
                  setIsExerciseModalOpen(true);
                }}
                className="h-8 px-2.5 bg-surface-2 hover:bg-surface-3 text-foreground border border-border rounded-xl text-xs font-medium"
                title="Add Exercise"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline ml-1 text-xs">Add</span>
              </Button>

              <Button
                size="sm"
                onClick={handleFinishWorkout}
                className="h-8 px-2.5 bg-success hover:bg-success/90 text-success-foreground rounded-xl text-xs font-medium"
                title="Finish Workout"
              >
                <Check className="w-4 h-4" />
                <span className="hidden sm:inline ml-1 text-xs">Finish</span>
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsCancelModalOpen(true)}
                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl"
                title="Cancel Workout"
              >
                <X className="w-4 h-4" />
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  haptics.selection();
                  setIsLoggerOpen(true);
                }}
                className="h-8 w-8 p-0 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl border border-primary/20"
                title="Expand Workout View"
              >
                <ChevronUp className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Full Screen Active Workout Logger Modal ── */}
      {isLoggerOpen && (
        <ActiveWorkoutLogger
          key={activeWorkout?.id || 'live_workout'}
          initialWorkout={activeWorkout}
          onMinimize={() => {
            setIsLoggerOpen(false);
            refreshActiveWorkout();
          }}
          onFinish={() => {
            setIsLoggerOpen(false);
            setActiveWorkout(null);
            refreshActiveWorkout();
          }}
          onCancel={() => {
            setIsLoggerOpen(false);
            setActiveWorkout(null);
            refreshActiveWorkout();
          }}
        />
      )}

      {/* ── Global Exercise Library Modal (Triggerable from mini-bar) ── */}
      <ExerciseLibraryModal
        isOpen={isExerciseModalOpen}
        onClose={() => setIsExerciseModalOpen(false)}
        onSelectExercise={handleAddExerciseFromBar}
      />

      {/* ── Global Cancel Confirmation Dialog ── */}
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
    </>
  );
};
