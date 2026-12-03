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
    <div className="flex flex-col items-center justify-between h-full space-y-3 text-center py-1">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.22, ease: MOTION_EASE }}
        className="flex items-center gap-1.5 text-xs font-medium text-[#4cc38a]"
      >
        <Trophy className="w-3.5 h-3.5" strokeWidth={1.6} />
        <span>Financial score</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.24, delay: 0.06, ease: MOTION_EASE }}
        className="space-y-0.5"
      >
        <div className="text-5xl font-medium tracking-tight text-[#ededed] tabular-nums">
          {animatedScore}
        </div>
        <p className="text-xs font-medium text-[#4cc38a]">
          {data.healthScoreBadge}
        </p>
        <p className="text-xs text-[#a1a1a6] max-w-xs mx-auto pt-0.5">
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
          className="w-full h-10 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" strokeWidth={1.6} /> Share summary card
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.selection();
            onReplay();
          }}
          className="w-full h-9 rounded-lg bg-[#232325] hover:bg-[#2d2d30] border border-white/10 text-[#a1a1a6] hover:text-[#ededed] font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} /> Replay
        </button>
      </motion.div>
    </div>
  );
};
