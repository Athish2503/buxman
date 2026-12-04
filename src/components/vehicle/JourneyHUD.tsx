import React from 'react';
import { motion } from 'framer-motion';
import { FuelLog } from '@/types/modules';
import { formatCurrency } from '@/lib/utils';
import { GaugeCircle, Zap, IndianRupee } from 'lucide-react';

interface JourneyHUDProps {
  latestLog: FuelLog | null;
  bestEconomy: number;
}

export const JourneyHUD: React.FC<JourneyHUDProps> = ({ latestLog, bestEconomy }) => {
  const odometerDisplay = latestLog ? latestLog.odometer.toLocaleString() : '0';
  const latestCostDisplay = latestLog ? formatCurrency(latestLog.totalCost) : '₹0';

  return (
    <div className="absolute inset-x-4 top-4 bottom-4 pointer-events-none flex flex-col justify-between z-20">
      {/* Compact Top Pill HUD */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="self-center bg-surface-1/90 backdrop-blur-xl rounded-full px-4 py-2 shadow-md border border-border/50 flex items-center gap-3 pointer-events-auto"
      >
        <div
          className="h-8 w-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: '#657FAD1F', color: '#657FAD' }}
        >
          <GaugeCircle className="h-4 w-4" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="type-title-s font-mono tabular-nums text-foreground">
            {odometerDisplay}
          </span>
          <span className="type-micro font-semibold text-muted-foreground uppercase">km</span>
        </div>
      </motion.div>

      {/* Bottom Compact Telemetry Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-2.5 pointer-events-auto"
      >
        <div className="flex-1 bg-surface-1/90 backdrop-blur-xl rounded-tile p-3 shadow-md border border-border/50 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-success/12 text-success flex items-center justify-center shrink-0">
            <Zap className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="type-micro text-muted-foreground block truncate">Best</span>
            <span className="type-label font-mono tabular-nums font-semibold text-success">
              {bestEconomy > 0 ? `${bestEconomy.toFixed(1)} km/L` : '--'}
            </span>
          </div>
        </div>

        <div className="flex-1 bg-surface-1/90 backdrop-blur-xl rounded-tile p-3 shadow-md border border-border/50 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
            <IndianRupee className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="type-micro text-muted-foreground block truncate">Last fill</span>
            <span className="type-label font-mono tabular-nums font-semibold text-foreground">
              {latestCostDisplay}
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
