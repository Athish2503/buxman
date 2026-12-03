import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import {
  Fuel,
  Car,
  Bike,
  Plus,
  Trash2,
  ArrowLeft,
  MapPin,
  TrendingUp,
  TrendingDown,
  Pencil,
  ChevronUp,
  ChevronDown,
  Wrench,
  Calendar,
  Receipt,
} from 'lucide-react';
import { FuelLog, VehicleRate } from '@/types/modules';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { storageService } from '@/lib/storage';
import { Expense } from '@/types/expense';
import { haptics } from '@/lib/haptics';
import { formatCurrency, cn } from '@/lib/utils';
import { toast } from '@/lib/toast';
import { Badge } from '@/components/ui/badge';
import { VehicleLogForm } from './vehicle-log-form';
import { VehicleForm } from './vehicle-form';
import { JourneyTimeline } from './vehicle/JourneyTimeline';
import { HeroSection } from './vehicle/HeroSection';
import { GarageProDashboard } from './vehicle/GarageProDashboard';

interface VehicleTrackerProps {
  vehicles: VehicleRate[];
  logs: FuelLog[];
  onRefresh: () => void;
  onAddExpense?: (expense: Expense) => void;
}

export function VehicleTracker({ vehicles, logs, onRefresh, onAddExpense }: VehicleTrackerProps) {
  const [mode, setMode] = useState<'dashboard' | 'vehicles'>('dashboard');
  const [viewMode, setViewMode] = useState<'roadway' | 'garage' | 'simple'>('garage');
  const [activeVehId, setActiveVehId] = useState<string>(vehicles[0]?.id || '');

  const [editingVehId, setEditingVehId] = useState<string | null>(null);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [showLogForm, setShowLogForm] = useState(false);
  const [editingLog, setEditingLog] = useState<FuelLog | undefined>(undefined);

  // Keep activeVehId valid when fleet changes
  useEffect(() => {
    if (vehicles.length > 0 && !vehicles.some((v) => v.id === activeVehId)) {
      setActiveVehId(vehicles[0].id);
    } else if (vehicles.length === 0 && activeVehId) {
      setActiveVehId('');
    }
  }, [vehicles, activeVehId]);

  // Trigger re-calculation for legacy data
  useEffect(() => {
    const needsMigration = logs.some((l) => l.distanceSinceLast === undefined && logs.length > 1);
    if (needsMigration) {
      fuelService.saveAll(logs);
      onRefresh();
    }
  }, []);

  const reload = () => {
    onRefresh();
  };

  const handleDelete = (id: string) => {
    fuelService.removeLog(id);
    haptics.heavy();
    toast.success('Fuel log deleted');
    reload();
  };

  const handleConvertFuelToExpense = (log: FuelLog, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const v = vehicles.find((veh) => veh.id === log.vehicleId);
    const vehicleName = v?.name || 'Vehicle';

    const expenseObj: Expense = {
      id: log.expenseId || crypto.randomUUID(),
      date: log.date,
      vendor: log.station ? `Fuel (${log.station})` : `Fuel - ${vehicleName}`,
      category: 'transportation',
      amount: log.totalCost,
      currency: 'INR',
      description: `Fuel refill: ${log.liters}L @ ₹${log.pricePerLiter}/L (${vehicleName} - Odo: ${log.odometer} km)`,
      status: 'approved',
      isReimbursement: false,
      tags: ['Fuel', vehicleName, log.station || ''].filter(Boolean),
      createdAt: log.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    storageService.addExpense(expenseObj);
    if (onAddExpense) {
      onAddExpense(expenseObj);
    }

    fuelService.updateLog({
      ...log,
      expenseId: expenseObj.id,
      isExpenseAdded: true,
    });

    haptics.success();
    toast.success('Fuel entry added as expense');
    reload();
  };

  // Analytics for active vehicle
  const activeLogs = useMemo(
    () => logs.filter((l) => l.vehicleId === activeVehId).sort((a, b) => b.odometer - a.odometer),
    [logs, activeVehId]
  );
  const activeVeh = useMemo(
    () => vehicles.find((v) => v.id === activeVehId) || vehicles[0],
    [vehicles, activeVehId]
  );

  const stats = useMemo(() => {
    if (activeLogs.length < 2) return null;

    const economyLogs = activeLogs.filter((l) => l.economy);
    const avgEconomy = economyLogs.length
      ? economyLogs.reduce((s, l) => s + l.economy!, 0) / economyLogs.length
      : 0;

    const totalSpent = activeLogs.reduce((s, l) => s + l.totalCost, 0);
    const totalDist = activeLogs.reduce((s, l) => s + (l.distanceSinceLast || 0), 0);

    const cleanLogs = activeLogs.filter(
      (l) => l.distanceSinceLast !== undefined && !l.missedPreviousRefill
    );
    const cleanSpent = cleanLogs.reduce((s, l) => s + l.totalCost, 0);
    const cleanDist = cleanLogs.reduce((s, l) => s + (l.distanceSinceLast || 0), 0);
    const costPerKm = cleanDist > 0 ? cleanSpent / cleanDist : 0;

    const chartData = activeLogs
      .filter((l) => l.economy)
      .slice(0, 10)
      .reverse()
      .map((l) => ({
        date: format(new Date(l.date), 'dd MMM'),
        economy: Number(l.economy?.toFixed(1)),
      }));

    return { avgEconomy, totalSpent, totalDist, costPerKm, chartData };
  }, [activeLogs]);

  const stationAnalytics = useMemo(() => {
    if (!activeLogs.length) return null;
    const counts: Record<string, { count: number; spent: number; liters: number }> = {};
    activeLogs.forEach((l) => {
      const st = l.station || 'Other';
      if (!counts[st]) counts[st] = { count: 0, spent: 0, liters: 0 };
      counts[st].count += 1;
      counts[st].spent += l.totalCost;
      counts[st].liters += l.liters;
    });

    const sorted = Object.entries(counts).sort((a, b) => b[1].count - a[1].count);
    const topStation = sorted[0] ? { name: sorted[0][0], ...sorted[0][1] } : null;

    return { breakdown: sorted, topStation };
  }, [activeLogs]);

  const activeEditingVeh = useMemo(
    () => vehicles.find((v) => v.id === editingVehId),
    [vehicles, editingVehId]
  );

  const handleEditVehicle = (v: VehicleRate) => {
    setEditingVehId(v.id);
    setShowVehicleForm(true);
  };

  const handleMoveVehicle = (id: string, direction: 'up' | 'down') => {
    const idx = vehicles.findIndex((v) => v.id === id);
    if (idx === -1) return;

    const newIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= vehicles.length) return;

    const updated = [...vehicles];
    const [moved] = updated.splice(idx, 1);
    updated.splice(newIdx, 0, moved);

    mileageService.saveVehicles(updated);
    reload();
    haptics.selection();
  };

  const handleDeleteVehicle = (id: string) => {
    mileageService.saveVehicles(vehicles.filter((v) => v.id !== id));
    haptics.heavy();
    toast.success('Vehicle removed');
    reload();
  };

  // FLEET MANAGEMENT VIEW
  if (mode === 'vehicles') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-5 pb-24"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('dashboard');
                haptics.selection();
              }}
              aria-label="Back to garage"
              className="h-10 w-10 rounded-xl garage-glass flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">Manage fleet</h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'} configured
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingVehId(null);
              setShowVehicleForm(true);
              haptics.light();
            }}
            className="h-10 px-3.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add vehicle</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {vehicles.map((v, idx) => {
            const vLogs = logs
              .filter((l) => l.vehicleId === v.id)
              .sort((a, b) => b.odometer - a.odometer);
            const economies = vLogs.filter((l) => l.economy).map((l) => l.economy!);
            const avgEco =
              economies.length > 0
                ? economies.reduce((s, e) => s + e, 0) / economies.length
                : 0;
            const latestLog = vLogs[0];

            const kmsSinceService =
              v.serviceInterval && latestLog
                ? Math.max(0, latestLog.odometer - (v.lastServiceOdo || 0))
                : 0;
            const servicePct = v.serviceInterval
              ? Math.min(100, Math.round((kmsSinceService / v.serviceInterval) * 100))
              : 0;
            const needsService = v.serviceInterval ? servicePct >= 80 : false;
            const insuranceSoon =
              v.insuranceExpiry &&
              new Date(v.insuranceExpiry).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000;

            return (
              <div
                key={v.id}
                className="flex flex-col justify-between p-5 rounded-2xl garage-glass gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                      {v.icon === 'car' ? (
                        <Car className="h-5 w-5" />
                      ) : (
                        <Bike className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-base text-foreground truncate">
                          {v.name}
                        </h3>
                        {v.fuelType && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium capitalize bg-surface-2 text-muted-foreground border border-border">
                            {v.fuelType}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">
                        {v.licensePlate || 'No plate'}
                      </p>
                    </div>
                  </div>

                  {/* Always-visible action buttons for touch & desktop */}
                  <div className="flex items-center gap-1 shrink-0">
                    {vehicles.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveVehicle(v.id, 'up')}
                          aria-label={`Move ${v.name} up`}
                          className="h-9 w-9 rounded-lg bg-surface-2 hover:bg-surface-3 disabled:opacity-30 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <ChevronUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === vehicles.length - 1}
                          onClick={() => handleMoveVehicle(v.id, 'down')}
                          aria-label={`Move ${v.name} down`}
                          className="h-9 w-9 rounded-lg bg-surface-2 hover:bg-surface-3 disabled:opacity-30 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditVehicle(v)}
                      aria-label={`Edit ${v.name}`}
                      className="h-9 w-9 rounded-lg bg-surface-2 hover:bg-primary/15 hover:text-primary flex items-center justify-center text-muted-foreground transition-colors cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVehicle(v.id)}
                      aria-label={`Delete ${v.name}`}
                      className="h-9 w-9 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-surface-2 border border-border/60">
                    <p className="text-[11px] font-medium text-muted-foreground mb-1">
                      Avg. economy
                    </p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-lg font-semibold font-mono tabular-nums text-foreground">
                        {avgEco > 0 ? avgEco.toFixed(1) : '--'}
                      </span>
                      <span className="text-xs text-muted-foreground">km/l</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-surface-2 border border-border/60">
                    <p className="text-[11px] font-medium text-muted-foreground mb-1">Insurance</p>
                    <p
                      className={cn(
                        'text-xs font-semibold truncate mt-1',
                        insuranceSoon ? 'text-destructive' : 'text-foreground'
                      )}
                    >
                      {v.insuranceExpiry
                        ? format(new Date(v.insuranceExpiry), 'dd MMM yyyy')
                        : 'Not set'}
                    </p>
                  </div>
                </div>

                {v.serviceInterval && latestLog && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Wrench
                          className={cn(
                            'h-3.5 w-3.5',
                            needsService ? 'text-warning' : 'text-muted-foreground'
                          )}
                        />
                        Service interval usage
                      </span>
                      <span className="font-mono tabular-nums">{servicePct}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          needsService ? 'bg-warning' : 'bg-primary'
                        )}
                        style={{ width: `${servicePct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <VehicleForm
          open={showVehicleForm}
          onOpenChange={(open) => {
            setShowVehicleForm(open);
            if (!open) setEditingVehId(null);
          }}
          editVehicle={activeEditingVeh}
          onSuccess={reload}
        />
      </motion.div>
    );
  }

  // EMPTY STATE (NO VEHICLES YET)
  if (!activeVeh) {
    return (
      <div className="py-12 px-6 rounded-2xl garage-glass text-center space-y-4">
        <div className="h-12 w-12 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center mx-auto">
          <Car className="h-6 w-6" />
        </div>
        <div className="space-y-1 max-w-sm mx-auto">
          <h2 className="text-base font-semibold text-foreground">Add your first vehicle</h2>
          <p className="text-xs text-muted-foreground">
            Track fuel fill-ups, real-world mileage, service intervals, and convert fuel bills into expenses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingVehId(null);
            setShowVehicleForm(true);
            haptics.light();
          }}
          className="h-11 px-5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium inline-flex items-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add vehicle
        </button>

        <VehicleForm
          open={showVehicleForm}
          onOpenChange={(open) => {
            setShowVehicleForm(open);
            if (!open) setEditingVehId(null);
          }}
          onSuccess={reload}
        />
      </div>
    );
  }

  // UNIFIED GARAGE COMMAND CENTER
  return (
    <div className="relative space-y-5 pb-24">
      {/* Subtle ambient depth for frosted glass in light & dark modes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 inset-x-0 h-64 rounded-full bg-gradient-to-br from-primary/10 via-module-garage/10 to-transparent blur-3xl opacity-70 dark:opacity-50 -z-10"
      />
      <HeroSection
        vehicle={activeVeh}
        vehicles={vehicles}
        onSelectVehicle={setActiveVehId}
        logs={activeLogs}
        stats={stats}
        onManage={() => {
          setMode('vehicles');
          haptics.selection();
        }}
        onAddLog={() => {
          setEditingLog(undefined);
          setShowLogForm(true);
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {viewMode === 'garage' && (
        <GarageProDashboard
          vehicle={activeVeh}
          logs={activeLogs}
          stats={stats}
          stationAnalytics={stationAnalytics}
          onAddLog={() => {
            setEditingLog(undefined);
            setShowLogForm(true);
          }}
          onManage={() => {
            setMode('vehicles');
            haptics.selection();
          }}
          onRefresh={reload}
        />
      )}

      {viewMode === 'simple' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-sm font-semibold text-foreground">
              Fuel history{' '}
              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                ({activeLogs.length})
              </span>
            </h3>
          </div>

          <AnimatePresence mode="popLayout">
            {activeLogs.length === 0 ? (
              <motion.div
                key="empty-logs"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-12 px-6 border border-dashed border-border rounded-xl bg-card space-y-3"
              >
                <Fuel className="h-9 w-9 text-muted-foreground/40 mx-auto" />
                <div>
                  <p className="text-sm font-medium text-foreground">No fuel logs yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Log your first fill-up to start calculating fuel economy and cost per km.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLog(undefined);
                    setShowLogForm(true);
                  }}
                  className="h-10 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Log fuel
                </button>
              </motion.div>
            ) : (
              <div className="space-y-3">
                {activeLogs.map((log, i) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.25) }}
                    onClick={() => {
                      setEditingLog(log);
                      setShowLogForm(true);
                      haptics.light();
                    }}
                    className="p-4 rounded-2xl garage-glass hover:border-primary/30 transition-colors cursor-pointer space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-base font-mono tabular-nums text-foreground">
                            {log.odometer.toLocaleString()} km
                          </span>
                          {log.station && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-2 text-muted-foreground border border-border">
                              {log.station}
                            </span>
                          )}
                          {!log.isFullTank && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-warning/10 text-warning border border-warning/20">
                              Partial
                            </span>
                          )}
                          {log.missedPreviousRefill && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-warning/10 text-warning border border-warning/20">
                              Missed refill
                            </span>
                          )}
                          {log.isExpenseAdded && (
                            <Badge
                              variant="outline"
                              className="h-5 px-1.5 text-[11px] border-success/30 bg-success/10 text-success font-medium flex items-center gap-1"
                            >
                              <Receipt className="h-3 w-3" /> Expense
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 opacity-60" />
                          <span>{format(new Date(log.date), 'dd MMM yyyy')}</span>
                          <span>·</span>
                          <span>
                            {log.liters}L @ ₹{log.pricePerLiter}/L
                          </span>
                        </p>
                      </div>

                      <span className="text-base font-semibold font-mono tabular-nums text-primary shrink-0">
                        {formatCurrency(log.totalCost)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/60 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {log.economy ? (
                          <span className="px-2.5 py-1 rounded-lg text-xs font-medium font-mono tabular-nums bg-primary/10 text-primary">
                            {log.economy.toFixed(1)} km/l
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg text-xs text-muted-foreground bg-surface-2">
                            {log.missedPreviousRefill ? 'Reset' : 'Baseline'}
                          </span>
                        )}

                        {log.economyTrend !== undefined && (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium tabular-nums',
                              log.economyTrend >= 0
                                ? 'bg-success/10 text-success'
                                : 'bg-destructive/10 text-destructive'
                            )}
                          >
                            {log.economyTrend >= 0 ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : (
                              <TrendingDown className="h-3 w-3" />
                            )}
                            {Math.abs(log.economyTrend).toFixed(1)}%
                          </span>
                        )}

                        {log.distanceSinceLast !== undefined && log.distanceSinceLast > 0 && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1 tabular-nums">
                            <MapPin className="h-3 w-3 opacity-60" />+{log.distanceSinceLast} km
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!log.isExpenseAdded && (
                          <button
                            type="button"
                            onClick={(e) => handleConvertFuelToExpense(log, e)}
                            className="h-9 px-3 rounded-lg bg-primary/10 hover:bg-primary/15 text-primary text-xs font-medium flex items-center gap-1.5 transition-colors active:scale-95 cursor-pointer"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>Add expense</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(log.id);
                          }}
                          aria-label="Delete fuel log"
                          className="h-9 w-9 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </AnimatePresence>
        </div>
      )}

      {viewMode === 'roadway' && (
        <JourneyTimeline
          vehicle={activeVeh}
          vehicles={vehicles}
          onSelectVehicle={setActiveVehId}
          logs={activeLogs}
          onAddLog={() => {
            setEditingLog(undefined);
            setShowLogForm(true);
          }}
          onEditLog={(log) => {
            setEditingLog(log);
            setShowLogForm(true);
          }}
          onDeleteLog={handleDelete}
          onManageVehicle={() => {
            setMode('vehicles');
            haptics.selection();
          }}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
      )}

      <VehicleLogForm
        open={showLogForm}
        onOpenChange={(open) => {
          setShowLogForm(open);
          if (!open) setEditingLog(undefined);
        }}
        onSuccess={reload}
        editLog={editingLog}
        defaultVehicleId={activeVehId}
        onAddExpense={onAddExpense}
      />

      <VehicleForm
        open={showVehicleForm}
        onOpenChange={(open) => {
          setShowVehicleForm(open);
          if (!open) setEditingVehId(null);
        }}
        editVehicle={activeEditingVeh}
        onSuccess={reload}
      />
    </div>
  );
}
