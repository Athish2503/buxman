import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { VehicleRate, FuelLog } from '@/types/modules';
import { ChevronDown, Fuel, ShieldAlert } from 'lucide-react';
import { haptics } from '@/lib/haptics';

interface JourneyStatsSheetProps {
  vehicle: VehicleRate;
  logs: FuelLog[];
}

export const JourneyStatsSheet: React.FC<JourneyStatsSheetProps> = ({ vehicle, logs }) => {
  const [isOpen, setIsOpen] = useState(false);

  const totalLogs = logs.length;
  const fullTanks = logs.filter((l) => l.isFullTank).length;
  const totalDist = logs.reduce((sum, l) => sum + (l.distanceSinceLast || 0), 0);
  const latestOdo = logs.length > 0 ? logs[0].odometer : 0;

  // Service math
  const serviceInterval = vehicle.serviceInterval;
  const lastServiceOdo = vehicle.lastServiceOdo || 0;
  const kmsSinceService = Math.max(0, latestOdo - lastServiceOdo);
  const serviceLeft = serviceInterval
    ? Math.max(0, serviceInterval - (kmsSinceService % serviceInterval))
    : null;

  // Insurance math
  const daysToInsurance = vehicle.insuranceExpiry
    ? Math.ceil((new Date(vehicle.insuranceExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div className="garage-glass rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => {
          haptics.selection();
          setIsOpen(!isOpen);
        }}
        className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-surface-2/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Fuel className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-foreground tracking-tight">
              Vehicle &amp; Route Summary
            </h4>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {totalLogs} {totalLogs === 1 ? 'fuel log' : 'fuel logs'} recorded
            </p>
          </div>
        </div>

        <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </motion.div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="border-t border-border/60 px-4 py-3.5 space-y-3 bg-surface-2/40"
          >
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-card/80 border border-border/60">
                <span className="text-[10px] font-medium text-muted-foreground block mb-1">
                  Fuel Logs
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {totalLogs} Entries
                </span>
              </div>

              <div className="p-3 rounded-xl bg-card/80 border border-border/60">
                <span className="text-[10px] font-medium text-muted-foreground block mb-1">
                  Full Tank Logs
                </span>
                <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {fullTanks} Refills
                </span>
              </div>

              <div className="p-3 rounded-xl bg-card/80 border border-border/60">
                <span className="text-[10px] font-medium text-muted-foreground block mb-1">
                  Tracked Distance
                </span>
                <span className="font-mono font-semibold tabular-nums text-primary">
                  {totalDist.toLocaleString()} km
                </span>
              </div>

              <div className="p-3 rounded-xl bg-card/80 border border-border/60">
                <span className="text-[10px] font-medium text-muted-foreground block mb-1">
                  Next Service
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {serviceLeft !== null ? `${serviceLeft.toLocaleString()} km` : 'Not set'}
                </span>
              </div>
            </div>

            {daysToInsurance !== null && (
              <div className="p-3 rounded-xl bg-card/80 border border-border/60 flex items-center justify-between text-xs">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                  Insurance Expiry
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    daysToInsurance < 30
                      ? 'text-destructive'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {daysToInsurance > 0 ? `${daysToInsurance} days left` : 'Expired'}
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
