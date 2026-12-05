import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import {
  Wrench,
  ShieldAlert,
  Fuel,
  TrendingUp,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { VehicleRate, FuelLog } from '@/types/modules';
import { formatCurrency, cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { mileageService } from '@/lib/modules-storage';
import { toast } from '@/lib/toast';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface GarageProDashboardProps {
  vehicle: VehicleRate;
  logs: FuelLog[];
  stats: {
    avgEconomy: number;
    totalSpent: number;
    totalDist: number;
    costPerKm: number;
    chartData?: { date: string; economy: number }[];
  } | null;
  stationAnalytics?: {
    breakdown: [string, { count: number; spent: number; liters: number }][];
    topStation: { name: string; count: number; spent: number; liters: number } | null;
  } | null;
  onAddLog: () => void;
  onManage: () => void;
  onRefresh: () => void;
}

interface HealthGaugeCardProps {
  title: string;
  isConfigured: boolean;
  percentage: number;
  valueLabel: string;
  sublabel: string;
  colorClass: string;
  icon: React.ReactNode;
  setupLabel: string;
  onSetup: () => void;
  actionButton?: React.ReactNode;
}

const HealthGaugeCard: React.FC<HealthGaugeCardProps> = ({
  title,
  isConfigured,
  percentage,
  valueLabel,
  sublabel,
  colorClass,
  icon,
  setupLabel,
  onSetup,
  actionButton,
}) => {
  const circumference = 2 * Math.PI * 44; // r=44 => 276.46
  const clampedPct = Math.max(0, Math.min(100, percentage));

  return (
    <div className="p-5 rounded-2xl garage-glass flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        {icon}
      </div>

      {!isConfigured ? (
        <div className="flex flex-col items-start justify-between gap-3 py-2">
          <div>
            <p className="text-sm font-medium text-foreground">Not configured</p>
            <p className="text-xs text-muted-foreground mt-0.5">{sublabel}</p>
          </div>
          <button
            type="button"
            onClick={onSetup}
            className="min-h-[44px] px-4 rounded-xl bg-primary/10 text-primary hover:bg-primary/15 type-label font-semibold transition-colors cursor-pointer"
          >
            {setupLabel}
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                className="stroke-border fill-transparent"
                strokeWidth="8"
              />
              <motion.circle
                cx="50"
                cy="50"
                r="44"
                className={cn('fill-transparent', colorClass)}
                strokeWidth="8"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{
                  strokeDashoffset: circumference - (circumference * clampedPct) / 100,
                }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-sm font-semibold font-mono tabular-nums text-foreground">
              {valueLabel}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs text-muted-foreground leading-relaxed">{sublabel}</p>
            {actionButton}
          </div>
        </div>
      )}
    </div>
  );
};

export const GarageProDashboard: React.FC<GarageProDashboardProps> = ({
  vehicle,
  logs,
  stats,
  stationAnalytics,
  onAddLog,
  onManage,
  onRefresh,
}) => {
  const [chartTab, setChartTab] = useState<'economy' | 'price'>('economy');
  const latestOdo = logs.length > 0 ? logs[0].odometer : 0;

  // 1. Service Health Calculations
  const serviceInterval = vehicle.serviceInterval;
  const lastServiceOdo = vehicle.lastServiceOdo || 0;
  const kmsSinceService = Math.max(0, latestOdo - lastServiceOdo);
  const hasServiceConfig = !!serviceInterval && serviceInterval > 0;

  const { servicePct, serviceColor, serviceLabel, serviceSub, needsService } = useMemo(() => {
    if (!hasServiceConfig) {
      return {
        servicePct: 0,
        serviceColor: 'stroke-muted',
        serviceLabel: '--',
        serviceSub: 'Set a service interval to track maintenance',
        needsService: false,
      };
    }

    const remaining = Math.max(0, serviceInterval - kmsSinceService);
    const pct = Math.max(0, Math.min(100, (remaining / serviceInterval) * 100));
    const overdue = kmsSinceService >= serviceInterval;

    let color = 'stroke-success';
    let labelText = `${Math.round(pct)}%`;
    let sub = `${remaining.toLocaleString()} km until next service`;

    if (overdue) {
      color = 'stroke-destructive';
      labelText = 'Due';
      sub = `Overdue by ${(kmsSinceService - serviceInterval).toLocaleString()} km`;
    } else if (pct < 25) {
      color = 'stroke-destructive';
      sub = `Service due in ${remaining.toLocaleString()} km`;
    } else if (pct < 60) {
      color = 'stroke-warning';
      sub = `${remaining.toLocaleString()} km remaining`;
    }

    return {
      servicePct: overdue ? 100 : pct,
      serviceColor: color,
      serviceLabel: labelText,
      serviceSub: sub,
      needsService: overdue || pct < 25,
    };
  }, [hasServiceConfig, serviceInterval, kmsSinceService]);

  // 2. Insurance Calculations
  const insuranceExpiry = vehicle.insuranceExpiry;
  const hasInsuranceConfig = !!insuranceExpiry;

  const { insurancePct, insuranceColor, insuranceLabel, insuranceSub, isInsuranceUrgent } = useMemo(() => {
    if (!hasInsuranceConfig) {
      return {
        insurancePct: 0,
        insuranceColor: 'stroke-muted',
        insuranceLabel: '--',
        insuranceSub: 'Add policy expiry date for renewal alerts',
        isInsuranceUrgent: false,
      };
    }

    const days = Math.ceil(
      (new Date(insuranceExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    const expired = days <= 0;
    const pct = expired ? 100 : Math.max(4, Math.min(100, (days / 365) * 100));

    let color = 'stroke-success';
    let labelText = `${days}d`;
    let sub = `Expires ${format(new Date(insuranceExpiry), 'dd MMM yyyy')}`;

    if (expired) {
      color = 'stroke-destructive';
      labelText = 'Expired';
      sub = 'Policy expired — renew immediately';
    } else if (days <= 30) {
      color = 'stroke-warning';
      sub = `Renew within ${days} days (${format(new Date(insuranceExpiry), 'dd MMM')})`;
    }

    return {
      insurancePct: pct,
      insuranceColor: color,
      insuranceLabel: labelText,
      insuranceSub: sub,
      isInsuranceUrgent: expired || days <= 30,
    };
  }, [hasInsuranceConfig, insuranceExpiry]);

  // 3. Chart Data (Economy & Fuel Price)
  const economyTrendData = useMemo(() => {
    if (stats?.chartData && stats.chartData.length > 0) return stats.chartData;
    return [...logs]
      .filter((l) => l.economy)
      .slice(0, 10)
      .reverse()
      .map((l) => ({
        date: format(new Date(l.date), 'dd MMM'),
        economy: Number(l.economy?.toFixed(1)),
      }));
  }, [logs, stats]);

  const priceTrendData = useMemo(() => {
    return [...logs]
      .filter((l) => l.pricePerLiter)
      .slice(0, 10)
      .reverse()
      .map((l) => ({
        date: format(new Date(l.date), 'dd MMM'),
        price: l.pricePerLiter,
      }));
  }, [logs]);

  const activeChartData = chartTab === 'economy' ? economyTrendData : priceTrendData;

  // 4. Secondary statistics
  const avgLiters = useMemo(() => {
    if (!logs.length) return 0;
    return logs.reduce((s, l) => s + l.liters, 0) / logs.length;
  }, [logs]);

  const priceVariance = useMemo(() => {
    const priced = logs.filter((l) => l.pricePerLiter);
    if (priced.length < 2) return null;
    const avg = priced.reduce((s, l) => s + l.pricePerLiter, 0) / priced.length;
    const latest = priced[0].pricePerLiter;
    const diffPct = ((latest - avg) / avg) * 100;
    return { diffPct, latest, avg };
  }, [logs]);

  const handleMarkServiced = () => {
    if (!serviceInterval) {
      toast.error('Configure a service interval in vehicle settings first');
      return;
    }

    const updatedVehicle: VehicleRate = {
      ...vehicle,
      lastServiceOdo: latestOdo,
    };

    const vehicles = mileageService.getVehicles();
    const updatedList = vehicles.map((v) => (v.id === vehicle.id ? updatedVehicle : v));

    mileageService.saveVehicles(updatedList);
    haptics.success();
    toast.success(`Service logged at ${latestOdo.toLocaleString()} km`);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {/* Maintenance & Compliance Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <HealthGaugeCard
          title="Service health"
          isConfigured={hasServiceConfig}
          percentage={servicePct}
          valueLabel={serviceLabel}
          sublabel={serviceSub}
          colorClass={serviceColor}
          icon={
            <Wrench
              className={cn('h-4 w-4', needsService ? 'text-destructive' : 'text-muted-foreground')}
            />
          }
          setupLabel="Set interval"
          onSetup={onManage}
          actionButton={
            hasServiceConfig ? (
              <button
                type="button"
                onClick={handleMarkServiced}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border type-label font-medium text-foreground transition-colors active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                Mark serviced
              </button>
            ) : undefined
          }
        />

        <HealthGaugeCard
          title="Insurance"
          isConfigured={hasInsuranceConfig}
          percentage={insurancePct}
          valueLabel={insuranceLabel}
          sublabel={insuranceSub}
          colorClass={insuranceColor}
          icon={
            <ShieldAlert
              className={cn(
                'h-4 w-4',
                isInsuranceUrgent ? 'text-destructive' : 'text-muted-foreground'
              )}
            />
          }
          setupLabel="Add expiry date"
          onSetup={onManage}
        />
      </div>

      {/* Unified Trend Chart Card */}
      <div className="rounded-2xl garage-glass p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              {chartTab === 'economy' ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <Fuel className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {chartTab === 'economy' ? 'Fuel economy trend' : 'Fuel price trend'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {chartTab === 'economy' ? 'Kilometers per liter' : 'Price per liter (₹)'}
              </p>
            </div>
          </div>

          <div className="flex items-center p-1 garage-glass-pill rounded-xl">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setChartTab('economy');
              }}
              className={cn(
                'min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                chartTab === 'economy'
                  ? 'bg-card/95 dark:bg-surface-3/95 text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Economy
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setChartTab('price');
              }}
              className={cn(
                'min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                chartTab === 'price'
                  ? 'bg-card/95 dark:bg-surface-3/95 text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Price
            </button>
          </div>
        </div>

        {activeChartData.length >= 2 ? (
          <div className="h-44 w-full pt-1 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activeChartData}>
                <defs>
                  <linearGradient id="garageChartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="hsl(var(--border))"
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                  domain={['dataMin - 2', 'dataMax + 2']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--popover))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: 'var(--radius)',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: 'hsl(var(--primary))', fontWeight: 600 }}
                  labelStyle={{
                    color: 'hsl(var(--foreground))',
                    fontWeight: 600,
                    marginBottom: '2px',
                  }}
                  formatter={(value: number) => [
                    chartTab === 'economy' ? `${value} km/l` : `₹${value}/L`,
                    chartTab === 'economy' ? 'Economy' : 'Price',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey={chartTab === 'economy' ? 'economy' : 'price'}
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#garageChartGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-10 text-center rounded-lg bg-surface-2/50 border border-dashed border-border">
            <Fuel className="h-7 w-7 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-xs font-medium text-muted-foreground">
              {chartTab === 'economy'
                ? 'Log at least 2 full-tank fill-ups to view economy trends'
                : 'Log at least 2 priced fill-ups to view fuel price trends'}
            </p>
            <button
              type="button"
              onClick={onAddLog}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/15 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Log fuel
            </button>
          </div>
        )}
      </div>

      {/* Fill Metrics & Station Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Fill Metrics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl garage-glass flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Avg. volume / fill</span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-semibold font-mono tabular-nums text-foreground">
                {avgLiters ? avgLiters.toFixed(1) : '--'}
              </span>
              <span className="text-xs text-muted-foreground">L</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl garage-glass flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Price vs avg</span>
            {priceVariance ? (
              <div>
                <span className="text-2xl font-semibold font-mono tabular-nums text-foreground">
                  {priceVariance.diffPct > 0 ? '+' : ''}
                  {priceVariance.diffPct.toFixed(1)}%
                </span>
                <p
                  className={cn(
                    'text-[11px] font-medium mt-0.5',
                    priceVariance.diffPct > 0 ? 'text-destructive' : 'text-success'
                  )}
                >
                  {priceVariance.diffPct > 0 ? 'Above average' : 'Below average'}
                </p>
              </div>
            ) : (
              <span className="text-sm font-medium text-muted-foreground">--</span>
            )}
          </div>

          <div className="col-span-2 p-4 rounded-2xl garage-glass flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-muted-foreground">All-time fuel spend</span>
              <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                Across {logs.length} {logs.length === 1 ? 'refill' : 'refills'}
              </p>
            </div>
            <span className="text-xl font-semibold font-mono tabular-nums text-foreground">
              {formatCurrency(logs.reduce((s, l) => s + l.totalCost, 0))}
            </span>
          </div>
        </div>

        {/* Station Breakdown */}
        <div className="p-5 rounded-2xl garage-glass space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Stations</h3>
            {stationAnalytics?.topStation && (
              <span className="text-xs text-muted-foreground">
                Top: <strong className="text-foreground font-medium">{stationAnalytics.topStation.name}</strong>
              </span>
            )}
          </div>

          {stationAnalytics && stationAnalytics.breakdown.length > 0 ? (
            <div className="space-y-3 pt-1">
              {stationAnalytics.breakdown.slice(0, 4).map(([name, data]) => {
                const total = logs.reduce((s, l) => s + l.totalCost, 0) || 1;
                const pct = Math.min(100, Math.max(4, (data.spent / total) * 100));
                return (
                  <div key={name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground truncate min-w-0">
                        {name}{' '}
                        <span className="text-muted-foreground font-normal tabular-nums">
                          ({data.count})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                        {formatCurrency(data.spent)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-muted-foreground">
              Station breakdown appears after your first fuel log
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
