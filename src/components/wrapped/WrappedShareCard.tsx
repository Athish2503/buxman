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
      className="relative overflow-hidden rounded-xl p-4 text-[#ededed] border border-white/10 bg-[#19191b] w-full max-w-sm mx-auto select-none text-left"
    >
      <div className="space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#232325] border border-white/10 flex items-center justify-center font-medium text-xs text-[#ededed]">
              B
            </div>
            <div>
              <h3 className="text-xs font-medium text-[#ededed]">
                Buxman · {data.monthName}
              </h3>
              <p className="text-[11px] text-[#85858b]">{data.userName}</p>
            </div>
          </div>

          <div className="w-8 h-8 rounded-lg bg-[#232325] border border-white/10 flex items-center justify-center">
            <UserAvatarIcon name={data.avatarIcon} className="w-4 h-4 text-[#3b82f6]" />
          </div>
        </div>

        {/* Score */}
        <div className="p-3 rounded-lg bg-[#232325] border border-white/10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#a1a1a6]">
              <Trophy className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.6} />
              <span>Financial score</span>
            </div>
            <p className="text-xs font-medium text-[#4cc38a] mt-0.5">{data.healthScoreBadge}</p>
          </div>
          <div className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums">
            {data.financialScore} <span className="text-xs text-[#85858b] font-normal">/ 900</span>
          </div>
        </div>

        {/* 4 Key Stats */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-lg bg-[#232325]/60 border border-white/10 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#a1a1a6]">
              <Wallet className="w-3 h-3 text-[#85858b]" strokeWidth={1.6} /> Total flow
            </div>
            <p className="text-sm font-medium text-[#ededed] tabular-nums">
              {formatEditorialCurrency(data.totalSpent, data.currency)}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-[#232325]/60 border border-white/10 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#a1a1a6]">
              <Dumbbell className="w-3 h-3 text-[#85858b]" strokeWidth={1.6} /> Gym volume
            </div>
            <p className="text-sm font-medium text-[#ededed] tabular-nums">
              {data.totalVolumeKg > 0 ? `${formatEditorialNumber(data.totalVolumeKg)} kg` : `${data.workoutCount} sessions`}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-[#232325]/60 border border-white/10 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#a1a1a6]">
              <Utensils className="w-3 h-3 text-[#85858b]" strokeWidth={1.6} /> Top category
            </div>
            <p className="text-xs font-medium text-[#ededed] truncate">
              {data.topCategory ? data.topCategory.name : 'Balanced'}
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-[#232325]/60 border border-white/10 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#a1a1a6]">
              <ShieldCheck className="w-3 h-3 text-[#85858b]" strokeWidth={1.6} /> Activity
            </div>
            <p className="text-xs font-medium text-[#ededed] truncate tabular-nums">
              {data.totalDistanceKm > 0 ? `${data.totalDistanceKm} km` : `${data.diningVisitsCount} dining visits`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
