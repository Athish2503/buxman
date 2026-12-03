import React, { useMemo } from 'react';
import { format, isSameMonth } from 'date-fns';
import {
  Car,
  Bike,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  MapPin,
  Settings2,
  Plus,
  Gauge,
  Calendar,
} from 'lucide-react';
import { VehicleRate, FuelLog } from '@/types/modules';
import { formatCurrency, cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

interface HeroSectionProps {
  vehicle: VehicleRate;
  vehicles?: VehicleRate[];
  onSelectVehicle?: (id: string) => void;
  logs: FuelLog[];
  onManage: () => void;
  onAddLog?: () => void;
  stats: {
    avgEconomy: number;
    totalSpent: number;
    totalDist: number;
    costPerKm: number;
  } | null;
  viewMode: 'roadway' | 'garage' | 'simple';
  onViewModeChange: (mode: 'roadway' | 'garage' | 'simple') => void;
}

const VIEW_TABS: { id: 'garage' | 'simple' | 'roadway'; label: string }[] = [
  { id: 'garage', label: 'Overview' },
  { id: 'simple', label: 'Logs' },
  { id: 'roadway', label: 'Roadway' },
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  vehicle,
  vehicles = [],
  onSelectVehicle,
  logs,
  stats,
  onManage,
  onAddLog,
  viewMode,
  onViewModeChange,
}) => {
  const latestLog = logs[0];
  const latestOdo = latestLog ? latestLog.odometer : 0;

  const thisMonthStats = useMemo(() => {
    const now = new Date();
    const monthLogs = logs.filter((l) => isSameMonth(new Date(l.date), now));
    const spent = monthLogs.reduce((sum, l) => sum + l.totalCost, 0);
    return { spent, count: monthLogs.length };
  }, [logs]);

  const latestEconomyTrend = useMemo(() => {
    const withTrend = logs.find((l) => l.economyTrend !== undefined);
    return withTrend?.economyTrend;
  }, [logs]);

  return (
    <div className="space-y-4">
      {/* Vehicle Identity & Primary Actions */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            {vehicle.icon === 'car' ? (
              <Car className="h-5 w-5" />
            ) : (
              <Bike className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-semibold tracking-tight text-foreground truncate">
                {vehicle.name}
              </h2>
              {vehicle.fuelType && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium capitalize bg-surface-2 text-muted-foreground border border-border">
                  {vehicle.fuelType}
                </span>
              )}
            </div>
            <p className="text-xs font-mono text-muted-foreground mt-0.5">
              {vehicle.licensePlate || 'Fleet vehicle'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onAddLog && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onAddLog();
              }}
              className="h-10 px-3.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Log fuel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              onManage();
            }}
            aria-label="Manage fleet"
            className="h-10 w-10 rounded-xl garage-glass flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors active:scale-95 cursor-pointer"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline Fleet Switcher (when multiple vehicles exist) */}
      {vehicles.length > 1 && onSelectVehicle && (
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Select vehicle"
        >
          {vehicles.map((v) => {
            const isActive = v.id === vehicle.id;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  haptics.selection();
                  onSelectVehicle(v.id);
                }}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all shrink-0 cursor-pointer min-h-[36px]',
                  isActive
                    ? 'bg-primary/12 border-primary/30 text-primary backdrop-blur-md shadow-sm'
                    : 'garage-glass text-muted-foreground hover:text-foreground'
                )}
              >
                {v.icon === 'car' ? (
                  <Car className="h-3.5 w-3.5" />
                ) : (
                  <Bike className="h-3.5 w-3.5" />
                )}
                <span>{v.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 4-Card KPI Bento Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Avg. Mileage */}
        <div className="p-4 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Avg. mileage</span>
            <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-foreground">
                {stats && stats.avgEconomy > 0 ? stats.avgEconomy.toFixed(1) : '--'}
              </span>
              <span className="text-xs text-muted-foreground">km/l</span>
            </div>
            {latestEconomyTrend !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums',
                  latestEconomyTrend >= 0 ? 'text-success' : 'text-destructive'
                )}
              >
                {latestEconomyTrend >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {latestEconomyTrend >= 0 ? '+' : ''}
                {latestEconomyTrend.toFixed(1)}%
              </span>
            )}
          </div>
        </div>

        {/* Cost per km */}
        <div className="p-4 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Cost per km</span>
            <IndianRupee className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-foreground">
                {stats && stats.costPerKm > 0 ? `₹${stats.costPerKm.toFixed(2)}` : '--'}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
              {stats ? `${stats.totalDist.toLocaleString()} km tracked` : 'Needs 2+ fill-ups'}
            </p>
          </div>
        </div>

        {/* This Month Spend */}
        <div className="p-4 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">This month</span>
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div>
            <span className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-foreground">
              {formatCurrency(thisMonthStats.spent)}
            </span>
            <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
              {thisMonthStats.count} {thisMonthStats.count === 1 ? 'fill-up' : 'fill-ups'}
            </p>
          </div>
        </div>

        {/* Odometer */}
        <div className="p-4 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Odometer</span>
            <Gauge className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-foreground">
                {latestOdo > 0 ? latestOdo.toLocaleString() : '--'}
              </span>
              {latestOdo > 0 && <span className="text-xs text-muted-foreground">km</span>}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {latestLog ? `Last fill ${format(new Date(latestLog.date), 'dd MMM')}` : 'No logs yet'}
            </p>
          </div>
        </div>
      </div>

      {/* Unified Segmented View Switcher */}
      <div
        className="grid grid-cols-3 p-1 garage-glass-pill rounded-2xl"
        role="tablist"
        aria-label="Garage view"
      >
        {VIEW_TABS.map((tab) => {
          const isActive = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                haptics.selection();
                onViewModeChange(tab.id);
              }}
              className={cn(
                'h-9 rounded-xl text-xs font-medium transition-all cursor-pointer',
                isActive
                  ? 'bg-card/95 dark:bg-surface-3/95 text-foreground shadow-sm border border-border/60'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
