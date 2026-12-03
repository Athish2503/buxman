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
        <span className="px-2.5 py-1 rounded-md bg-[#232325] border border-white/10 text-xs font-medium text-[#ededed]">
          {monthName}
        </span>

        {isPaused && (
          <span className="text-xs font-medium text-[#e89c2e] bg-[#232325] border border-white/10 px-2 py-0.5 rounded-md flex items-center gap-1">
            <Pause className="w-3 h-3" strokeWidth={1.6} /> Paused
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
          className="w-8 h-8 rounded-lg bg-[#232325] hover:bg-[#2d2d30] border border-white/10 flex items-center justify-center text-[#a1a1a6] hover:text-[#ededed] transition-colors"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" strokeWidth={1.6} />
          ) : (
            <Volume2 className="w-4 h-4" strokeWidth={1.6} />
          )}
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.medium();
            onClose();
          }}
          aria-label="Close recap"
          className="w-8 h-8 rounded-lg bg-[#232325] hover:bg-[#2d2d30] border border-white/10 flex items-center justify-center text-[#a1a1a6] hover:text-[#ededed] transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
};
