import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { WorkoutLog } from '@/types/gym';
import { Dumbbell, Trophy, Calendar, Clock, Share2, Copy, Check, Flame } from 'lucide-react';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';

interface WorkoutShareCardProps {
  log: WorkoutLog | null;
  isOpen: boolean;
  onClose: () => void;
}

export const WorkoutShareCard: React.FC<WorkoutShareCardProps> = ({ log, isOpen, onClose }) => {
  const [copied, setCopied] = React.useState(false);

  if (!log) return null;

  const isSport = log.activityCategory === 'Racket & Ball Sports' || log.activityCategory === 'Other Sports' || log.name.toLowerCase().includes('badminton') || log.name.toLowerCase().includes('tennis');
  const isCardio = log.activityCategory === 'Outdoor & Cardio' || (log.distanceKm && log.distanceKm > 0);
  const iconEmoji = isSport ? '🎾' : isCardio ? '🏃' : log.activityCategory === 'Mind & Mobility' ? '🧘' : '🏋️';

  const exerciseNames = log.exercises ? log.exercises.map((e) => e.exerciseName).join(', ') : log.name;
  const totalSets = log.exercises ? log.exercises.reduce((acc, e) => acc + (e.sets ? e.sets.length : 0), 0) : 0;

  // Find heaviest set in workout
  let maxWeight = 0;
  let maxWeightExercise = '';
  if (log.exercises) {
    log.exercises.forEach((ex) => {
      if (ex.sets) {
        ex.sets.forEach((s) => {
          if (s.weightKg > maxWeight) {
            maxWeight = s.weightKg;
            maxWeightExercise = ex.exerciseName;
          }
        });
      }
    });
  }

  const formattedDate = new Date(log.date).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const shareText = `${iconEmoji} ${log.name} Completed!\n📅 ${formattedDate}\n⏱️ Duration: ${log.durationMinutes} mins` +
    (log.distanceKm ? `\n📍 Distance: ${log.distanceKm} km` : '') +
    (log.caloriesBurned ? `\n🔥 Calories: ${log.caloriesBurned} kcal` : '') +
    (log.totalVolumeKg > 0 ? `\n💪 Volume: ${log.totalVolumeKg.toLocaleString()} kg` : '') +
    (log.sportDetails?.score ? `\n🏆 Match Score: ${log.sportDetails.score}` : '') +
    `\n\nLogged with Pixel Gym & Fitness 🚀`;

  const handleCopyText = () => {
    haptics.medium();
    navigator.clipboard.writeText(shareText);
    setCopied(true);
    toast.success('Activity summary copied to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md border border-border/80 bg-slate-950 text-white rounded-3xl p-6 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-black text-foreground flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Share2 className="w-5 h-5 text-emerald-400" />
              Activity Summary Card
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Aesthetic Visual Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-emerald-950/40 border border-emerald-500/30 p-5 space-y-4 shadow-xl my-2">
          {/* Background Decorative glow */}
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-lg">
                {iconEmoji}
              </div>
              <div>
                <h3 className="font-black text-base text-white tracking-tight">{log.name}</h3>
                <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                  <Calendar className="w-3 h-3 text-emerald-400" /> {formattedDate}
                </span>
              </div>
            </div>
            <span className="bg-emerald-500 text-slate-950 font-black text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full shadow-md">
              COMPLETED
            </span>
          </div>

          {/* Key Performance Stats */}
          <div className="grid grid-cols-3 gap-2 py-1">
            <div className="bg-slate-800/60 rounded-xl p-2.5 border border-white/5 text-center">
              <div className="text-[10px] text-slate-400 font-semibold flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-cyan-400" /> Time
              </div>
              <div className="text-lg font-black text-white mt-0.5">{log.durationMinutes}m</div>
            </div>

            <div className="bg-slate-800/60 rounded-xl p-2.5 border border-white/5 text-center">
              <div className="text-[10px] text-slate-400 font-semibold flex items-center justify-center gap-1">
                <Flame className="w-3 h-3 text-orange-400" /> {log.caloriesBurned ? 'Calories' : 'Volume'}
              </div>
              <div className="text-lg font-black text-amber-400 mt-0.5">
                {log.caloriesBurned ? `${log.caloriesBurned} kcal` : `${(log.totalVolumeKg / 1000).toFixed(1)}k kg`}
              </div>
            </div>

            <div className="bg-slate-800/60 rounded-xl p-2.5 border border-white/5 text-center">
              <div className="text-[10px] text-slate-400 font-semibold flex items-center justify-center gap-1">
                <Trophy className="w-3 h-3 text-emerald-400" /> {log.distanceKm ? 'Distance' : 'Sets'}
              </div>
              <div className="text-lg font-black text-emerald-400 mt-0.5">
                {log.distanceKm ? `${log.distanceKm} km` : totalSets}
              </div>
            </div>
          </div>

          {/* Sport / Match Details */}
          {log.sportDetails && (log.sportDetails.score || log.sportDetails.opponent) && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Match Details:</span>
              <span className="font-bold text-emerald-400 font-mono">
                {log.sportDetails.score ? `Score: ${log.sportDetails.score}` : ''} {log.sportDetails.opponent ? `(Vs ${log.sportDetails.opponent})` : ''}
              </span>
            </div>
          )}

          {/* Exercise list summary */}
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-bold text-slate-300">Exercises Logged:</div>
            <div className="flex flex-wrap gap-1.5">
              {log.exercises.map((ex, i) => (
                <span
                  key={i}
                  className="text-[11px] bg-slate-800/80 text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-500/20 font-medium"
                >
                  {ex.exerciseName} ({ex.sets.length})
                </span>
              ))}
            </div>
          </div>

          {maxWeight > 0 && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Top Lift Achieved:</span>
              <span className="font-bold text-emerald-400 font-mono">
                {maxWeightExercise}: {maxWeight} kg
              </span>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex gap-2">
          <Button
            onClick={handleCopyText}
            className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl h-11 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
          >
            {copied ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Summary!' : 'Copy Shareable Text'}
          </Button>

          <Button
            onClick={onClose}
            variant="outline"
            className="border-slate-800 text-slate-300 hover:bg-slate-900 rounded-xl h-11 text-xs"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
