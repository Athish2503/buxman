import React from 'react';
import { FuelLog } from '@/types/modules';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, IndianRupee, Zap, Gauge } from 'lucide-react';

interface JourneyInsightsProps {
  logs: FuelLog[];
  stats: {
    avgEconomy: number;
    totalSpent: number;
    totalDist: number;
    costPerKm: number;
  } | null;
}

export const JourneyInsights: React.FC<JourneyInsightsProps> = ({ logs, stats }) => {
  if (!logs.length) return null;

  const economyLogs = logs.filter((l) => l.economy);
  const bestEconomyLog = economyLogs.length
    ? [...economyLogs].sort((a, b) => (b.economy || 0) - (a.economy || 0))[0]
    : null;

  const chartData = [...logs]
    .filter((l) => l.economy)
    .reverse()
    .slice(-10)
    .map((l) => ({
      date: format(new Date(l.date), 'dd MMM'),
      economy: Number(l.economy?.toFixed(1)),
    }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Route Insights
        </h3>
      </div>

      {/* Insight Cards Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Best Economy */}
        <div className="p-3.5 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Best Mileage</span>
            <Zap className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {bestEconomyLog?.economy ? bestEconomyLog.economy.toFixed(1) : '--'}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {bestEconomyLog ? format(new Date(bestEconomyLog.date), 'dd MMM yyyy') : 'N/A'}
            </p>
          </div>
        </div>

        {/* Total Spend */}
        <div className="p-3.5 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Range Spend</span>
            <IndianRupee className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-foreground">
              {formatCurrency(stats?.totalSpent || 0)}
            </p>
            <p className="text-[10px] text-muted-foreground tabular-nums mt-0.5">
              {logs.length} {logs.length === 1 ? 'refill' : 'refills'}
            </p>
          </div>
        </div>

        {/* Avg Economy */}
        <div className="p-3.5 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Avg Mileage</span>
            <TrendingUp className="h-3.5 w-3.5 text-primary" />
          </div>
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-primary">
              {stats?.avgEconomy ? stats.avgEconomy.toFixed(1) : '--'}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">km per liter</p>
          </div>
        </div>

        {/* Cost / KM */}
        <div className="p-3.5 rounded-2xl garage-glass flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Cost / km</span>
            <Gauge className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-foreground">
              ₹{stats?.costPerKm ? stats.costPerKm.toFixed(2) : '0.00'}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Per kilometer</p>
          </div>
        </div>
      </div>

      {/* Economy Trend Compact Chart */}
      {chartData.length >= 2 && (
        <div className="rounded-2xl garage-glass p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-foreground">
              Efficiency Trend
            </h4>
            <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
              km/l
            </span>
          </div>

          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="economyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="hsl(var(--border))"
                  strokeOpacity={0.6}
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '12px',
                    fontSize: '11px',
                    color: 'hsl(var(--foreground))',
                  }}
                  itemStyle={{ color: 'hsl(var(--primary))', fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="economy"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.25}
                  fillOpacity={1}
                  fill="url(#economyGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
