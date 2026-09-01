import React from 'react';
import { Sparkles, Pause, Volume2, VolumeX, X } from 'lucide-react';
import { haptics } from '@/lib/haptics';

interface WrappedControlsProps {
  monthName: string;
  isPaused: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
}

export const WrappedControls: React.FC<WrappedControlsProps> = ({
  monthName,
  isPaused,
  isMuted,
  onToggleMute,
  onClose,
}) => {
  return (
    <div className="flex items-center justify-between px-1 pt-2">
      <div className="flex items-center gap-2">
        <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 backdrop-blur-xl text-[10px] font-black uppercase tracking-widest text-white/90 flex items-center gap-1.5 shadow-sm">
          <Sparkles className="w-3 h-3 text-pink-300 animate-pulse" />
          <span>{monthName} Wrapped</span>
        </span>

        {isPaused && (
          <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 border border-amber-500/30 px-2.5 py-0.5 rounded-full backdrop-blur-md flex items-center gap-1 animate-fadeIn">
            <Pause className="w-2.5 h-2.5" /> Paused
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Mute / Unmute Toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.selection();
            onToggleMute();
          }}
          aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white/90 transition-all active:scale-90 backdrop-blur-xl"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-rose-300" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-300" />
          )}
        </button>

        {/* Close Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.medium();
            onClose();
          }}
          aria-label="Close story"
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white transition-all active:scale-90 backdrop-blur-xl"
        >
          <X className="w-4.5 h-4.5" />
        </button>
      </div>
    </div>
  );
};
