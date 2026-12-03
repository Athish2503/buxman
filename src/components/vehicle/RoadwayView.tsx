import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { VehicleRate, FuelLog } from '@/types/modules';
import { RoadScene } from './RoadScene';
import { FuelStopSheet } from './FuelStopSheet';
import { JourneyFilters } from './JourneyFilters';
import { JourneyPlayback } from './JourneyPlayback';
import { JourneyStatsSheet } from './JourneyStatsSheet';
import { JourneyInsights } from './JourneyInsights';
import { JourneyCarousel } from './JourneyCarousel';
import { DateFilterOption, filterLogsByDate } from './roadway-utils';
import { Fuel, Plus, Maximize2, Minimize2, Settings, ArrowLeft, Car, Bike } from 'lucide-react';
import { haptics } from '@/lib/haptics';

interface RoadwayViewProps {
  vehicle: VehicleRate;
  vehicles?: VehicleRate[];
  onSelectVehicle?: (id: string) => void;
  logs: FuelLog[];
  onAddLog: () => void;
  onEditLog: (log: FuelLog) => void;
  onDeleteLog: (logId: string) => void;
  onManageVehicle: () => void;
  viewMode: 'roadway' | 'garage' | 'simple';
  onViewModeChange: (mode: 'roadway' | 'garage' | 'simple') => void;
}

export const RoadwayView: React.FC<RoadwayViewProps> = ({
  vehicle,
  vehicles = [],
  onSelectVehicle,
  logs,
  onAddLog,
  onEditLog,
  onDeleteLog,
  onManageVehicle,
  viewMode,
  onViewModeChange,
}) => {
  const [dateFilter, setDateFilter] = useState<DateFilterOption>('ALL');
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Filter logs according to active date range
  const filteredLogs = useMemo(() => {
    return filterLogsByDate(logs, dateFilter);
  }, [logs, dateFilter]);

  // Selected Fuel Log object for bottom sheet card
  const selectedLog = useMemo(() => {
    if (!selectedLogId) return null;
    return logs.find(l => l.id === selectedLogId) || null;
  }, [logs, selectedLogId]);

  // Stats calculation
  const stats = useMemo(() => {
    if (filteredLogs.length < 2) return null;

    const economyLogs = filteredLogs.filter(l => l.economy);
    const avgEconomy = economyLogs.length
      ? economyLogs.reduce((s, l) => s + l.economy!, 0) / economyLogs.length
      : 0;
    const totalSpent = filteredLogs.reduce((s, l) => s + l.totalCost, 0);
    const totalDist = filteredLogs.reduce((s, l) => s + (l.distanceSinceLast || 0), 0);

    const cleanLogs = filteredLogs.filter(l => l.distanceSinceLast !== undefined && !l.missedPreviousRefill);
    const cleanSpent = cleanLogs.reduce((s, l) => s + l.totalCost, 0);
    const cleanDist = cleanLogs.reduce((s, l) => s + (l.distanceSinceLast || 0), 0);
    const costPerKm = cleanDist > 0 ? cleanSpent / cleanDist : 0;

    return { avgEconomy, totalSpent, totalDist, costPerKm };
  }, [filteredLogs]);

  return (
    <div
      className={`rounded-2xl bg-slate-950 text-slate-100 border border-border/60 transition-all duration-300 relative p-4 md:p-5 ${
        isFullscreen ? 'fixed inset-0 z-[9999] rounded-none overflow-y-auto p-4 md:p-8 bg-slate-950' : ''
      }`}
    >
      {/* Compact Header when in Fullscreen */}
      {isFullscreen && (
        <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 shrink-0">
              {vehicle.icon === 'car' ? <Car className="h-4 w-4 text-sky-400" /> : <Bike className="h-4 w-4 text-emerald-400" />}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100 leading-tight">{vehicle.name}</h2>
              <p className="text-[11px] font-mono text-slate-400">{vehicle.licensePlate || 'Fleet vehicle'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              setIsFullscreen(false);
            }}
            className="h-9 px-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Minimize2 className="h-4 w-4" />
            <span>Exit fullscreen</span>
          </button>
        </div>
      )}

      {/* Primary Layout Container (Responsive Desktop 3-Column Progressive Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Main Center Roadway Hero Column */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* Controls Bar: Playback & Date Filter */}
          <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
            <JourneyPlayback
              isPlaying={isPlaying}
              isCompleted={isCompleted}
              onPlay={() => {
                setIsPlaying(true);
                setIsCompleted(false);
              }}
              onPause={() => setIsPlaying(false)}
              onReplay={() => {
                setIsPlaying(true);
                setIsCompleted(false);
              }}
            />

            <div className="flex items-center gap-2">
              <JourneyFilters filter={dateFilter} onChange={setDateFilter} />

              <button
                onClick={() => {
                  haptics.selection();
                  setIsFullscreen(!isFullscreen);
                }}
                className="h-9 w-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-100 transition-all active:scale-90"
                aria-label="Toggle Fullscreen Roadway Mode"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Interactive SVG Road Scene Canvas */}
          <RoadScene
            vehicle={vehicle}
            logs={filteredLogs}
            selectedLogId={selectedLogId}
            onSelectLog={log => {
              haptics.light();
              setSelectedLogId(log.id);
            }}
            isPlaying={isPlaying}
            onPlaybackComplete={() => {
              setIsPlaying(false);
              setIsCompleted(true);
            }}
          />

          {/* Swipeable Interactive Journey Stop Cards Carousel */}
          <JourneyCarousel
            logs={filteredLogs}
            selectedLogId={selectedLogId}
            onSelectLog={log => {
              haptics.light();
              setSelectedLogId(log.id);
            }}
          />

          {/* Expandable Quick Stats Drawer */}
          <JourneyStatsSheet vehicle={vehicle} logs={filteredLogs} />
        </div>

        {/* Supporting Analytics & Insights Column (Progressive Desktop Enhancement) */}
        <div className="lg:col-span-4 space-y-4">
          <JourneyInsights logs={filteredLogs} stats={stats} />
        </div>
      </div>

      {/* Selected Checkpoint Bottom Sheet */}
      <FuelStopSheet
        log={selectedLog}
        onClose={() => setSelectedLogId(null)}
        onEdit={onEditLog}
        onDelete={onDeleteLog}
      />
    </div>
  );
};
