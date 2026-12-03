import React, { useState, useEffect, forwardRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Dumbbell, Check, Trash2, Calendar, Trophy, Activity, Sparkles, Target, Footprints, Medal, Pencil, Flame, ChevronDown, ChevronUp } from 'lucide-react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { SwipeToAdd } from '@/components/ui/swipe-to-add';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Exercise, ExerciseSet, LoggedExercise, WorkoutLog, WorkoutRoutine } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { createPortal } from 'react-dom';
import { cn, rewardBurst } from '@/lib/utils';
import { toast } from '@/lib/toast';

export interface GymEntryFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialLog?: WorkoutLog | null;
  onSuccess?: () => void;
}

const FormBody = forwardRef<HTMLDivElement, { initialLog?: WorkoutLog | null; onDone: () => void; onSaveSuccess?: () => void }>(
  function FormBody({ initialLog, onDone, onSaveSuccess }, ref) {
    const today = new Date().toISOString().split('T')[0];
    const initialDate = initialLog?.date ? new Date(initialLog.date).toISOString().split('T')[0] : today;
    const [date, setDate] = useState<string>(initialDate);

    // Logging Mode: 'gym' | 'activity'
    const isInitActivity = initialLog ? (initialLog.activityCategory !== 'Gym Strength' || (initialLog.exercises?.length === 0 || !initialLog.totalVolumeKg)) : false;
    const [entryMode, setEntryMode] = useState<'gym' | 'activity'>(isInitActivity ? 'activity' : 'gym');

    // Workout Session Section (Gym Mode)
    const [workoutName, setWorkoutName] = useState<string>(initialLog?.name || 'Gym Session');
    const [durationMinutes, setDurationMinutes] = useState<number>(initialLog?.durationMinutes || 45);
    const [exercises, setExercises] = useState<LoggedExercise[]>(initialLog?.exercises || []);
    const [notes, setNotes] = useState<string>(initialLog?.notes || '');
    const [routines] = useState<WorkoutRoutine[]>(() => gymService.getRoutines());

    // Sport / Cardio Activity Section
    const [activityType, setActivityType] = useState<string>(initialLog?.activityType || initialLog?.name || 'Badminton');
    const [activityCategory, setActivityCategory] = useState<any>(initialLog?.activityCategory || 'Racket & Ball Sports');
    const [distanceKm, setDistanceKm] = useState<number>(initialLog?.distanceKm || 0);
    const [caloriesBurned, setCaloriesBurned] = useState<number>(initialLog?.caloriesBurned || 350);
    const [opponent, setOpponent] = useState<string>(initialLog?.sportDetails?.opponent || '');
    const [score, setScore] = useState<string>(initialLog?.sportDetails?.score || '');
    const [intensity, setIntensity] = useState<'Light' | 'Moderate' | 'High' | 'Intense'>(initialLog?.sportDetails?.intensity || 'High');

    // Exercise Library Picker & Saving states
    const [isExercisePickerOpen, setIsExercisePickerOpen] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [success, setSuccess] = useState<boolean>(false);

    // Collapsible state for exercises in GymEntryForm
    const [collapsedFormExercises, setCollapsedFormExercises] = useState<Record<number, boolean>>({});

    const toggleCollapseFormExercise = (idx: number) => {
      haptics.selection();
      setCollapsedFormExercises((prev) => ({
        ...prev,
        [idx]: !prev[idx],
      }));
    };

    const presetActivities = [
      { name: 'Badminton', category: 'Racket & Ball Sports', defaultCalPerMin: 7 },
      { name: 'Outdoor Running', category: 'Outdoor & Cardio', defaultCalPerMin: 10 },
      { name: 'Brisk Walking / Hiking', category: 'Outdoor & Cardio', defaultCalPerMin: 4.5 },
      { name: 'Cycling / Biking', category: 'Outdoor & Cardio', defaultCalPerMin: 8 },
      { name: 'Swimming Laps', category: 'Outdoor & Cardio', defaultCalPerMin: 9 },
      { name: 'Tennis Match', category: 'Racket & Ball Sports', defaultCalPerMin: 8 },
      { name: 'Vinyasa Yoga', category: 'Mind & Mobility', defaultCalPerMin: 4 },
      { name: 'Basketball', category: 'Racket & Ball Sports', defaultCalPerMin: 8.5 },
      { name: 'Football / Soccer', category: 'Racket & Ball Sports', defaultCalPerMin: 9 },
    ];

    const handleSelectPresetActivity = (preset: typeof presetActivities[0]) => {
      haptics.light();
      setActivityType(preset.name);
      setActivityCategory(preset.category);
      setWorkoutName(preset.name);
      setCaloriesBurned(Math.round(preset.defaultCalPerMin * (durationMinutes || 45)));
    };

    const handleApplyRoutine = (routine: WorkoutRoutine) => {
      haptics.medium();
      setWorkoutName(routine.name);
      const mapped: LoggedExercise[] = routine.templateExercises.map((te) => ({
        exerciseId: te.exerciseId,
        exerciseName: te.exerciseName,
        primaryMuscle: te.primaryMuscle,
        sets: Array.from({ length: te.defaultSets }).map((_, idx) => ({
          id: 'set_' + Date.now() + '_' + idx,
          setNumber: idx + 1,
          weightKg: 20,
          reps: te.defaultTargetReps,
          completed: true,
        })),
      }));
      setExercises(mapped);
      toast.success(`Loaded "${routine.name}" template`);
    };

    const handleAddExerciseFromLibrary = (ex: Exercise) => {
      haptics.medium();
      // Auto collapse previous exercises to save space
      const newCollapsed: Record<number, boolean> = { ...collapsedFormExercises };
      exercises.forEach((_, idx) => {
        newCollapsed[idx] = true;
      });
      setCollapsedFormExercises(newCollapsed);

      const newLogged: LoggedExercise = {
        exerciseId: ex.id,
        exerciseName: ex.name,
        primaryMuscle: ex.primaryMuscle,
        sets: [
          { id: 'set_' + Date.now() + '_1', setNumber: 1, weightKg: 20, reps: 10, completed: true },
        ],
      };
      setExercises((prev) => [...prev, newLogged]);
    };

    const handleUpdateSet = (exIdx: number, setIdx: number, field: keyof ExerciseSet, value: any) => {
      setExercises((prev) => {
        const updated = [...prev];
        const targetEx = { ...updated[exIdx] };
        const updatedSets = [...targetEx.sets];
        updatedSets[setIdx] = { ...updatedSets[setIdx], [field]: value };
        targetEx.sets = updatedSets;
        updated[exIdx] = targetEx;
        return updated;
      });
    };

    const handleAddSet = (exIdx: number) => {
      haptics.light();
      setExercises((prev) => {
        const updated = [...prev];
        const targetEx = { ...updated[exIdx] };
        const lastSet = targetEx.sets[targetEx.sets.length - 1];
        const nextNum = targetEx.sets.length + 1;
        targetEx.sets.push({
          id: 'set_' + Date.now() + '_' + nextNum,
          setNumber: nextNum,
          weightKg: lastSet ? lastSet.weightKg : 20,
          reps: lastSet ? lastSet.reps : 10,
          completed: true,
        });
        updated[exIdx] = targetEx;
        return updated;
      });
    };

    const handleRemoveSet = (exIdx: number, setIdx: number) => {
      setExercises((prev) => {
        const updated = [...prev];
        const targetEx = { ...updated[exIdx] };
        targetEx.sets = targetEx.sets.filter((_, idx) => idx !== setIdx);
        targetEx.sets = targetEx.sets.map((s, idx) => ({ ...s, setNumber: idx + 1 }));
        updated[exIdx] = targetEx;
        return updated;
      });
    };

    const handleRemoveExercise = (exIdx: number) => {
      setExercises((prev) => prev.filter((_, idx) => idx !== exIdx));
    };

    const handleConfirmSave = async () => {
      if (isSaving || success) return;
      if (entryMode === 'gym' && exercises.length === 0) {
        toast.error('Add at least one exercise to save gym session');
        return;
      }
      setIsSaving(true);

      try {
        let totalVol = 0;
        if (entryMode === 'gym') {
          exercises.forEach((ex) => {
            ex.sets.forEach((s) => {
              if (s.completed) totalVol += s.weightKg * s.reps;
            });
          });
        }

        const calculatedPace = (distanceKm > 0 && durationMinutes > 0)
          ? `${(durationMinutes / distanceKm).toFixed(2)} min/km`
          : undefined;

        const newLog: WorkoutLog = {
          id: initialLog?.id || ('wk_' + Date.now()),
          name: entryMode === 'activity' ? activityType : (workoutName.trim() || 'Gym Session'),
          date: new Date(date).toISOString(),
          startTime: initialLog?.startTime || new Date().toISOString(),
          durationMinutes: durationMinutes || 45,
          exercises: entryMode === 'gym' ? exercises : [{
            exerciseId: 'ex_custom_' + Date.now(),
            exerciseName: activityType,
            primaryMuscle: activityCategory === 'Mind & Mobility' ? 'Abs' : 'Full Body',
            sets: []
          }],
          notes: notes.trim() || undefined,
          totalVolumeKg: totalVol,
          activityCategory: entryMode === 'activity' ? activityCategory : 'Gym Strength',
          activityType: entryMode === 'activity' ? activityType : 'Gym Workout',
          distanceKm: entryMode === 'activity' && distanceKm > 0 ? distanceKm : undefined,
          caloriesBurned: caloriesBurned > 0 ? caloriesBurned : undefined,
          sportDetails: entryMode === 'activity' ? {
            opponent: opponent.trim() || undefined,
            score: score.trim() || undefined,
            intensity,
          } : undefined,
          cadencePace: calculatedPace,
        };
        gymService.saveWorkoutLog(newLog);

        setSuccess(true);
        haptics.success();
        audio.playNotificationSound?.();
        rewardBurst();
        toast.success(initialLog ? `${activityType} session updated!` : `${entryMode === 'activity' ? activityType : 'Workout'} session logged!`);

        setTimeout(() => {
          setIsSaving(false);
          setSuccess(false);
          setWorkoutName('Gym Session');
          setDurationMinutes(45);
          setExercises([]);
          setNotes('');
          setDate(today);
          onSaveSuccess?.();
        }, 400);
      } catch (err) {
        toast.error('Could not save session');
        setIsSaving(false);
      }
    };

    return (
      <div ref={ref} className="space-y-5 py-2">
        {/* Mode Switcher: Gym vs Sport/Cardio */}
        <div className="grid grid-cols-2 p-1 bg-muted/40 rounded-2xl border border-border/40 gap-1">
          <button
            type="button"
            onClick={() => { haptics.light(); setEntryMode('gym'); }}
            className={cn(
              "py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5",
              entryMode === 'gym' 
                ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            Gym Strength
          </button>
          <button
            type="button"
            onClick={() => { haptics.light(); setEntryMode('activity'); }}
            className={cn(
              "py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5",
              entryMode === 'activity' 
                ? "bg-sky-500 text-white shadow-md shadow-sky-500/20" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span className="text-sm">🎾</span>
            Sports & Cardio
          </button>
        </div>

        {/* Date Selection */}
        <div className="space-y-1">
          <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" /> Session Date
          </Label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 bg-background/50 rounded-xl border-border/40 font-bold text-xs"
            required
          />
        </div>

        {/* MODE 1: SPORT / CARDIO / OUTDOOR ACTIVITY */}
        {entryMode === 'activity' ? (
          <div className="bg-card/70 border border-sky-500/30 rounded-2xl p-4 space-y-4 shadow-sm bg-gradient-to-br from-sky-500/5 to-transparent">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center text-xs">
                  🎾
                </div>
                <h4 className="text-xs font-black uppercase tracking-wider text-foreground">Sport & Activity Details</h4>
              </div>
            </div>

            {/* Quick Activity Presets */}
            <div className="space-y-1.5">
              <Label className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Quick Activity Presets</Label>
              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {presetActivities.map((pa, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectPresetActivity(pa)}
                    className={cn(
                      "px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all whitespace-nowrap flex items-center gap-1.5",
                      activityType === pa.name 
                        ? "bg-sky-500 text-white border-sky-400 shadow-sm" 
                        : "bg-muted/40 hover:bg-sky-500/10 text-foreground border-border/40"
                    )}
                  >
                    <span>{pa.category === 'Racket & Ball Sports' ? '🎾' : pa.category === 'Mind & Mobility' ? '🧘' : '🏃'}</span>
                    {pa.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Activity Category Tiles */}
            <div className="space-y-1.5">
              <Label className="text-[11px] text-muted-foreground font-semibold">Activity Category</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'Racket & Ball Sports', label: 'Racket & Sports', sub: 'Badminton, Tennis, Squash', icon: Trophy, color: 'sky' },
                  { value: 'Outdoor & Cardio', label: 'Outdoor & Cardio', sub: 'Run, Walk, Cycle, Swim', icon: Activity, color: 'rose' },
                  { value: 'Mind & Mobility', label: 'Mind & Mobility', sub: 'Yoga, Pilates, Flex', icon: Sparkles, color: 'purple' },
                  { value: 'Other Sports', label: 'Team & Other', sub: 'Soccer, Basketball, etc.', icon: Target, color: 'amber' },
                ].map((cat) => {
                  const Icon = cat.icon;
                  const isSel = activityCategory === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => { haptics.light(); setActivityCategory(cat.value); }}
                      className={cn(
                        "p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5",
                        isSel
                          ? "bg-sky-500/15 border-sky-500/60 shadow-sm text-foreground"
                          : "bg-background/60 hover:bg-background border-border/40 text-muted-foreground"
                      )}
                    >
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                        isSel ? "bg-sky-500 text-white" : "bg-muted text-muted-foreground"
                      )}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate text-foreground">{cat.label}</div>
                        <div className="text-[9px] text-muted-foreground truncate">{cat.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label className="text-[11px] text-muted-foreground font-semibold">Activity Title / Name</Label>
              <Input
                placeholder="e.g. Badminton Match / Outdoor Run"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
                className="mt-1 h-10 bg-background/80 rounded-xl font-bold text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-[11px] text-muted-foreground font-semibold">Duration (Mins)</Label>
                <Input
                  type="number"
                  placeholder="45"
                  value={durationMinutes || ''}
                  onChange={(e) => {
                    const mins = parseInt(e.target.value) || 0;
                    setDurationMinutes(mins);
                    // auto re-calculate calories based on preset if active
                    const pa = presetActivities.find(p => p.name === activityType);
                    if (pa) setCaloriesBurned(Math.round(pa.defaultCalPerMin * mins));
                  }}
                  className="mt-1 h-10 bg-background/80 rounded-xl text-xs font-bold text-center"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground font-semibold">Distance (Km)</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="0.0"
                  value={distanceKm === 0 ? '' : distanceKm}
                  onChange={(e) => setDistanceKm(parseFloat(e.target.value) || 0)}
                  className="mt-1 h-10 bg-background/80 rounded-xl text-xs font-bold text-center"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground font-semibold">Calories (Kcal)</Label>
                <Input
                  type="number"
                  placeholder="350"
                  value={caloriesBurned === 0 ? '' : caloriesBurned}
                  onChange={(e) => setCaloriesBurned(parseInt(e.target.value) || 0)}
                  className="mt-1 h-10 bg-background/80 rounded-xl text-xs font-bold text-center"
                />
              </div>
            </div>

            {/* Sport Specific Match / Effort Details */}
            <div className="p-3 bg-muted/20 border border-border/40 rounded-xl space-y-3">
              <Label className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Sport Match & Effort Details</Label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-[10px] text-muted-foreground">Opponent / Partner</Label>
                  <Input
                    placeholder="e.g. Alex"
                    value={opponent}
                    onChange={(e) => setOpponent(e.target.value)}
                    className="h-8 text-xs bg-background/80 rounded-lg mt-0.5"
                  />
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Match Score / Result</Label>
                  <Input
                    placeholder="e.g. 21-18, 21-15 (Won)"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="h-8 text-xs bg-background/80 rounded-lg mt-0.5"
                  />
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Intensity Level</Label>
                  <select
                    value={intensity}
                    onChange={(e: any) => setIntensity(e.target.value)}
                    className="h-8 w-full bg-background/80 border border-border/40 text-xs font-bold rounded-lg mt-0.5 px-2"
                  >
                    <option value="Light">Light Effort</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High Intensity</option>
                    <option value="Intense">All Out / Peak</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* MODE 2: GYM STRENGTH WORKOUT (Original) */
          <div className="bg-card/70 border border-border/50 rounded-2xl p-4 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Dumbbell className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-black uppercase tracking-wider text-foreground">Workout Details</h4>
              </div>
            </div>

            {/* Routine Quick Picker Chips */}
            {routines.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Quick Load Routine Template</Label>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {routines.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleApplyRoutine(r)}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-muted/40 hover:bg-emerald-500/20 text-foreground hover:text-emerald-400 border border-border/40 hover:border-emerald-500/40 transition-all whitespace-nowrap flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3 text-emerald-400 shrink-0" />
                      {r.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Label className="text-[11px] text-muted-foreground font-semibold">Session Name</Label>
                <Input
                  placeholder="Push Day / Leg Day"
                  value={workoutName}
                  onChange={(e) => setWorkoutName(e.target.value)}
                  className="mt-1 h-10 bg-background/80 rounded-xl font-bold text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground font-semibold">Duration (Mins)</Label>
                <Input
                  type="number"
                  placeholder="45"
                  value={durationMinutes || ''}
                  onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 0)}
                  className="mt-1 h-10 bg-background/80 rounded-xl text-xs font-bold text-center"
                />
              </div>
            </div>

            {/* Logged Exercises Table */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-foreground">Exercises ({exercises.length})</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsExercisePickerOpen(true)}
                  className="h-8 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-xl text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Exercise
                </Button>
              </div>

              {exercises.length === 0 ? (
                <div className="text-center py-6 border border-dashed border-border/40 rounded-xl p-4 bg-muted/10">
                  <p className="text-xs text-muted-foreground">No exercises added yet.</p>
                  <button
                    type="button"
                    onClick={() => setIsExercisePickerOpen(true)}
                    className="text-xs font-bold text-emerald-400 hover:underline mt-1 inline-block"
                  >
                    Click here to pick exercises from library
                  </button>
                </div>
              ) : (
                exercises.map((ex, exIdx) => {
                  const isCollapsed = !!collapsedFormExercises[exIdx];
                  const totalSets = ex.sets.length;
                  return (
                    <div key={exIdx} className="p-3 bg-muted/20 border border-border/40 rounded-xl space-y-2">
                      <div
                        className="flex items-center justify-between cursor-pointer select-none gap-2"
                        onClick={() => toggleCollapseFormExercise(exIdx)}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-foreground truncate">{ex.exerciseName}</span>
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-mono font-bold shrink-0">
                            {totalSets} {totalSets === 1 ? 'set' : 'sets'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveExercise(exIdx);
                            }}
                            className="p-1 text-muted-foreground hover:text-destructive"
                            title="Remove exercise"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <div className="p-0.5 text-muted-foreground">
                            {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                          </div>
                        </div>
                      </div>

                      {!isCollapsed && (
                        <>
                          <div className="space-y-1.5 pt-1">
                            {ex.sets.map((set, setIdx) => (
                              <div key={set.id} className="flex items-center gap-2 text-xs">
                                <span className="w-5 font-mono text-muted-foreground font-bold">#{set.setNumber}</span>
                                <Input
                                  type="number"
                                  step="0.5"
                                  placeholder="Kg"
                                  value={set.weightKg === 0 ? '' : set.weightKg}
                                  onChange={(e) => handleUpdateSet(exIdx, setIdx, 'weightKg', parseFloat(e.target.value) || 0)}
                                  className="h-7 w-20 text-center font-bold text-xs bg-background/80 rounded-lg"
                                />
                                <span className="text-muted-foreground text-[10px]">kg x</span>
                                <Input
                                  type="number"
                                  placeholder="Reps"
                                  value={set.reps === 0 ? '' : set.reps}
                                  onChange={(e) => handleUpdateSet(exIdx, setIdx, 'reps', parseInt(e.target.value) || 0)}
                                  className="h-7 w-20 text-center font-bold text-xs bg-background/80 rounded-lg"
                                />
                                <span className="text-muted-foreground text-[10px]">reps</span>
                                {ex.sets.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSet(exIdx, setIdx)}
                                    className="p-1 text-muted-foreground hover:text-destructive ml-auto"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleAddSet(exIdx)}
                            className="text-[11px] text-emerald-400 font-bold hover:underline flex items-center gap-1 pt-1"
                          >
                            <Plus className="w-3 h-3" /> Add Set
                          </button>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Notes */}
        <div className="space-y-1">
          <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Notes / Comments</Label>
          <Textarea
            placeholder="How did the session feel?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="bg-background/50 border-border/40 text-xs min-h-[60px] rounded-xl resize-none font-medium"
          />
        </div>

        {/* ── Swipe to submit slider ── */}
        <SwipeToAdd
          onConfirm={handleConfirmSave}
          isSubmitting={isSaving}
          success={success}
          label="Swipe to Log Workout"
        />

        {/* Exercise Library Dialog */}
        <ExerciseLibraryModal
          isOpen={isExercisePickerOpen}
          onClose={() => setIsExercisePickerOpen(false)}
          onSelectExercise={handleAddExerciseFromLibrary}
        />
      </div>
    );
  }
);

export function GymEntryForm({ open, onOpenChange, initialLog, onSuccess }: GymEntryFormProps) {
  const isMobile = useIsMobile();

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const formContent = (
    <FormBody
      initialLog={initialLog}
      onDone={() => { onOpenChange(false); }}
      onSaveSuccess={() => { onSuccess?.(); }}
    />
  );

  const modalTitle = initialLog ? 'Edit Workout / Activity' : 'New Workout / Activity';

  const overlay = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
            onClick={() => onOpenChange(false)}
          />

          {isMobile ? (
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full z-[9999] rounded-t-3xl border-t border-border/40 overflow-hidden pointer-events-auto"
              style={{ background: 'hsl(var(--background))', maxHeight: '92dvh', display: 'flex', flexDirection: 'column' }}
            >
              <div className="flex justify-center pt-3 pb-1 shrink-0">
                <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
              </div>
              <div className="relative flex items-center justify-center px-5 py-3 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-xl bg-emerald-500 flex items-center justify-center shadow-glow">
                    {initialLog ? <Pencil className="h-4 w-4 text-white" /> : <Dumbbell className="h-4 w-4 text-white" />}
                  </div>
                  <h2 className="text-sm font-bold leading-none">{modalTitle}</h2>
                </div>
                <button
                  onClick={() => onOpenChange(false)}
                  className="absolute right-5 h-8 w-8 rounded-xl bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-y-auto flex-1 px-5 pb-10" style={{ overscrollBehavior: 'contain' }}>
                {formContent}
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xl z-[9999] rounded-2xl border border-border/50 shadow-2xl overflow-hidden pointer-events-auto"
              style={{ background: 'hsl(var(--background))', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border/30 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-emerald-500 flex items-center justify-center shadow-glow">
                    {initialLog ? <Pencil className="h-4 w-4 text-white" /> : <Dumbbell className="h-4 w-4 text-white" />}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold leading-none">{modalTitle}</h2>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {initialLog ? 'Update details of logged session' : 'Log workout exercises, sports or outdoor activity'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onOpenChange(false)}
                  className="h-8 w-8 rounded-xl bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-y-auto flex-1 px-6 py-5">
                {formContent}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(overlay, document.body);
}
