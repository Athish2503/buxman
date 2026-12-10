import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { format } from 'date-fns';
import {
  Bike,
  Car,
  Flag,
  Fuel,
  GaugeCircle,
  Plus,
  Route,
  Sparkles,
  Zap,
} from 'lucide-react';
import { FuelLog, VehicleRate } from '@/types/modules';
import { cn, formatCurrency } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import {
  MilestoneItem,
  calculateNormalizedProgress,
  generateDynamicMilestones,
} from './roadway-utils';

interface RouteTimelineProps {
  vehicle: VehicleRate;
  logs: FuelLog[];
  selectedLogId: string | null;
  onSelectLog: (log: FuelLog) => void;
  onAddLog?: () => void;
  isPlaying: boolean;
  onPlaybackComplete: () => void;
}

type TimelineEntry =
  | { kind: 'stop'; id: string; log: FuelLog; t: number; isLatest: boolean; isOrigin: boolean }
  | { kind: 'milestone'; id: string; milestone: MilestoneItem; t: number };

export const RouteTimeline: React.FC<RouteTimelineProps> = ({
  vehicle,
  logs,
  selectedLogId,
  onSelectLog,
  onAddLog,
  isPlaying,
  onPlaybackComplete,
}) => {
  const shouldReduceMotion = useReducedMotion();

  // Sort ascending by odometer to compute normalized progress & milestones
  const sortedLogsAsc = useMemo(
    () => [...logs].sort((a, b) => a.odometer - b.odometer),
    [logs]
  );

  const minOdo = sortedLogsAsc.length ? sortedLogsAsc[0].odometer : 0;
  const maxOdo = sortedLogsAsc.length ? sortedLogsAsc[sortedLogsAsc.length - 1].odometer : 0;
  const totalSpanKm = Math.max(0, maxOdo - minOdo);

  const milestones = useMemo(
    () => generateDynamicMilestones(sortedLogsAsc),
    [sortedLogsAsc]
  );

  // Build descending timeline entries (Latest stop at top, Origin at bottom)
  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    if (!sortedLogsAsc.length) return [];

    const stopEntries: TimelineEntry[] = sortedLogsAsc.map((log, idx) => ({
      kind: 'stop',
      id: `stop-${log.id}`,
      log,
      t: calculateNormalizedProgress(log.odometer, minOdo, maxOdo),
      isLatest: idx === sortedLogsAsc.length - 1,
      isOrigin: idx === 0,
    }));

    const milestoneEntries: TimelineEntry[] = milestones.map((m) => ({
      kind: 'milestone',
      id: m.id,
      milestone: m,
      t: m.t,
    }));

    return [...stopEntries, ...milestoneEntries].sort((a, b) => {
      if (b.t !== a.t) return b.t - a.t;
      // Place stops above milestones if normalized t ties
      return a.kind === 'stop' ? -1 : 1;
    });
  }, [sortedLogsAsc, milestones, minOdo, maxOdo]);

  // Playback progress (0 = oldest/bottom -> 1 = latest/top)
  const [playbackProgress, setPlaybackProgress] = useState<number>(1);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    if (isPlaying) {
      setPlaybackProgress(0);
      let start: number | null = null;
      const duration = shouldReduceMotion ? 450 : 3200;

      const step = (timestamp: number) => {
        if (!start) start = timestamp;
        const elapsed = timestamp - start;
        const progress = Math.min(1, elapsed / duration);
        setPlaybackProgress(progress);

        if (progress < 1) {
          animRef.current = requestAnimationFrame(step);
        } else {
          onPlaybackComplete();
        }
      };

      animRef.current = requestAnimationFrame(step);
    } else {
      setPlaybackProgress(1);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    }

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, shouldReduceMotion, onPlaybackComplete]);

  // Determine which stop is currently highlighted during playback
  const activePlaybackLogId = useMemo(() => {
    if (!isPlaying || !sortedLogsAsc.length) return null;
    let current = sortedLogsAsc[0];
    for (const log of sortedLogsAsc) {
      const t = calculateNormalizedProgress(log.odometer, minOdo, maxOdo);
      if (t <= playbackProgress + 0.02) {
        current = log;
      }
    }
    return current.id;
  }, [isPlaying, sortedLogsAsc, minOdo, maxOdo, playbackProgress]);

  const VehicleIcon = vehicle.icon === 'car' ? Car : Bike;

  // Empty State
  if (logs.length === 0) {
    return (
      <div className="garage-glass rounded-2xl p-6 md:p-8 flex flex-col items-center text-center">
        <div className="relative mb-5 flex flex-col items-center">
          <div className="h-3 w-3 rounded-full bg-primary/30 border-2 border-primary" />
          <div className="w-0.5 h-8 border-l-2 border-dashed border-border my-1" />
          <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-sm">
            <Route className="h-6 w-6" />
          </div>
          <div className="w-0.5 h-8 border-l-2 border-dashed border-border my-1" />
          <div className="h-2.5 w-2.5 rounded-full bg-muted border border-border" />
        </div>

        <h3 className="text-base font-semibold text-foreground tracking-tight">
          Start your route timeline
        </h3>
        <p className="text-xs text-muted-foreground max-w-xs mt-1.5 leading-relaxed">
          Log your first fill-up to plot fuel stops, odometer milestones, and efficiency trends along your vehicle&apos;s journey.
        </p>

        {onAddLog && (
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onAddLog();
            }}
            className="mt-5 h-10 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Log first fill-up</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="garage-glass rounded-2xl p-4 md:p-5 space-y-4">
      {/* Route Summary Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/60">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <VehicleIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground truncate">
                Route Timeline
              </h3>
              {isPlaying && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary animate-pulse">
                  Playing
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {sortedLogsAsc.length} {sortedLogsAsc.length === 1 ? 'stop' : 'stops'}
              {totalSpanKm > 0 ? ` · ${totalSpanKm.toLocaleString()} km span` : ''}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground block">
            Odometer
          </span>
          <span className="text-sm font-semibold font-mono tabular-nums text-foreground">
            {maxOdo.toLocaleString()} km
          </span>
        </div>
      </div>

      {/* Live Playback Scrubber Bar (shown while playing) */}
      {isPlaying && (
        <div className="space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              style={{ width: `${Math.round(playbackProgress * 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-muted-foreground">
            <span>{minOdo.toLocaleString()} km</span>
            <span className="text-primary font-semibold">
              {Math.round(minOdo + totalSpanKm * playbackProgress).toLocaleString()} km
            </span>
            <span>{maxOdo.toLocaleString()} km</span>
          </div>
        </div>
      )}

      {/* Vertical Route Spine & Nodes */}
      <div className="relative pl-7 space-y-3">
        {/* Background vertical track */}
        <div
          className="absolute left-[11px] top-3 bottom-3 w-0.5 bg-border/80 rounded-full"
          aria-hidden="true"
        />

        {/* Animated progress fill from bottom (oldest) to top (latest) */}
        <div
          className="absolute left-[11px] bottom-3 w-0.5 bg-primary rounded-full transition-[height] duration-150"
          style={{
            height: `calc((100% - 1.5rem) * ${isPlaying ? playbackProgress : 1})`,
          }}
          aria-hidden="true"
        />

        {timelineEntries.map((entry) => {
          if (entry.kind === 'milestone') {
            const isPassed = !isPlaying || entry.t <= playbackProgress;
            return (
              <div key={entry.id} className="relative flex items-center py-1">
                {/* Milestone diamond/tick on spine */}
                <div
                  className={cn(
                    'absolute -left-7 w-6 flex items-center justify-center',
                  )}
                >
                  <div
                    className={cn(
                      'h-2.5 w-2.5 rotate-45 rounded-[2px] border transition-colors',
                      isPassed
                        ? 'bg-primary/20 border-primary'
                        : 'bg-card border-border'
                    )}
                  />
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-2/80 border border-border/70 text-[11px] font-medium text-muted-foreground">
                  <Flag className="h-3 w-3 text-primary" />
                  <span className="font-mono tabular-nums font-semibold text-foreground">
                    {entry.milestone.label}
                  </span>
                  <span>milestone</span>
                </div>
              </div>
            );
          }

          const { log, isLatest, isOrigin, t } = entry;
          const isSelected = log.id === selectedLogId;
          const isPlaybackActive = isPlaying && activePlaybackLogId === log.id;
          const isReached = !isPlaying || t <= playbackProgress + 0.02;

          return (
            <div key={entry.id} className="relative">
              {/* Spine Node Indicator */}
              <div className="absolute -left-7 top-4 w-6 flex items-center justify-center">
                {isPlaybackActive ? (
                  <motion.div
                    initial={{ scale: 0.85 }}
                    animate={{ scale: 1.08 }}
                    className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md ring-4 ring-primary/20"
                  >
                    <VehicleIcon className="h-3 w-3" />
                  </motion.div>
                ) : (
                  <div
                    className={cn(
                      'h-3.5 w-3.5 rounded-full border-2 transition-all',
                      isSelected
                        ? 'bg-primary border-primary ring-4 ring-primary/20 scale-110'
                        : isLatest && isReached
                        ? 'bg-primary border-card shadow-sm'
                        : isReached
                        ? 'bg-card border-primary'
                        : 'bg-card border-border'
                    )}
                  />
                )}
              </div>

              {/* Fuel Stop Card */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => {
                  haptics.light();
                  onSelectLog(log);
                }}
                className={cn(
                  'w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer',
                  isSelected || isPlaybackActive
                    ? 'bg-primary/5 dark:bg-primary/10 border-primary/50 shadow-sm ring-1 ring-primary/20'
                    : 'bg-card/80 dark:bg-surface-2/60 border-border/70 hover:border-border hover:bg-card',
                  !isReached && 'opacity-50'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {log.station || 'Fuel Stop'}
                      </span>
                      {isLatest && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                          Latest
                        </span>
                      )}
                      {isOrigin && !isLatest && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-surface-2 text-muted-foreground border border-border/60">
                          Start
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {format(new Date(log.date), 'dd MMM yyyy')}
                      {log.liters ? ` · ${log.liters} L` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-foreground block">
                      {formatCurrency(log.totalCost)}
                    </span>
                    {log.distanceSinceLast !== undefined && log.distanceSinceLast > 0 && (
                      <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                        +{log.distanceSinceLast.toLocaleString()} km
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Meta Row */}
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-border/50 text-[11px]">
                  <div className="flex items-center gap-1.5 font-mono tabular-nums text-muted-foreground">
                    <GaugeCircle className="h-3.5 w-3.5 text-primary" />
                    <span className="font-medium text-foreground">
                      {log.odometer.toLocaleString()} km
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {log.isFullTank && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-2 text-muted-foreground border border-border/60">
                        <Fuel className="h-2.5 w-2.5" />
                        Full
                      </span>
                    )}
                    {log.economy ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold font-mono tabular-nums bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        <Zap className="h-2.5 w-2.5" />
                        {log.economy.toFixed(1)} km/l
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-2 text-muted-foreground">
                        <Sparkles className="h-2.5 w-2.5" />
                        Baseline
                      </span>
                    )}
                  </div>
                </div>
              </motion.button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
