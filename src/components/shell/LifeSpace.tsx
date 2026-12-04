import React, { Suspense, useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { Expense } from '@/types/expense';
import { LIFE_MODULES, LifeModuleId } from '@/lib/nav-config';
import { fuelService, mileageService, Vehicle, FuelLog } from '@/lib/modules-storage';
import { tripService } from '@/lib/trip-service';
import { foodService } from '@/lib/food-service';
import { gymService } from '@/lib/gym-storage';
import { mediaService } from '@/lib/media-service';
import { haptics } from '@/lib/haptics';
import { Screen, Card, FullScreenSheet } from '@/components/ui/m';

const GarageModule = React.lazy(() =>
  import('@/components/dashboard/GarageModule').then((m) => ({ default: m.GarageModule }))
);
const TripsModule = React.lazy(() =>
  import('@/components/dashboard/TripsModule').then((m) => ({ default: m.TripsModule }))
);
const DiningDashboard = React.lazy(() =>
  import('@/components/food').then((m) => ({ default: m.DiningDashboard }))
);
const GymDashboard = React.lazy(() =>
  import('@/components/gym/GymDashboard').then((m) => ({ default: m.GymDashboard }))
);
const MediaDashboard = React.lazy(() =>
  import('@/components/media/MediaDashboard').then((m) => ({ default: m.MediaDashboard }))
);

interface LifeSpaceProps {
  activeModule: LifeModuleId | null;
  onSelectModule: (mod: LifeModuleId | null) => void;
  vehicles: Vehicle[];
  logs: FuelLog[];
  onAddExpense: (expense: Expense) => void;
  onRefreshGarage: () => void;
  onScrollDirection?: (dir: 'up' | 'down', y: number) => void;
}

export function LifeSpace({
  activeModule,
  onSelectModule,
  vehicles,
  logs,
  onAddExpense,
  onRefreshGarage,
  onScrollDirection,
}: LifeSpaceProps) {
  const stats = useMemo<Record<LifeModuleId, string>>(() => {
    const latestFuel = logs[0];
    const fuelStat = latestFuel?.economy
      ? `${latestFuel.economy.toFixed(1)} km/L`
      : `${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'}`;

    let tripsCount = 0;
    try {
      tripsCount = tripService.getTrips().length;
    } catch {
      tripsCount = 0;
    }

    let diningCount = 0;
    try {
      diningCount = foodService.getExperiences().length;
    } catch {
      diningCount = 0;
    }

    let gymCount = 0;
    try {
      gymCount = gymService.getWorkouts().length;
    } catch {
      gymCount = 0;
    }

    let mediaCount = 0;
    try {
      mediaCount = mediaService.getMedia().length;
    } catch {
      mediaCount = 0;
    }

    return {
      vehicle: fuelStat,
      trips: `${tripsCount} trip${tripsCount === 1 ? '' : 's'}`,
      food: `${diningCount} visit${diningCount === 1 ? '' : 's'}`,
      gym: `${gymCount} workout${gymCount === 1 ? '' : 's'}`,
      media: `${mediaCount} title${mediaCount === 1 ? '' : 's'}`,
    };
  }, [vehicles, logs]);

  const currentModMeta = LIFE_MODULES.find((m) => m.id === activeModule);

  return (
    <>
      <Screen
        title="Life"
        subtitle="Personal OS"
        onScrollDirection={onScrollDirection}
      >
        <div className="grid grid-cols-2 gap-3">
          {LIFE_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card
                key={mod.id}
                interactive
                onClick={() => {
                  haptics.selection();
                  onSelectModule(mod.id);
                }}
                className="flex flex-col justify-between gap-4 min-h-[136px]"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="h-11 w-11 rounded-tile flex items-center justify-center"
                    style={{
                      backgroundColor: `${mod.color}1F`,
                      color: mod.color,
                    }}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2} />
                  </div>
                  <ChevronRight className="h-4 w-4 text-subtle-foreground" />
                </div>

                <div>
                  <p className="type-title-s text-foreground">{mod.label}</p>
                  <p className="type-label font-mono tabular-nums text-muted-foreground mt-0.5">
                    {stats[mod.id]}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </Screen>

      <FullScreenSheet
        open={!!activeModule}
        onOpenChange={(open) => {
          if (!open) onSelectModule(null);
        }}
        navigationStyle="back"
        title={currentModMeta?.label}
        subtitle={currentModMeta?.description}
      >
        <Suspense
          fallback={
            <div className="py-20 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          }
        >
          {activeModule === 'vehicle' && (
            <GarageModule
              vehicles={vehicles}
              logs={logs}
              onAddExpense={onAddExpense}
              onRefresh={onRefreshGarage}
            />
          )}
          {activeModule === 'trips' && <TripsModule />}
          {activeModule === 'food' && <DiningDashboard />}
          {activeModule === 'gym' && <GymDashboard />}
          {activeModule === 'media' && <MediaDashboard />}
        </Suspense>
      </FullScreenSheet>
    </>
  );
}
