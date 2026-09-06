import React from 'react';
import { Sparkles, Play, ArrowRight, Trophy, Flame, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { wrappedService } from '@/lib/wrapped-service';
import { formatEditorialCurrency } from './wrapped-utils';

interface MonthlyWrappedBannerProps {
  onOpenWrapped: () => void;
  onDismiss?: () => void;
}

export const MonthlyWrappedBanner: React.FC<MonthlyWrappedBannerProps> = ({ onOpenWrapped, onDismiss }) => {
  const data = wrappedService.getMonthlyWrappedData();

  const handleTap = () => {
    audio.shimmer?.();
    haptics.medium();
    wrappedService.markMonthAsViewed();
    onOpenWrapped();
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptics.light();
    wrappedService.markMonthAsViewed();
    onDismiss?.();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.96 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      onClick={handleTap}
      className="relative overflow-hidden rounded-[2.5rem] p-6 sm:p-7 cursor-pointer group shadow-2xl border border-white/20 select-none press-scale"
      style={{
        background: 'linear-gradient(135deg, #18002E 0%, #3B0764 50%, #0F172A 100%)',
      }}
    >
      {/* Dismiss Button */}
      {onDismiss && (
        <button
          onClick={handleDismiss}
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 text-white/75 hover:text-white flex items-center justify-center transition-all active:scale-90"
          title="Dismiss banner"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Background Layered Animated Ambient Glows */}
      <div className="absolute -top-32 -left-32 w-80 h-80 bg-purple-500/30 rounded-full blur-3xl group-hover:scale-125 transition-transform duration-700 pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-pink-500/30 rounded-full blur-3xl group-hover:scale-125 transition-transform duration-700 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.15),transparent_70%)] pointer-events-none" />

      {/* Noise/Grain Subtle Vignette */}
      <div className="absolute inset-0 bg-black/10 pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        {/* Left Section: Badges + Story Title + Teaser Stats */}
        <div className="space-y-3 max-w-xl">
          {/* Top Pill Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-black uppercase tracking-widest text-pink-200 backdrop-blur-md flex items-center gap-1.5 shadow-sm">
              <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
              <span>{data.monthName} Wrapped</span>
            </span>

            <span className="px-2.5 py-1 rounded-full bg-pink-500/20 border border-pink-400/30 text-[9px] font-black uppercase tracking-wider text-pink-300 backdrop-blur-md flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-ping" /> New Story
            </span>

            {data.financialScore >= 750 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/30 text-[9px] font-bold text-amber-300 backdrop-blur-md flex items-center gap-1">
                <Trophy className="w-3 h-3 text-amber-300" /> {data.healthScoreBadge}
              </span>
            )}
          </div>

          {/* Emotional Title */}
          <div>
            <h3 className="text-xl sm:text-2xl font-display font-black tracking-tight text-white flex items-center gap-2">
              Your money had a story.
            </h3>
            <p className="text-xs font-semibold text-purple-200/80 mt-0.5">
              Relive your monthly spending, workout volume & lifestyle highlights in a 6-part reel.
            </p>
          </div>

          {/* 3 Teaser Stat Pills */}
          <div className="flex items-center gap-3 pt-1">
            <div className="px-3 py-1.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
              <span className="text-sm font-black text-amber-300 tracking-tight">
                {formatEditorialCurrency(data.totalSpent, data.currency)}
              </span>
              <span className="text-[10px] font-bold text-white/70 ml-1.5 uppercase">spent</span>
            </div>

            <div className="px-3 py-1.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
              <span className="text-sm font-black text-emerald-300 tracking-tight">
                {data.workoutCount}
              </span>
              <span className="text-[10px] font-bold text-white/70 ml-1.5 uppercase">workouts</span>
            </div>

            <div className="px-3 py-1.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
              <span className="text-sm font-black text-cyan-300 tracking-tight">
                {data.transactionCount}
              </span>
              <span className="text-[10px] font-bold text-white/70 ml-1.5 uppercase">txns</span>
            </div>
          </div>
        </div>

        {/* Right Section: Irresistible Watch Button */}
        <div className="w-full md:w-auto flex items-center justify-end shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleTap();
            }}
            className="w-full md:w-auto h-12 px-6 rounded-2xl bg-white text-purple-950 hover:bg-white/90 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-2xl shadow-purple-950/60 transition-all group-hover:scale-105 active:scale-95 border border-white/40"
          >
            <Play className="w-4 h-4 fill-purple-950" /> Watch Story
            <ArrowRight className="w-4 h-4 ml-0.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
