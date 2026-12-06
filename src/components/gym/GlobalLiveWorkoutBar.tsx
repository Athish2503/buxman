import React, { useState, useEffect } from 'react';
import {
  Dumbbell, Plus, Trash2, Check, ChevronUp
} from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { WorkoutLog, Exercise, LoggedExercise } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { ActiveWorkoutLogger } from './ActiveWorkoutLogger';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
import { Sheet } from '@/components/ui/m';

interface GlobalLiveWorkoutBarProps {
  dockHidden?: boolean;
  suppressed?: boolean;
}

export const GlobalLiveWorkoutBar: React.FC<GlobalLiveWorkoutBarProps> = ({
  dockHidden = false,
  suppressed = false,
}) => {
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

  // Ongoing native notification sync for active workout
  useEffect(() => {
    const workoutId = activeWorkout?.id;
    const workoutName = activeWorkout?.name;
    const exerciseCount = activeWorkout?.exercises.length ?? 0;

    import('@capacitor/core').then(({ Capacitor }) => {
      if (!Capacitor.isNativePlatform()) return;
      import('@capacitor/local-notifications').then(({ LocalNotifications }) => {
        if (!workoutId) {
          LocalNotifications.cancel({ notifications: [{ id: 90210 }] }).catch(() => {});
          return;
        }
        LocalNotifications.schedule({
          notifications: [
            {
              id: 90210,
              title: `${workoutName} • Live`,
              body: `${exerciseCount} exercises logged. Tap to return to workout.`,
              ongoing: true,
              autoCancel: false,
            },
          ],
        }).catch(() => {});
      });
    });
  }, [activeWorkout?.id, activeWorkout?.name, activeWorkout?.exercises.length]);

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
      {/* ── Persistent Floating Bar (Visible when session active & not suppressed by full-screen Gym) ── */}
      {!isLoggerOpen && !suppressed && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fixed z-[55] inset-x-4 flex justify-center pointer-events-none"
          style={{
            bottom: dockHidden
              ? 'max(14px, calc(var(--safe-area-bottom, 0px) + 10px))'
              : 'calc(max(14px, var(--safe-area-bottom, 0px) + 10px) + 74px)',
          }}
        >
          <div className="w-full max-w-[410px] pointer-events-auto bg-surface-1/95 border border-border/60 rounded-full px-3 py-2 shadow-lg backdrop-blur-xl flex items-center justify-between gap-2 text-foreground">
            {/* Left: Status & Info (Tap to expand) */}
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setIsLoggerOpen(true);
              }}
              aria-label={`Open active workout ${activeWorkout.name}`}
              className="flex items-center gap-3 cursor-pointer flex-1 min-w-0 text-left active:opacity-80 transition-opacity"
            >
              <div className="relative shrink-0 flex items-center justify-center w-11 h-11 rounded-full bg-success/12 border border-success/25 text-success">
                <Dumbbell className="w-5 h-5" />
                <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-success rounded-full ring-2 ring-surface-1" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="type-micro font-semibold text-success">Live</span>
                  <span className="type-micro font-mono font-medium text-foreground bg-surface-2 px-1.5 py-0.5 rounded-md tabular-nums">
                    {formatTime(elapsedSeconds)}
                  </span>
                </div>
                <div className="type-label font-semibold truncate text-foreground mt-0.5">
                  {activeWorkout.name}{' '}
                  <span className="type-micro text-muted-foreground font-normal">
                    ({activeWorkout.exercises.length} ex)
                  </span>
                </div>
              </div>
            </button>

            {/* Right: Quick Action Controls (all >= 44x44px) */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  setIsExerciseModalOpen(true);
                }}
                aria-label="Add exercise"
                className="h-11 w-11 rounded-full bg-surface-2 active:bg-surface-3 text-foreground flex items-center justify-center transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleFinishWorkout}
                aria-label="Finish workout"
                className="h-11 px-3.5 rounded-full bg-success active:opacity-90 text-success-foreground flex items-center gap-1.5 type-label font-semibold transition-opacity"
              >
                <Check className="w-4 h-4" />
                <span>Done</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  setIsLoggerOpen(true);
                }}
                aria-label="Expand workout logger"
                className="h-11 w-11 rounded-full bg-primary-container text-primary-on-container flex items-center justify-center active:scale-95 transition-transform"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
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

      {/* ── Global Cancel Confirmation Sheet ── */}
      <Sheet
        open={isCancelModalOpen}
        onOpenChange={setIsCancelModalOpen}
        title="Discard Live Workout?"
        subtitle="All logged sets and progress in this session will be removed."
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setIsCancelModalOpen(false)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground active:scale-[0.98] transition-transform"
            >
              Keep Workout
            </button>
            <button
              type="button"
              onClick={handleConfirmDiscard}
              className="flex-1 min-h-[48px] rounded-tile bg-destructive text-destructive-foreground type-label font-semibold active:scale-[0.98] transition-transform"
            >
              Discard Session
            </button>
          </div>
        }
      >
        <div className="py-2 flex items-center gap-3 text-muted-foreground type-body">
          <Trash2 className="w-5 h-5 text-destructive shrink-0" />
          <span>This action cannot be undone.</span>
        </div>
      </Sheet>
    </>
  );
};
