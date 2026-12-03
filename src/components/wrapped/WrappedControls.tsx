import React from 'react';
import { Pause, Volume2, VolumeX, X } from 'lucide-react';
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
        <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white">
          {monthName}
        </span>

        {isPaused && (
          <span className="text-xs font-medium text-white bg-[#E3A440]/25 border border-[#E3A440]/40 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <Pause className="w-3 h-3" strokeWidth={1.75} /> Paused
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.selection();
            onToggleMute();
          }}
          aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
          className="w-8 h-8 rounded-[10px] bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-colors"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            <Volume2 className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.medium();
            onClose();
          }}
          aria-label="Close recap"
          className="w-8 h-8 rounded-[10px] bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
};
