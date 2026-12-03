import React, { useState, useMemo } from 'react';
import { Search, Plus, Dumbbell, Check, Activity, Zap, Trophy, Heart, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Exercise, MuscleGroup, EquipmentType } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

interface ExerciseLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectExercise: (exercise: Exercise) => void;
}

const MUSCLE_GROUPS: MuscleGroup[] = [
  'Full Body', 'Chest', 'Back', 'Legs', 'Shoulders', 'Biceps', 'Triceps', 'Abs', 'Cardio'
];

const EQUIPMENT_TYPES: EquipmentType[] = [
  'Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Smith Machine', 'Other'
];

const MUSCLE_COLORS: Record<string, string> = {
  Chest: 'bg-success/12 text-success border-success/25',
  Back: 'bg-info/12 text-info border-info/25',
  Legs: 'bg-primary/12 text-primary border-primary/25',
  Shoulders: 'bg-warning/15 text-warning border-warning/30',
  Biceps: 'bg-primary/12 text-primary border-primary/25',
  Triceps: 'bg-info/12 text-info border-info/25',
  Abs: 'bg-mint/12 text-mint border-mint/25',
  Cardio: 'bg-destructive/12 text-destructive border-destructive/25',
  'Full Body': 'bg-primary/12 text-primary border-primary/25',
};

export const ExerciseLibraryModal: React.FC<ExerciseLibraryModalProps> = ({
  isOpen,
  onClose,
  onSelectExercise,
}) => {
  const [search, setSearch] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);

  // Custom Exercise Form
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState<MuscleGroup>('Chest');
  const [newExEquipment, setNewExEquipment] = useState<EquipmentType>('Dumbbell');

  const exercises = gymService.getExercises();

  const filteredExercises = useMemo(() => {
    return exercises.filter(ex => {
      const matchesSearch = ex.name.toLowerCase().includes(search.toLowerCase()) ||
                            ex.primaryMuscle.toLowerCase().includes(search.toLowerCase()) ||
                            ex.equipment.toLowerCase().includes(search.toLowerCase());
      const matchesMuscle = selectedMuscle === 'ALL' || ex.primaryMuscle === selectedMuscle;
      const matchesCategory = selectedCategory === 'ALL' || (ex.category || 'Gym Strength') === selectedCategory;
      return matchesSearch && matchesMuscle && matchesCategory;
    });
  }, [exercises, search, selectedMuscle, selectedCategory]);

  const CATEGORY_CHIPS = [
    { label: 'All activities', value: 'ALL', icon: Zap },
    { label: 'Gym strength', value: 'Gym Strength', icon: Dumbbell },
    { label: 'Racket & sports', value: 'Racket & Ball Sports', icon: Trophy },
    { label: 'Outdoor & cardio', value: 'Outdoor & Cardio', icon: Activity },
    { label: 'Mind & mobility', value: 'Mind & Mobility', icon: Heart },
  ];

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) {
      toast.error('Please enter an exercise name');
      return;
    }
    const created = gymService.addCustomExercise({
      name: newExName.trim(),
      primaryMuscle: newExMuscle,
      equipment: newExEquipment,
    });
    haptics.success();
    toast.success('Custom exercise created');
    onSelectExercise(created);
    setIsCreatingCustom(false);
    setNewExName('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[88dvh] flex flex-col bg-card border-border p-5 rounded-[24px] overflow-hidden shadow-xl">
        <DialogHeader className="pb-2 shrink-0">
          <DialogTitle className="text-lg font-semibold text-foreground flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            Exercise library
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Select an exercise or filter by muscle group to add to your session.
          </DialogDescription>
        </DialogHeader>

        {!isCreatingCustom ? (
          <div className="flex flex-col flex-1 min-h-0 space-y-3">
            {/* Search Input */}
            <div className="relative shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search exercise, muscle, or equipment"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-9 h-10 bg-input-bg border-border rounded-xl text-xs font-medium"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-surface-3 hover:bg-surface-4 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Activity Category Filter Scroll Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 shrink-0 no-scrollbar">
              {CATEGORY_CHIPS.map((cat) => {
                const Icon = cat.icon;
                const active = selectedCategory === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => { haptics.selection(); setSelectedCategory(cat.value); }}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors border flex items-center gap-1.5',
                      active
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-surface-2 text-muted-foreground border-border hover:text-foreground hover:bg-surface-3'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Muscle Filter Scroll Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 shrink-0 no-scrollbar">
              <button
                type="button"
                onClick={() => { haptics.selection(); setSelectedMuscle('ALL'); }}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border',
                  selectedMuscle === 'ALL'
                    ? 'bg-selected text-primary border-primary/30 font-semibold'
                    : 'bg-surface-2/60 text-muted-foreground border-border hover:text-foreground'
                )}
              >
                All muscles
              </button>
              {MUSCLE_GROUPS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { haptics.selection(); setSelectedMuscle(m); }}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border',
                    selectedMuscle === m
                      ? 'bg-selected text-primary border-primary/30 font-semibold'
                      : 'bg-surface-2/60 text-muted-foreground border-border hover:text-foreground'
                  )}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Count meta */}
            <div className="flex items-center justify-between px-0.5 text-[11px] text-muted-foreground font-medium shrink-0">
              <span className="tabular-nums">{filteredExercises.length} {filteredExercises.length === 1 ? 'exercise' : 'exercises'}</span>
              {(selectedCategory !== 'ALL' || selectedMuscle !== 'ALL' || search) && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setSelectedCategory('ALL'); setSelectedMuscle('ALL'); }}
                  className="text-primary hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>

            {/* Exercise List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[220px] pb-1 no-scrollbar">
              {filteredExercises.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-xs bg-surface-2/50 rounded-2xl border border-dashed border-border p-4 space-y-3">
                  <p>No exercises matching "{search}".</p>
                  {search.trim() && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => { setNewExName(search.trim()); setIsCreatingCustom(true); }}
                      className="rounded-xl text-xs font-medium border-primary/30 text-primary hover:bg-selected"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Create "{search.trim()}"
                    </Button>
                  )}
                </div>
              ) : (
                filteredExercises.map((ex) => {
                  const muscleBadgeStyle = MUSCLE_COLORS[ex.primaryMuscle] || 'bg-primary/12 text-primary border-primary/25';
                  return (
                    <button
                      key={ex.id}
                      onClick={() => {
                        haptics.medium();
                        onSelectExercise(ex);
                        onClose();
                      }}
                      className="w-full text-left p-3.5 rounded-2xl bg-surface-2/50 hover:bg-surface-2 border border-border hover:border-primary/35 transition-colors flex items-center justify-between group active:scale-[0.99]"
                    >
                      <div className="space-y-1.5 min-w-0 pr-2">
                        <div className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors flex items-center gap-2 truncate">
                          <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                          <span className="truncate">{ex.name}</span>
                        </div>
                        
                        {/* Badges */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${muscleBadgeStyle}`}>
                            {ex.primaryMuscle}
                          </span>
                          <span className="text-[11px] font-medium text-muted-foreground bg-card px-2 py-0.5 rounded-md border border-border">
                            {ex.equipment}
                          </span>
                          {ex.isCustom && (
                            <span className="text-[11px] font-medium text-warning bg-warning/10 px-2 py-0.5 rounded-md border border-warning/25">
                              Custom
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 opacity-80 group-hover:opacity-100 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        <Plus className="w-4 h-4" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Create Custom Exercise Button */}
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreatingCustom(true)}
              className="w-full border-dashed border-primary/35 hover:border-primary text-primary hover:bg-selected rounded-2xl h-10 text-xs font-medium shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Create custom exercise
            </Button>
          </div>
        ) : (
          /* Custom Exercise Form */
          <form onSubmit={handleCreateCustom} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Exercise name</label>
              <Input
                placeholder="e.g., Cable Face Pull"
                value={newExName}
                onChange={(e) => setNewExName(e.target.value)}
                className="mt-1.5 h-10 bg-input-bg border-border rounded-xl font-medium text-xs"
                autoFocus
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Primary muscle group</label>
              <select
                value={newExMuscle}
                onChange={(e) => setNewExMuscle(e.target.value as MuscleGroup)}
                className="w-full mt-1.5 p-2.5 rounded-xl bg-input-bg border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Equipment type</label>
              <select
                value={newExEquipment}
                onChange={(e) => setNewExEquipment(e.target.value as EquipmentType)}
                className="w-full mt-1.5 p-2.5 rounded-xl bg-input-bg border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {EQUIPMENT_TYPES.map((eq) => (
                  <option key={eq} value={eq}>{eq}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsCreatingCustom(false)}
                className="flex-1 rounded-xl text-xs font-medium"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground rounded-xl text-xs font-medium"
              >
                <Check className="w-4 h-4 mr-1.5" />
                Save exercise
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
