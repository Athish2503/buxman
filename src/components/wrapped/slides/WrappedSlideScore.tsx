import React from 'react';
import { motion } from 'framer-motion';
import { Trophy, Share2, RotateCcw } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { useCountUp } from '../wrapped-utils';
import { WrappedShareCard } from '../WrappedShareCard';
import { haptics } from '@/lib/haptics';
import { MOTION_EASE } from '../wrapped-theme';

interface WrappedSlideScoreProps {
  data: MonthlyWrappedData;
  insights: WrappedCopyInsights;
  isActive: boolean;
  onShare: () => void;
  onReplay: () => void;
}

export const WrappedSlideScore: React.FC<WrappedSlideScoreProps> = ({
  data,
  insights,
  isActive,
  onShare,
  onReplay,
}) => {
  const animatedScore = useCountUp(data.financialScore, 900, isActive);

  return (
    <div className="flex flex-col items-center justify-between h-full space-y-3 text-center py-1 text-white">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white"
      >
        <Trophy className="w-3.5 h-3.5 text-[#A7F3D0]" strokeWidth={1.75} />
        <span>Financial score</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.06, ease: MOTION_EASE }}
        className="space-y-0.5"
      >
        <div className="font-display text-5xl font-semibold tracking-tight text-white tabular-nums">
          {animatedScore}
        </div>
        <p className="text-xs font-semibold text-[#A7F3D0]">
          {data.healthScoreBadge}
        </p>
        <p className="text-xs text-white/80 max-w-xs mx-auto pt-0.5">
          {insights.scoreCommentary}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.12, ease: MOTION_EASE }}
        className="w-full max-w-xs"
      >
        <WrappedShareCard data={data} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.18, ease: MOTION_EASE }}
        className="w-full max-w-xs space-y-2 pt-1"
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.medium();
            onShare();
          }}
          className="w-full h-10 rounded-[12px] bg-white hover:bg-white/95 text-[#383BB5] font-semibold text-xs flex items-center justify-center gap-2 transition-colors shadow-xs"
        >
          <Share2 className="w-3.5 h-3.5" strokeWidth={2} /> Share summary card
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.selection();
            onReplay();
          }}
          className="w-full h-9 rounded-[12px] bg-white/15 hover:bg-white/25 border border-white/20 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} /> Replay
        </button>
      </motion.div>
    </div>
  );
};
