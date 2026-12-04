import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Dumbbell, Check, Trash2 } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Exercise, ExerciseSet, LoggedExercise, WorkoutLog } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { rewardBurst } from '@/lib/utils';
import { toast } from '@/lib/toast';
import {
  FullScreenSheet,
  SegmentedControl,
  ChipRow,
  Stepper,
  FormField,
  MobileInput,
  Card,
} from '@/components/ui/m';

export interface GymEntryFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialLog?: WorkoutLog | null;
  onSuccess?: () => void;
}

const DURATION_PRESETS = [
  { value: '30', label: '30m' },
  { value: '45', label: '45m' },
  { value: '60', label: '60m' },
  { value: '90', label: '90m' },
];

export const GymEntryForm: React.FC<GymEntryFormProps> = ({
  open,
  onOpenChange,
  initialLog,
  onSuccess,
}) => {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState<string>(today);
  const [entryMode, setEntryMode] = useState<'gym' | 'activity'>('gym');

  const [workoutName, setWorkoutName] = useState('Gym Session');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [exercises, setExercises] = useState<LoggedExercise[]>([]);
  const [notes, setNotes] = useState('');

  const [activityType, setActivityType] = useState('Running');
  const [distanceKm, setDistanceKm] = useState(0);
  const [caloriesBurned, setCaloriesBurned] = useState(350);
  const [intensity, setIntensity] = useState<'Light' | 'Moderate' | 'High' | 'Intense'>('High');

  const [isExercisePickerOpen, setIsExercisePickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open && initialLog) {
      const isAct =
        initialLog.activityCategory !== 'Gym Strength' ||
        initialLog.exercises?.length === 0;
      setEntryMode(isAct ? 'activity' : 'gym');
      setDate(
        initialLog.date
          ? new Date(initialLog.date).toISOString().split('T')[0]
          : today
      );
      setWorkoutName(initialLog.name || 'Gym Session');
      setDurationMinutes(initialLog.durationMinutes || 45);
      setExercises(initialLog.exercises || []);
      setNotes(initialLog.notes || '');
      setActivityType(initialLog.activityType || initialLog.name || 'Running');
      setDistanceKm(initialLog.distanceKm || 0);
      setCaloriesBurned(initialLog.caloriesBurned || 350);
      setIntensity(initialLog.sportDetails?.intensity || 'High');
    } else if (open && !initialLog) {
      setDate(today);
      setEntryMode('gym');
      setWorkoutName('Gym Session');
      setDurationMinutes(45);
      setExercises([]);
      setNotes('');
    }
  }, [open, initialLog, today]);

  const liveVolume = useMemo(() => {
    let total = 0;
    exercises.forEach((ex) =>
      ex.sets.forEach((s) => {
        total += s.weightKg * s.reps;
      })
    );
    return total;
  }, [exercises]);

  const handleAddExercise = (ex: Exercise) => {
    setExercises((prev) => [
      ...prev,
      {
        exerciseId: ex.id,
        exerciseName: ex.name,
        primaryMuscle: ex.primaryMuscle,
        sets: [
          {
            id: 'set_' + Date.now() + '_1',
            setNumber: 1,
            weightKg: 20,
            reps: 10,
            completed: true,
          },
        ],
      },
    ]);
    setIsExercisePickerOpen(false);
    haptics.selection();
  };

  const handleUpdateSet = (
    exIdx: number,
    setIdx: number,
    field: keyof ExerciseSet,
    val: number
  ) => {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, si) => (si === setIdx ? { ...s, [field]: val } : s)),
            }
      )
    );
  };

  const handleAddSet = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: 'set_' + Date.now() + '_' + (ex.sets.length + 1),
              setNumber: ex.sets.length + 1,
              weightKg: last ? last.weightKg : 20,
              reps: last ? last.reps : 10,
              completed: true,
            },
          ],
        };
      })
    );
    haptics.light();
  };

  const handleSave = () => {
    if (isSaving) return;
    if (entryMode === 'gym' && exercises.length === 0) {
      toast.error('Add at least one exercise');
      return;
    }
    setIsSaving(true);

    const newLog: WorkoutLog = {
      id: initialLog?.id || 'wk_' + Date.now(),
      name:
        entryMode === 'activity'
          ? activityType
          : workoutName.trim() || 'Gym Session',
      date: new Date(date).toISOString(),
      startTime: initialLog?.startTime || new Date().toISOString(),
      durationMinutes: durationMinutes || 45,
      exercises:
        entryMode === 'gym'
          ? exercises
          : [
              {
                exerciseId: 'ex_custom_' + Date.now(),
                exerciseName: activityType,
                primaryMuscle: 'Full Body',
                sets: [],
              },
            ],
      notes: notes.trim() || undefined,
      totalVolumeKg: entryMode === 'gym' ? liveVolume : 0,
      activityCategory:
        entryMode === 'activity' ? 'Outdoor & Cardio' : 'Gym Strength',
      activityType: entryMode === 'activity' ? activityType : 'Gym Workout',
      distanceKm: entryMode === 'activity' && distanceKm > 0 ? distanceKm : undefined,
      caloriesBurned: caloriesBurned > 0 ? caloriesBurned : undefined,
      sportDetails:
        entryMode === 'activity' ? { intensity } : undefined,
    };

    gymService.saveWorkoutLog(newLog);
    haptics.success();
    audio.playNotificationSound?.();
    rewardBurst();
    toast.success(initialLog ? 'Workout updated' : 'Workout logged');
    setIsSaving(false);
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <>
      <FullScreenSheet
        open={open}
        onOpenChange={onOpenChange}
        title={initialLog ? 'Edit workout' : 'Log workout'}
        subtitle={
          entryMode === 'gym' ? `${Math.round(liveVolume)} kg total volume` : undefined
        }
        footer={
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="w-full min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2 shadow-glow active:scale-[0.98] transition-transform"
          >
            <Check className="h-5 w-5" />
            <span>{initialLog ? 'Update workout' : 'Save workout'}</span>
          </button>
        }
      >
        <div className="space-y-5 pt-1">
          <SegmentedControl<'gym' | 'activity'>
            size="sm"
            value={entryMode}
            onChange={setEntryMode}
            options={[
              { value: 'gym', label: 'Strength' },
              { value: 'activity', label: 'Sports & Cardio' },
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              label={entryMode === 'gym' ? 'Workout title' : 'Activity'}
              htmlFor="gym-title"
            >
              <MobileInput
                id="gym-title"
                value={entryMode === 'gym' ? workoutName : activityType}
                onChange={(e) =>
                  entryMode === 'gym'
                    ? setWorkoutName(e.target.value)
                    : setActivityType(e.target.value)
                }
              />
            </FormField>
            <FormField label="Date" htmlFor="gym-date">
              <MobileInput
                id="gym-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">
              Duration ({durationMinutes} min)
            </span>
            <ChipRow
              value={String(durationMinutes)}
              onChange={(v) => setDurationMinutes(Number(v))}
              options={DURATION_PRESETS}
            />
          </div>

          {entryMode === 'gym' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="type-title-s text-foreground">Exercises</span>
                <button
                  type="button"
                  onClick={() => setIsExercisePickerOpen(true)}
                  className="min-h-[40px] px-3.5 rounded-full bg-primary-container text-primary-on-container type-label font-semibold flex items-center gap-1"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add exercise</span>
                </button>
              </div>

              {exercises.map((ex, exIdx) => (
                <Card key={`${ex.exerciseId}_${exIdx}`} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <Dumbbell className="h-4 w-4 text-primary shrink-0" />
                      <span className="type-title-s text-foreground truncate">
                        {ex.exerciseName}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove exercise"
                      onClick={() =>
                        setExercises((prev) => prev.filter((_, i) => i !== exIdx))
                      }
                      className="h-9 w-9 rounded-full bg-destructive/15 text-destructive flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {ex.sets.map((s, sIdx) => (
                    <div key={s.id} className="grid grid-cols-2 gap-2">
                      <Stepper
                        label={`Set ${s.setNumber} kg`}
                        value={s.weightKg}
                        onChange={(v) => handleUpdateSet(exIdx, sIdx, 'weightKg', v)}
                        step={2.5}
                      />
                      <Stepper
                        label="Reps"
                        value={s.reps}
                        onChange={(v) => handleUpdateSet(exIdx, sIdx, 'reps', v)}
                        step={1}
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleAddSet(exIdx)}
                    className="w-full min-h-[40px] rounded-tile bg-surface-2 type-label font-medium text-foreground flex items-center justify-center gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add set</span>
                  </button>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Stepper
                  label="Distance (km)"
                  value={distanceKm}
                  onChange={setDistanceKm}
                  step={0.5}
                />
                <Stepper
                  label="Calories"
                  value={caloriesBurned}
                  onChange={setCaloriesBurned}
                  step={25}
                />
              </div>

              <div className="space-y-1.5">
                <span className="type-label text-muted-foreground px-1">Intensity</span>
                <ChipRow<'Light' | 'Moderate' | 'High' | 'Intense'>
                  value={intensity}
                  onChange={setIntensity}
                  options={[
                    { value: 'Light', label: 'Light' },
                    { value: 'Moderate', label: 'Moderate' },
                    { value: 'High', label: 'High' },
                    { value: 'Intense', label: 'Intense' },
                  ]}
                />
              </div>
            </div>
          )}

          <FormField label="Notes" htmlFor="gym-notes">
            <Textarea
              id="gym-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How did the session feel?"
              className="min-h-[76px] rounded-input bg-surface-2 border-transparent"
            />
          </FormField>
        </div>
      </FullScreenSheet>

      <ExerciseLibraryModal
        isOpen={isExercisePickerOpen}
        onClose={() => setIsExercisePickerOpen(false)}
        onSelectExercise={handleAddExercise}
      />
    </>
  );
};
