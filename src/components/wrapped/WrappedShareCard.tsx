import React from 'react';
import { Trophy, Sparkles, ShieldCheck, Dumbbell, Wallet, Utensils } from 'lucide-react';
import { MonthlyWrappedData } from '@/lib/wrapped-service';
import { formatEditorialCurrency, formatEditorialNumber } from './wrapped-utils';
import { UserAvatarIcon } from '@/lib/avatar-icons';

interface WrappedShareCardProps {
  data: MonthlyWrappedData;
}

export const WrappedShareCard: React.FC<WrappedShareCardProps> = ({ data }) => {
  return (
    <div
      id="wrapped-share-card"
      className="relative overflow-hidden rounded-[2.5rem] p-6 text-white border border-amber-400/40 shadow-2xl w-full max-w-sm mx-auto select-none"
      style={{
        background: 'linear-gradient(160deg, #18002E 0%, #3B0764 45%, #0F172A 100%)',
      }}
    >
      {/* Background Subtle Mesh Blurs for Canvas export */}
      <div
        className="absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl pointer-events-none"
        style={{ background: 'rgba(236, 72, 153, 0.25)' }}
      />
      <div
        className="absolute -bottom-20 -left-20 w-56 h-56 rounded-full blur-3xl pointer-events-none"
        style={{ background: 'rgba(251, 191, 36, 0.2)' }}
      />

      <div className="relative z-10 space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/15 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 p-0.5 shadow-lg flex items-center justify-center">
              <div className="w-full h-full rounded-[0.9rem] bg-purple-950 flex items-center justify-center font-black text-sm text-white">
                B
              </div>
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight text-white flex items-center gap-1.5">
                BUXMAN <span className="text-[10px] font-bold text-amber-300 uppercase tracking-widest px-1.5 py-0.5 rounded bg-white/10">Wrapped</span>
              </h3>
              <p className="text-[10px] font-bold text-purple-200 uppercase tracking-wider">{data.monthName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <UserAvatarIcon name={data.avatarIcon} className="w-5 h-5 text-amber-300" />
            </div>
          </div>
        </div>

        {/* Hero Score Section */}
        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-center space-y-1">
          <div className="flex items-center justify-center gap-1 text-[10px] font-black uppercase tracking-widest text-amber-300">
            <Trophy className="w-3.5 h-3.5 text-amber-300" /> Financial Health Score
          </div>
          <div className="text-4xl font-black tracking-tighter text-amber-300">
            {data.financialScore} <span className="text-xs font-bold text-white/60">/ 900</span>
          </div>
          <div className="inline-block px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/30 text-[10px] font-black uppercase tracking-wider text-amber-200">
            {data.healthScoreBadge}
          </div>
        </div>

        {/* 4 Key Stat Badges */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-rose-300">
              <Wallet className="w-3 h-3 text-rose-400" /> Total Moved
            </div>
            <p className="text-base font-black text-white tracking-tight">
              {formatEditorialCurrency(data.totalSpent, data.currency)}
            </p>
            <p className="text-[10px] text-white/50">{data.transactionCount} transactions</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-emerald-300">
              <Dumbbell className="w-3 h-3 text-emerald-400" /> Gym Volume
            </div>
            <p className="text-base font-black text-white tracking-tight">
              {data.totalVolumeKg > 0 ? `${formatEditorialNumber(data.totalVolumeKg)} kg` : `${data.workoutCount} sessions`}
            </p>
            <p className="text-[10px] text-white/50">{data.workoutCount} workouts logged</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
              <Utensils className="w-3 h-3 text-amber-400" /> #1 Category
            </div>
            <p className="text-xs font-black text-white truncate">
              {data.topCategory ? data.topCategory.name : 'Balanced'}
            </p>
            <p className="text-[10px] text-white/50">
              {data.topCategory ? `${data.topCategory.percentage}% of spending` : 'No single dominant'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-sky-300">
              <ShieldCheck className="w-3 h-3 text-sky-400" /> Mobility / Dining
            </div>
            <p className="text-xs font-black text-white truncate">
              {data.totalDistanceKm > 0 ? `${data.totalDistanceKm} km driven` : `${data.diningVisitsCount} dining visits`}
            </p>
            <p className="text-[10px] text-white/50">Recorded activity</p>
          </div>
        </div>

        {/* Footer Note */}
        <div className="flex items-center justify-between text-[10px] text-white/40 pt-1 border-t border-white/10">
          <span className="flex items-center gap-1 font-bold">
            <Sparkles className="w-3 h-3 text-pink-400" /> Tracked with Buxman
          </span>
          <span>{data.userName}</span>
        </div>
      </div>
    </div>
  );
};
