import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  Plus,
  Trash2,
  Check,
  Dumbbell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Music,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WorkoutLog, LoggedExercise, ExerciseSet, Exercise } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { toast } from '@/lib/toast';
import { triggerBuxMilestone } from '@/lib/bux-milestone';
import { cn } from '@/lib/utils';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
import { SpotifyGymWidget } from './SpotifyGymWidget';
import {
  FullScreenSheet,
  Sheet,
  Card,
  Chip,
  Stepper,
  EmptyState,
} from '@/components/ui/m';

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

  const [activeExIdx, setActiveExIdx] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState(false);
  const [isCancelSheetOpen, setIsCancelSheetOpen] = useState(false);
  const [showSpotify, setShowSpotify] = useState(false);

  // Rest Timer
  const [restSeconds, setRestSeconds] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState<number>(60);
  const [isRestActive, setIsRestActive] = useState(false);

  const isTerminatingRef = useRef(false);

  useEffect(() => {
    if (!isTerminatingRef.current) {
      gymService.saveActiveWorkout(workout);
    }
  }, [workout]);

  useEffect(() => {
    const startMs = new Date(workout.startTime).getTime();
    const update = () => setElapsedSeconds(Math.floor((Date.now() - startMs) / 1000));
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [workout.startTime]);

  useEffect(() => {
    if (!isRestActive || restSeconds === null) return;
    if (restSeconds <= 0) {
      setIsRestActive(false);
      haptics.heavy();
      audio.playNotificationSound?.();
      toast.success('Rest complete! Next set');
      return;
    }
    const t = setInterval(() => {
      setRestSeconds((s) => (s && s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [isRestActive, restSeconds]);

  const startRestTimer = (seconds: number) => {
    setRestTotal(seconds);
    setRestSeconds(seconds);
    setIsRestActive(true);
    haptics.light();
  };

  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAddExercise = (exercise: Exercise) => {
    const newLoggedEx: LoggedExercise = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      primaryMuscle: exercise.primaryMuscle,
      sets: [
        {
          id: 'set_' + Date.now() + '_1',
          setNumber: 1,
          weightKg: 20,
          reps: 10,
          completed: false,
        },
      ],
    };
    setWorkout((prev) => {
      const next = [...prev.exercises, newLoggedEx];
      setActiveExIdx(next.length - 1);
      return { ...prev, exercises: next };
    });
    setIsExerciseModalOpen(false);
    haptics.medium();
  };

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
      updatedSets[setIdx] = { ...updatedSets[setIdx], [field]: value };
      targetEx.sets = updatedSets;
      updatedExercises[exIdx] = targetEx;

      let totalVol = 0;
      updatedExercises.forEach((ex) =>
        ex.sets.forEach((s) => {
          if (s.completed) totalVol += s.weightKg * s.reps;
        })
      );

      return { ...prev, exercises: updatedExercises, totalVolumeKg: totalVol };
    });
  };

  const handleToggleSetComplete = (exIdx: number, setIdx: number) => {
    const isCompleted = workout.exercises[exIdx].sets[setIdx].completed;
    handleUpdateSet(exIdx, setIdx, 'completed', !isCompleted);
    haptics.medium();
    if (!isCompleted) startRestTimer(60);
  };

  const handleAddSet = (exIdx: number) => {
    setWorkout((prev) => {
      const updatedExercises = [...prev.exercises];
      const targetEx = { ...updatedExercises[exIdx] };
      const lastSet = targetEx.sets[targetEx.sets.length - 1];
      const nextNum = targetEx.sets.length + 1;
      targetEx.sets = [
        ...targetEx.sets,
        {
          id: 'set_' + Date.now() + '_' + nextNum,
          setNumber: nextNum,
          weightKg: lastSet ? lastSet.weightKg : 20,
          reps: lastSet ? lastSet.reps : 10,
          completed: false,
        },
      ];
      updatedExercises[exIdx] = targetEx;
      return { ...prev, exercises: updatedExercises };
    });
    haptics.light();
  };

  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    setWorkout((prev) => {
      const updatedExercises = [...prev.exercises];
      const targetEx = { ...updatedExercises[exIdx] };
      targetEx.sets = targetEx.sets
        .filter((_, i) => i !== setIdx)
        .map((s, i) => ({ ...s, setNumber: i + 1 }));
      updatedExercises[exIdx] = targetEx;
      return { ...prev, exercises: updatedExercises };
    });
  };

  const handleFinishWorkout = () => {
    if (workout.exercises.length === 0) {
      toast.error('Add at least one exercise to finish');
      return;
    }
    const finalDuration = Math.max(1, Math.round(elapsedSeconds / 60));
    let totalVol = 0;
    workout.exercises.forEach((ex) =>
      ex.sets.forEach((s) => {
        if (s.completed) totalVol += s.weightKg * s.reps;
      })
    );

    const completed: WorkoutLog = {
      ...workout,
      endTime: new Date().toISOString(),
      durationMinutes: finalDuration,
      totalVolumeKg: totalVol,
    };

    isTerminatingRef.current = true;
    gymService.saveWorkoutLog(completed);
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    haptics.heavy();
    toast.success('Workout completed!');
    triggerBuxMilestone({
      type: 'workout-finished',
      title: 'Workout complete!',
      subtitle: 'Great session logged.',
    });
    onFinish();
  };

  const handleConfirmDiscard = () => {
    isTerminatingRef.current = true;
    gymService.saveActiveWorkout(null);
    haptics.medium();
    setIsCancelSheetOpen(false);
    onCancel();
  };

  const currentEx = workout.exercises[activeExIdx] || null;
  const restPct =
    restSeconds !== null && restTotal > 0 ? (restSeconds / restTotal) * 100 : 0;
  const R = 18;
  const C = 2 * Math.PI * R;

  return (
    <>
      <FullScreenSheet
        open
        onOpenChange={(open) => {
          if (!open) {
            if (onMinimize) onMinimize();
            else onCancel();
          }
        }}
        title={workout.name}
        subtitle={`${formatTime(elapsedSeconds)} · ${Math.round(workout.totalVolumeKg || 0)} kg vol`}
        cancelLabel="Minimize"
        headerRight={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Spotify controls"
              onClick={() => setShowSpotify((s) => !s)}
              className={cn(
                'h-11 w-11 rounded-full flex items-center justify-center',
                showSpotify
                  ? 'bg-success/15 text-success'
                  : 'bg-surface-2 text-muted-foreground'
              )}
            >
              <Music className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Discard workout"
              onClick={() => setIsCancelSheetOpen(true)}
              className="h-11 w-11 rounded-full bg-destructive/15 text-destructive flex items-center justify-center"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        }
        footer={
          <div className="flex items-center gap-2.5">
            {currentEx && (
              <button
                type="button"
                onClick={() => handleAddSet(activeExIdx)}
                className="flex-1 min-h-[48px] rounded-tile bg-primary-container text-primary-on-container type-label font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span>Add set</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleFinishWorkout}
              className="flex-1 min-h-[48px] rounded-tile bg-success text-white type-label font-semibold flex items-center justify-center gap-1.5"
            >
              <Check className="h-4 w-4" />
              <span>Finish</span>
            </button>
          </div>
        }
      >
        <div className="space-y-4 pt-1">
          {showSpotify && <SpotifyGymWidget />}

          {/* Persistent Rest Timer Ring Bar */}
          <Card tonal="surface-2" padding="sm" className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative h-11 w-11 shrink-0">
                <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
                  <circle
                    cx="22"
                    cy="22"
                    r={R}
                    fill="none"
                    stroke="hsl(var(--surface-3))"
                    strokeWidth="4"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={R}
                    fill="none"
                    stroke={isRestActive ? '#5659E8' : 'hsl(var(--surface-4))'}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={C}
                    strokeDashoffset={C * (1 - restPct / 100)}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Clock className="h-4 w-4 text-primary" />
                </div>
              </div>

              <div>
                <p className="type-micro text-muted-foreground">Rest timer</p>
                <p className="type-title-s font-mono tabular-nums text-foreground">
                  {isRestActive && restSeconds !== null ? formatTime(restSeconds) : 'Ready'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {[60, 90].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => startRestTimer(sec)}
                  className="min-h-[36px] px-3 rounded-full bg-surface-1 type-micro font-mono font-semibold text-foreground"
                >
                  {sec}s
                </button>
              ))}
              {isRestActive && (
                <button
                  type="button"
                  aria-label="Stop rest timer"
                  onClick={() => {
                    setIsRestActive(false);
                    setRestSeconds(null);
                  }}
                  className="h-9 w-9 rounded-full bg-surface-1 flex items-center justify-center text-muted-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </Card>

          {/* Exercise Switcher Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
            {workout.exercises.map((ex, idx) => (
              <Chip
                key={`${ex.exerciseId}_${idx}`}
                label={ex.exerciseName}
                selected={idx === activeExIdx}
                onClick={() => setActiveExIdx(idx)}
              />
            ))}
            <Chip
              label="Exercise"
              icon={Plus}
              onClick={() => setIsExerciseModalOpen(true)}
            />
          </div>

          {/* One-Exercise-At-A-Time Card */}
          {!currentEx ? (
            <EmptyState
              icon={Dumbbell}
              message="No exercises added yet. Pick an exercise to start logging sets."
              ctaLabel="Add exercise"
              onCta={() => setIsExerciseModalOpen(true)}
            />
          ) : (
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="type-micro text-primary uppercase tracking-wider font-semibold">
                    {currentEx.primaryMuscle}
                  </p>
                  <h2 className="type-title-m text-foreground truncate">
                    {currentEx.exerciseName}
                  </h2>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={activeExIdx <= 0}
                    onClick={() => setActiveExIdx((i) => Math.max(0, i - 1))}
                    aria-label="Previous exercise"
                    className="h-10 w-10 rounded-full bg-surface-2 flex items-center justify-center disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={activeExIdx >= workout.exercises.length - 1}
                    onClick={() =>
                      setActiveExIdx((i) => Math.min(workout.exercises.length - 1, i + 1))
                    }
                    aria-label="Next exercise"
                    className="h-10 w-10 rounded-full bg-surface-2 flex items-center justify-center disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {currentEx.sets.map((s, sIdx) => (
                  <div
                    key={s.id}
                    className={cn(
                      'p-3 rounded-tile space-y-3 transition-colors',
                      s.completed ? 'bg-success/10' : 'bg-surface-2'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="type-label font-mono font-semibold text-muted-foreground">
                        Set {s.setNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        {currentEx.sets.length > 1 && (
                          <button
                            type="button"
                            aria-label="Remove set"
                            onClick={() => handleRemoveSet(activeExIdx, sIdx)}
                            className="h-11 w-11 rounded-full bg-surface-1 flex items-center justify-center text-muted-foreground active:scale-95 transition-transform"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleSetComplete(activeExIdx, sIdx)}
                          className={cn(
                            'min-h-[44px] px-4 rounded-full type-label font-semibold flex items-center gap-1.5 transition-colors active:scale-95',
                            s.completed
                              ? 'bg-success text-white'
                              : 'bg-primary-container text-primary-on-container'
                          )}
                        >
                          <Check className="h-4 w-4" />
                          <span>{s.completed ? 'Done' : 'Complete'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Stepper
                        label="Weight"
                        value={s.weightKg}
                        onChange={(v) => handleUpdateSet(activeExIdx, sIdx, 'weightKg', v)}
                        step={2.5}
                        unit="kg"
                      />
                      <Stepper
                        label="Reps"
                        value={s.reps}
                        onChange={(v) => handleUpdateSet(activeExIdx, sIdx, 'reps', v)}
                        step={1}
                        unit="reps"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </FullScreenSheet>

      <ExerciseLibraryModal
        isOpen={isExerciseModalOpen}
        onClose={() => setIsExerciseModalOpen(false)}
        onSelectExercise={handleAddExercise}
      />

      <Sheet
        open={isCancelSheetOpen}
        onOpenChange={setIsCancelSheetOpen}
        title="Discard workout?"
        subtitle="All sets logged in this live session will be removed."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsCancelSheetOpen(false)}
              className="min-h-[48px] rounded-tile bg-surface-2 text-foreground type-label font-semibold"
            >
              Keep going
            </button>
            <button
              type="button"
              onClick={handleConfirmDiscard}
              className="min-h-[48px] rounded-tile bg-destructive text-white type-label font-semibold"
            >
              Discard
            </button>
          </div>
        }
      >
        <p className="type-body text-muted-foreground pb-2">
          You can also minimize this session and resume later from the bottom bar.
        </p>
      </Sheet>
    </>
  );
};
