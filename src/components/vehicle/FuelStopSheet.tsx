import React from 'react';
import { format } from 'date-fns';
import {
  Fuel,
  GaugeCircle,
  Pencil,
  Trash2,
  Receipt,
  TrendingUp,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { FuelLog } from '@/types/modules';
import { formatCurrency, cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { Sheet, Card, Chip } from '@/components/ui/m';

interface FuelStopSheetProps {
  log: FuelLog | null;
  onClose: () => void;
  onEdit: (log: FuelLog) => void;
  onDelete: (logId: string) => void;
}

export const FuelStopSheet: React.FC<FuelStopSheetProps> = ({
  log,
  onClose,
  onEdit,
  onDelete,
}) => {
  const economyVal = log?.economy || 0;
  const ecoRating =
    economyVal >= 45
      ? { label: 'Excellent Mileage', color: '#36A66B' }
      : economyVal >= 30
      ? { label: 'Good Efficiency', color: '#5659E8' }
      : economyVal > 0
      ? { label: 'Moderate Efficiency', color: '#E3A440' }
      : { label: 'Initial / Skipped', color: '#777783' };

  return (
    <Sheet
      open={!!log}
      onOpenChange={(open) => !open && onClose()}
      title={log?.station || 'Fuel Stop'}
      subtitle={log ? format(new Date(log.date), 'EEEE, dd MMM yyyy') : undefined}
      footer={
        log && (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onEdit(log);
                onClose();
              }}
              className="min-h-[48px] rounded-tile bg-primary-container text-primary-on-container type-label font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.heavy();
                onDelete(log.id);
                onClose();
              }}
              className="min-h-[48px] rounded-tile bg-destructive/15 text-destructive type-label font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        )
      }
    >
      {log && (
        <div className="space-y-4 pb-2">
          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <Chip
              label={ecoRating.label}
              icon={Zap}
              tintColor={ecoRating.color}
              selected
            />
            {log.isExpenseAdded && (
              <Chip
                label="Linked Expense"
                icon={Receipt}
                tintColor="#36A66B"
                selected
              />
            )}
            {log.missedPreviousRefill && (
              <Chip label="Missed Refill" tintColor="#E3A440" selected />
            )}
          </div>

          {/* Highlight Banner */}
          <Card tonal="surface-2" className="flex items-center justify-between">
            <div>
              <span className="type-micro text-muted-foreground block">
                Total Refill Cost
              </span>
              <span className="type-title-l font-mono tabular-nums text-foreground">
                {formatCurrency(log.totalCost)}
              </span>
            </div>

            <div className="text-right">
              <span className="type-micro text-muted-foreground block">
                Odometer
              </span>
              <div className="flex items-center justify-end gap-1 mt-0.5">
                <GaugeCircle className="h-4 w-4 text-primary" />
                <span className="type-title-s font-mono tabular-nums text-foreground">
                  {log.odometer.toLocaleString()} km
                </span>
              </div>
            </div>
          </Card>

          {/* Telemetry Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-tile bg-surface-2">
              <span className="type-micro text-muted-foreground block">Distance</span>
              <span className="type-title-s font-mono tabular-nums text-primary mt-0.5 block">
                +{log.distanceSinceLast || 0} km
              </span>
            </div>

            <div className="p-3.5 rounded-tile bg-surface-2">
              <span className="type-micro text-muted-foreground block">Volume</span>
              <span className="type-title-s font-mono tabular-nums text-foreground mt-0.5 block">
                {log.liters} L · {log.isFullTank ? 'Full' : 'Partial'}
              </span>
            </div>

            <div className="p-3.5 rounded-tile bg-surface-2">
              <span className="type-micro text-muted-foreground block">Price / L</span>
              <span className="type-title-s font-mono tabular-nums text-foreground mt-0.5 block">
                ₹{log.pricePerLiter}
              </span>
            </div>

            <div className="p-3.5 rounded-tile bg-surface-2">
              <span className="type-micro text-muted-foreground block">Economy</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="type-title-s font-mono tabular-nums text-success">
                  {log.economy ? `${log.economy.toFixed(1)} km/L` : '--'}
                </span>
                {log.economyTrend !== undefined && (
                  <span
                    className={cn(
                      'type-micro font-mono tabular-nums flex items-center gap-0.5',
                      log.economyTrend >= 0 ? 'text-success' : 'text-destructive'
                    )}
                  >
                    {log.economyTrend >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {Math.abs(log.economyTrend).toFixed(0)}%
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
};
