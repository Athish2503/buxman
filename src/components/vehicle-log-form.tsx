import { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { Check, Car, Bike, ShieldAlert, Fuel } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { FuelLog, VehicleRate } from '@/types/modules';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { storageService } from '@/lib/storage';
import { Expense } from '@/types/expense';
import { haptics } from '@/lib/haptics';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/lib/toast';
import {
  FullScreenSheet,
  Card,
  ChipRow,
  Stepper,
  FormField,
  MobileInput,
} from '@/components/ui/m';

export interface VehicleLogFormPrefill {
  totalCost?: number;
  date?: string;
  station?: string;
  expenseId?: string;
  disableExpenseSync?: boolean;
}

interface VehicleLogFormProps {
  onSuccess: () => void;
  trigger?: React.ReactNode;
  editLog?: FuelLog;
  prefill?: VehicleLogFormPrefill;
  defaultVehicleId?: string;
  onAddExpense?: (expense: Expense) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const INDIAN_STATIONS = [
  { value: 'IndianOil', label: 'IndianOil' },
  { value: 'Bharat Petroleum', label: 'BPCL' },
  { value: 'Hindustan Petroleum', label: 'HPCL' },
  { value: 'Jio-bp', label: 'Jio-bp' },
  { value: 'Nayara Energy', label: 'Nayara' },
  { value: 'Shell', label: 'Shell' },
  { value: 'Reliance', label: 'Reliance' },
];

export function VehicleLogForm({
  onSuccess,
  trigger,
  editLog,
  prefill,
  defaultVehicleId,
  onAddExpense,
  open: externalOpen,
  onOpenChange,
}: VehicleLogFormProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;

  const [vehicles] = useState<VehicleRate[]>(() => mileageService.getVehicles());
  const [activeVehId, setActiveVehId] = useState(
    editLog?.vehicleId || defaultVehicleId || vehicles[0]?.id || ''
  );

  const [odometer, setOdometer] = useState<number>(editLog?.odometer || 0);
  const [liters, setLiters] = useState(editLog?.liters.toString() || '');
  const [price, setPrice] = useState(() => {
    if (editLog) return editLog.pricePerLiter.toString();
    const initialVehId = defaultVehicleId || vehicles[0]?.id || '';
    const v = mileageService.getVehicles().find((veh) => veh.id === initialVehId);
    return v?.defaultFuelPrice?.toString() || '';
  });
  const [totalCost, setTotalCost] = useState(
    editLog
      ? (editLog.totalCost || editLog.liters * editLog.pricePerLiter).toString()
      : ''
  );
  const [isFullTank, setIsFullTank] = useState(editLog?.isFullTank ?? true);
  const [station, setStation] = useState(editLog?.station || 'IndianOil');
  const [date, setDate] = useState(editLog?.date || format(new Date(), 'yyyy-MM-dd'));
  const [missedPreviousRefill, setMissedPreviousRefill] = useState(
    editLog?.missedPreviousRefill ?? false
  );
  const [addAsExpense, setAddAsExpense] = useState(editLog?.isExpenseAdded ?? true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [vehicleLogs, setVehicleLogs] = useState<FuelLog[]>([]);

  useEffect(() => {
    if (activeVehId && open) {
      const logs = fuelService.getLogs().filter((l) => l.vehicleId === activeVehId);
      setVehicleLogs(logs);
      if (!editLog && odometer === 0 && logs.length > 0) {
        const latest = [...logs].sort((a, b) => b.odometer - a.odometer)[0];
        if (latest) setOdometer(latest.odometer);
      }
    }
  }, [activeVehId, open, editLog]);

  useEffect(() => {
    if (open && !editLog && prefill) {
      if (prefill.station) setStation(prefill.station);
      if (prefill.date) setDate(prefill.date);
      if (prefill.disableExpenseSync) setAddAsExpense(false);
      if (prefill.totalCost !== undefined) {
        const tc = prefill.totalCost;
        setTotalCost(String(tc));
        const p = parseFloat(price);
        if (!Number.isNaN(p) && p > 0) {
          setLiters((tc / p).toFixed(2));
        }
      }
    }
  }, [open, editLog, prefill]);

  useEffect(() => {
    if (editLog) {
      setActiveVehId(editLog.vehicleId);
      setOdometer(editLog.odometer);
      setLiters(editLog.liters.toString());
      setPrice(editLog.pricePerLiter.toString());
      setTotalCost(
        editLog.totalCost
          ? editLog.totalCost.toString()
          : (editLog.liters * editLog.pricePerLiter).toString()
      );
      setIsFullTank(editLog.isFullTank);
      setStation(editLog.station || 'IndianOil');
      setDate(editLog.date);
      setMissedPreviousRefill(editLog.missedPreviousRefill ?? false);
      setAddAsExpense(editLog.isExpenseAdded ?? true);
    }
  }, [editLog]);

  const previousLog = useMemo(() => {
    if (!activeVehId) return null;
    const sorted = [...vehicleLogs].sort((a, b) => b.odometer - a.odometer);
    if (editLog) {
      return sorted.find((l) => l.odometer < editLog.odometer && l.id !== editLog.id) || null;
    }
    return sorted[0] || null;
  }, [vehicleLogs, activeVehId, editLog]);

  const gap = useMemo(() => {
    if (!previousLog || !odometer) return 0;
    return odometer - previousLog.odometer;
  }, [previousLog, odometer]);

  const computedEconomy = useMemo(() => {
    const l = parseFloat(liters);
    if (!isFullTank || missedPreviousRefill || gap <= 0 || !l || l <= 0) return null;
    return gap / l;
  }, [gap, liters, isFullTank, missedPreviousRefill]);

  const handleLitersChange = (val: string) => {
    setLiters(val);
    const l = parseFloat(val);
    const p = parseFloat(price);
    if (!Number.isNaN(l) && l > 0 && !Number.isNaN(p) && p > 0) {
      setTotalCost((l * p).toFixed(2));
    }
  };

  const handlePriceChange = (val: string) => {
    setPrice(val);
    const p = parseFloat(val);
    const l = parseFloat(liters);
    if (!Number.isNaN(p) && p > 0 && !Number.isNaN(l) && l > 0) {
      setTotalCost((l * p).toFixed(2));
    }
  };

  const handleTotalCostChange = (val: string) => {
    setTotalCost(val);
    const tc = parseFloat(val);
    const p = parseFloat(price);
    if (!Number.isNaN(tc) && tc > 0 && !Number.isNaN(p) && p > 0) {
      setLiters((tc / p).toFixed(2));
    }
  };

  const handleSave = () => {
    if (!odometer || !liters || !price || !totalCost) {
      toast.error('Fill in odometer, liters, and price');
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);

    const log: FuelLog = {
      id: editLog?.id || crypto.randomUUID(),
      vehicleId: activeVehId,
      date,
      odometer: Number(odometer),
      liters: Number(liters),
      pricePerLiter: Number(price),
      totalCost: Number(totalCost),
      isFullTank,
      station,
      missedPreviousRefill,
      expenseId: editLog?.expenseId || prefill?.expenseId,
      isExpenseAdded: addAsExpense,
      createdAt: editLog?.createdAt || new Date().toISOString(),
    };

    if (addAsExpense) {
      const activeVehicle = vehicles.find((v) => v.id === activeVehId);
      const vehicleName = activeVehicle?.name || 'Vehicle';

      const expenseObj: Expense = {
        id: editLog?.expenseId || crypto.randomUUID(),
        date,
        vendor: station ? `Fuel (${station})` : `Fuel - ${vehicleName}`,
        category: 'transportation',
        amount: Number(totalCost),
        currency: 'INR',
        description: `Fuel refill: ${liters}L @ ₹${price}/L (${vehicleName} - Odo: ${odometer} km)`,
        status: 'approved',
        isReimbursement: false,
        tags: ['Fuel', vehicleName, station].filter(Boolean) as string[],
        createdAt: editLog?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      log.expenseId = expenseObj.id;
      if (editLog?.expenseId) storageService.updateExpense(expenseObj);
      else storageService.addExpense(expenseObj);
      onAddExpense?.(expenseObj);
    } else if (editLog?.expenseId && !addAsExpense) {
      storageService.deleteExpense(editLog.expenseId);
      log.expenseId = undefined;
    }

    if (editLog) fuelService.updateLog(log);
    else fuelService.addLog(log);

    haptics.success();
    toast.success(editLog ? 'Fuel log updated' : 'Fuel log saved');
    setIsSubmitting(false);
    setOpen(false);
    onSuccess();
  };

  return (
    <>
      {trigger && (
        <div
          onClick={() => {
            haptics.light();
            setOpen(true);
          }}
        >
          {trigger}
        </div>
      )}

      <FullScreenSheet
        open={open}
        onOpenChange={setOpen}
        title={editLog ? 'Edit fuel log' : 'Log fuel'}
        footer={
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="w-full min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2 shadow-glow active:scale-[0.98] transition-transform"
          >
            <Check className="h-5 w-5" />
            <span>{editLog ? 'Update fuel log' : 'Save fuel log'}</span>
          </button>
        }
      >
        <div className="space-y-5 pt-1">
          {/* Vehicle Selector */}
          {vehicles.length > 0 && (
            <div className="space-y-1.5">
              <span className="type-label text-muted-foreground px-1">Vehicle</span>
              <ChipRow
                value={activeVehId}
                onChange={setActiveVehId}
                options={vehicles.map((v) => ({
                  value: v.id,
                  label: v.name,
                  icon: v.icon === 'bike' ? Bike : Car,
                  tintColor: '#657FAD',
                }))}
              />
            </div>
          )}

          {/* Odometer Stepper with Ghost Previous */}
          <Stepper
            label="Odometer reading"
            value={odometer}
            onChange={setOdometer}
            step={10}
            unit="km"
            ghostValue={previousLog ? `Prev: ${previousLog.odometer.toLocaleString()} km` : undefined}
          />

          {/* Liters x Price = Total */}
          <div className="grid grid-cols-3 gap-2.5">
            <FormField label="Liters" htmlFor="fuel-liters">
              <MobileInput
                id="fuel-liters"
                type="number"
                inputMode="decimal"
                value={liters}
                onChange={(e) => handleLitersChange(e.target.value)}
                placeholder="0.0"
                className="font-mono"
              />
            </FormField>
            <FormField label="₹ / Liter" htmlFor="fuel-price">
              <MobileInput
                id="fuel-price"
                type="number"
                inputMode="decimal"
                value={price}
                onChange={(e) => handlePriceChange(e.target.value)}
                placeholder="104.5"
                className="font-mono"
              />
            </FormField>
            <FormField label="Total ₹" htmlFor="fuel-total">
              <MobileInput
                id="fuel-total"
                type="number"
                inputMode="decimal"
                value={totalCost}
                onChange={(e) => handleTotalCostChange(e.target.value)}
                placeholder="0.00"
                className="font-mono"
              />
            </FormField>
          </div>

          {/* Live Summary Card */}
          <Card tonal="surface-2" className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center">
                <Fuel className="h-5 w-5" />
              </div>
              <div>
                <p className="type-micro text-muted-foreground">Total cost</p>
                <p className="type-title-s font-mono tabular-nums text-foreground">
                  {totalCost ? formatCurrency(Number(totalCost)) : '₹0'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="type-micro text-muted-foreground">Est. economy</p>
              <p className="type-title-s font-mono tabular-nums text-success">
                {computedEconomy ? `${computedEconomy.toFixed(1)} km/L` : '--'}
              </p>
            </div>
          </Card>

          {/* Station Chips */}
          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">Station</span>
            <ChipRow
              value={station}
              onChange={setStation}
              options={INDIAN_STATIONS}
            />
          </div>

          {/* Date */}
          <FormField label="Date" htmlFor="fuel-date">
            <MobileInput
              id="fuel-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>

          {/* Toggles */}
          <Card tonal="surface-2" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="type-title-s text-foreground">Full tank fill-up</p>
                <p className="type-micro text-muted-foreground">
                  Required to compute accurate fuel economy
                </p>
              </div>
              <Switch checked={isFullTank} onCheckedChange={setIsFullTank} />
            </div>

            {!prefill?.disableExpenseSync && (
              <div className="flex items-center justify-between">
                <div>
                  <p className="type-title-s text-foreground">Also add as expense</p>
                  <p className="type-micro text-muted-foreground">
                    Logs this refill under Transportation
                  </p>
                </div>
                <Switch checked={addAsExpense} onCheckedChange={setAddAsExpense} />
              </div>
            )}

            {previousLog && gap > 0 && (
              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-warning shrink-0" />
                  <div>
                    <p className="type-label font-medium text-foreground">
                      Missed previous refill?
                    </p>
                    <p className="type-micro text-muted-foreground">
                      +{gap.toLocaleString()} km since last log
                    </p>
                  </div>
                </div>
                <Switch
                  checked={missedPreviousRefill}
                  onCheckedChange={setMissedPreviousRefill}
                />
              </div>
            )}
          </Card>
        </div>
      </FullScreenSheet>
    </>
  );
}
