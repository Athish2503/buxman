import React from 'react';
import { motion } from 'framer-motion';
import { Trophy, Share2, RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { WrappedCopyInsights } from '../wrapped-copy';
import { useCountUp } from '../wrapped-utils';
import { WrappedShareCard } from '../WrappedShareCard';
import { haptics } from '@/lib/haptics';
import { rewardBurst } from '@/lib/utils';
import { audio } from '@/lib/audio';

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
  const animatedScore = useCountUp(data.financialScore, 1500, isActive);

  return (
    <div className="flex flex-col items-center justify-between h-full space-y-4 text-center px-1 py-2">
      {/* Header Tag */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={isActive ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
        className="flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase tracking-widest backdrop-blur-md"
      >
        <Trophy className="w-3.5 h-3.5 text-amber-300" />
        <span>Financial Health Score</span>
      </motion.div>

      {/* Hero Animated Score Display */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={{ duration: 0.5, delay: 0.15 }}
        className="space-y-1"
      >
        <div className="text-6xl sm:text-7xl font-display font-black tracking-tighter text-amber-300 drop-shadow-[0_0_25px_rgba(251,191,36,0.5)]">
          {animatedScore}
        </div>
        <p className="text-xs font-black uppercase tracking-widest text-amber-200/90">
          {data.healthScoreBadge}
        </p>
        <p className="text-xs font-semibold text-white/80 max-w-xs mx-auto pt-1">
          "{insights.scoreCommentary}"
        </p>
      </motion.div>

      {/* Embedded Social Share Card (Captured by html2canvas) */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={isActive ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 20, scale: 0.95 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="w-full max-w-xs"
      >
        <WrappedShareCard data={data} />
      </motion.div>

      {/* Action Buttons */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.4, delay: 0.45 }}
        className="w-full max-w-xs space-y-2 pt-1"
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.medium();
            onShare();
          }}
          className="w-full h-12 rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-purple-600 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl hover:scale-105 active:scale-95 transition-all"
        >
          <Share2 className="w-4 h-4" /> Share Wrapped Story Card
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            haptics.selection();
            onReplay();
          }}
          className="w-full h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/80 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Replay Story
        </button>
      </motion.div>
    </div>
  );
};
