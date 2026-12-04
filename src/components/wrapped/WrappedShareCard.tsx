import React from 'react';
import { Trophy, ShieldCheck, Dumbbell, Wallet, Utensils } from 'lucide-react';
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
      className="relative overflow-hidden rounded-[24px] p-5 text-white bg-indigo-gradient shadow-glow w-full max-w-sm mx-auto select-none text-left"
    >
      {/* Subtle geometric ring accent */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full border border-white/15 bg-white/[0.04]" />
      <div className="pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full border border-white/10" />

      <div className="relative z-10 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-white/15 border border-white/20 flex items-center justify-center font-display font-semibold text-xs text-white">
              B
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">
                Buxman · {data.monthName}
              </h3>
              <p className="text-[11px] text-white/75">{data.userName}</p>
            </div>
          </div>

          <div className="w-8 h-8 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
            <UserAvatarIcon iconId={data.avatarIcon} className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Score */}
        <div className="p-3.5 rounded-[16px] bg-white/12 border border-white/15 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-white/80">
              <Trophy className="w-3.5 h-3.5 text-[#36A66B]" strokeWidth={1.75} />
              <span>Financial score</span>
            </div>
            <p className="text-xs font-semibold text-white mt-0.5">{data.healthScoreBadge}</p>
          </div>
          <div className="font-display text-2xl font-semibold tracking-tight text-white tabular-nums">
            {data.financialScore} <span className="text-xs text-white/70 font-normal">/ 900</span>
          </div>
        </div>

        {/* 4 Key Stats */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-3 rounded-[16px] bg-white/10 border border-white/15 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-white/75">
              <Wallet className="w-3 h-3 text-white/80" strokeWidth={1.75} /> Total flow
            </div>
            <p className="font-display text-sm font-semibold text-white tabular-nums">
              {formatEditorialCurrency(data.totalSpent, data.currency)}
            </p>
          </div>

          <div className="p-3 rounded-[16px] bg-white/10 border border-white/15 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-white/75">
              <Dumbbell className="w-3 h-3 text-white/80" strokeWidth={1.75} /> Gym volume
            </div>
            <p className="font-display text-sm font-semibold text-white tabular-nums">
              {data.totalVolumeKg > 0 ? `${formatEditorialNumber(data.totalVolumeKg)} kg` : `${data.workoutCount} sessions`}
            </p>
          </div>

          <div className="p-3 rounded-[16px] bg-white/10 border border-white/15 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-white/75">
              <Utensils className="w-3 h-3 text-white/80" strokeWidth={1.75} /> Top category
            </div>
            <p className="text-xs font-semibold text-white truncate">
              {data.topCategory ? data.topCategory.name : 'Balanced'}
            </p>
          </div>

          <div className="p-3 rounded-[16px] bg-white/10 border border-white/15 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-white/75">
              <ShieldCheck className="w-3 h-3 text-white/80" strokeWidth={1.75} /> Activity
            </div>
            <p className="text-xs font-semibold text-white truncate tabular-nums">
              {data.totalDistanceKm > 0 ? `${data.totalDistanceKm} km` : `${data.diningVisitsCount} dining visits`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
