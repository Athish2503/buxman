import React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { haptics } from '@/lib/haptics';

interface JourneyPlaybackProps {
  isPlaying: boolean;
  isCompleted: boolean;
  disabled?: boolean;
  onPlay: () => void;
  onPause: () => void;
  onReplay: () => void;
}

export const JourneyPlayback: React.FC<JourneyPlaybackProps> = ({
  isPlaying,
  isCompleted,
  disabled = false,
  onPlay,
  onPause,
  onReplay,
}) => {
  return (
    <div className="flex items-center gap-2">
      {isPlaying ? (
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onPause();
          }}
          className="h-9 px-3.5 rounded-xl garage-glass text-foreground text-xs font-semibold flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
        >
          <Pause className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
          <span>Pause</span>
        </button>
      ) : isCompleted ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            haptics.light();
            onReplay();
          }}
          className="h-9 px-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Replay</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            haptics.light();
            onPlay();
          }}
          className="h-9 px-3.5 rounded-xl bg-primary/10 border border-primary/20 text-primary text-xs font-semibold flex items-center gap-2 hover:bg-primary/15 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Play Route</span>
        </button>
      )}
    </div>
  );
};
