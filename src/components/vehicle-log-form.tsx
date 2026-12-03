import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { X, Fuel, GaugeCircle, IndianRupee, CalendarDays, Car, Bike, Check, ShieldAlert, Receipt } from 'lucide-react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { SwipeToAdd } from '@/components/ui/swipe-to-add';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FuelLog, VehicleRate } from '@/types/modules';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { storageService } from '@/lib/storage';
import { Expense } from '@/types/expense';
import { haptics } from '@/lib/haptics';
import { cn, formatCurrency } from '@/lib/utils';
import { toast } from '@/lib/toast';
import { format } from 'date-fns';

interface VehicleLogFormProps {
  onSuccess: () => void;
  trigger?: React.ReactNode;
  editLog?: FuelLog;
  defaultVehicleId?: string;
  onAddExpense?: (expense: Expense) => void;
}

const INDIAN_STATIONS = [
  { id: 'IndianOil', name: 'IndianOil', short: 'IOCL', color: 'border-orange-500/30 text-orange-500 bg-orange-500/5' },
  { id: 'Bharat Petroleum', name: 'Bharat Petroleum', short: 'BPCL', color: 'border-yellow-500/30 text-yellow-500 bg-yellow-500/5' },
  { id: 'Hindustan Petroleum', name: 'Hindustan Petroleum', short: 'HPCL', color: 'border-blue-500/30 text-blue-500 bg-blue-500/5' },
  { id: 'Jio-bp', name: 'Jio-bp', short: 'Jio-bp', color: 'border-emerald-500/30 text-emerald-500 bg-emerald-500/5' },
  { id: 'Nayara Energy', name: 'Nayara Energy', short: 'Nayara', color: 'border-sky-500/30 text-sky-500 bg-sky-500/5' },
  { id: 'Shell', name: 'Shell', short: 'Shell', color: 'border-amber-500/30 text-amber-500 bg-amber-500/5' },
  { id: 'Reliance', name: 'Reliance', short: 'Reliance', color: 'border-indigo-500/30 text-indigo-500 bg-indigo-500/5' },
];

export function VehicleLogForm({ onSuccess, trigger, editLog, defaultVehicleId, onAddExpense, open: externalOpen, onOpenChange }: VehicleLogFormProps & { open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;
  const isMobile = useIsMobile();
  
  const [vehicles] = useState<VehicleRate[]>(() => mileageService.getVehicles());
  const [activeVehId, setActiveVehId] = useState(editLog?.vehicleId || defaultVehicleId || vehicles[0]?.id || '');
  
  const [odometer, setOdometer] = useState(editLog?.odometer.toString() || '');
  const [liters, setLiters] = useState(editLog?.liters.toString() || '');
  const [price, setPrice] = useState(() => {
    if (editLog) return editLog.pricePerLiter.toString();
    const initialVehId = defaultVehicleId || vehicles[0]?.id || '';
    const v = mileageService.getVehicles().find(veh => veh.id === initialVehId);
    return v?.defaultFuelPrice?.toString() || '';
  });
  const [totalCost, setTotalCost] = useState(editLog ? (editLog.totalCost || (editLog.liters * editLog.pricePerLiter)).toString() : '');
  const [isFullTank, setIsFullTank] = useState(editLog?.isFullTank ?? true);
  const [station, setStation] = useState(editLog?.station || 'IndianOil');
  const [date, setDate] = useState(editLog?.date || format(new Date(), 'yyyy-MM-dd'));
  const [missedPreviousRefill, setMissedPreviousRefill] = useState(editLog?.missedPreviousRefill ?? false);
  const [addAsExpense, setAddAsExpense] = useState(editLog?.isExpenseAdded ?? true);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const [vehicleLogs, setVehicleLogs] = useState<FuelLog[]>([]);

  useEffect(() => {
    if (activeVehId && open) {
      setVehicleLogs(fuelService.getLogs().filter(l => l.vehicleId === activeVehId));
    }
  }, [activeVehId, open]);

  const previousLog = useMemo(() => {
    if (!activeVehId) return null;
    const sortedLogs = [...vehicleLogs].sort((a, b) => b.odometer - a.odometer);
    if (editLog) {
      return sortedLogs.find(l => l.odometer < editLog.odometer && l.id !== editLog.id) || null;
    } else {
      return sortedLogs[0] || null;
    }
  }, [vehicleLogs, activeVehId, editLog]);

  const avgDistance = useMemo(() => {
    const validDistances = vehicleLogs
      .map(l => l.distanceSinceLast)
      .filter((d): d is number => typeof d === 'number' && d > 0);
    if (validDistances.length === 0) {
      const vehicle = vehicles.find(v => v.id === activeVehId);
      return vehicle?.icon === 'bike' ? 250 : 500;
    }
    return validDistances.reduce((a, b) => a + b, 0) / validDistances.length;
  }, [vehicleLogs, activeVehId, vehicles]);

  const gap = useMemo(() => {
    const currentOdoNum = Number(odometer);
    if (!previousLog || isNaN(currentOdoNum)) return 0;
    return currentOdoNum - previousLog.odometer;
  }, [previousLog, odometer]);

  const isGapUnusuallyLarge = useMemo(() => {
    return previousLog && gap > avgDistance * 1.7;
  }, [previousLog, gap, avgDistance]);

  // Update state when editLog changes
  useEffect(() => {
    if (editLog) {
      setActiveVehId(editLog.vehicleId);
      setOdometer(editLog.odometer.toString());
      setLiters(editLog.liters.toString());
      setPrice(editLog.pricePerLiter.toString());
      setTotalCost(editLog.totalCost ? editLog.totalCost.toString() : (editLog.liters * editLog.pricePerLiter).toString());
      setIsFullTank(editLog.isFullTank);
      setStation(editLog.station || 'IndianOil');
      setDate(editLog.date);
      setMissedPreviousRefill(editLog.missedPreviousRefill ?? false);
      setAddAsExpense(editLog.isExpenseAdded ?? true);
    }
  }, [editLog]);

  const handleLitersChange = (val: string) => {
    setLiters(val);
    if (!val) {
      setTotalCost('');
      return;
    }
    const l = parseFloat(val);
    const p = parseFloat(price);
    const tc = parseFloat(totalCost);

    if (!isNaN(l) && l > 0) {
      if (!isNaN(p) && p > 0) {
        setTotalCost((l * p).toFixed(2));
      } else if (!isNaN(tc) && tc > 0) {
        setPrice((tc / l).toFixed(2));
      }
    }
  };

  const handlePriceChange = (val: string) => {
    setPrice(val);
    if (!val) {
      setTotalCost('');
      return;
    }
    const p = parseFloat(val);
    const l = parseFloat(liters);
    const tc = parseFloat(totalCost);

    if (!isNaN(p) && p > 0) {
      if (!isNaN(l) && l > 0) {
        setTotalCost((l * p).toFixed(2));
      } else if (!isNaN(tc) && tc > 0) {
        setLiters((tc / p).toFixed(2));
      }
    }
  };

  const handleTotalCostChange = (val: string) => {
    setTotalCost(val);
    if (!val) {
      setLiters('');
      return;
    }
    const tc = parseFloat(val);
    const p = parseFloat(price);
    const l = parseFloat(liters);

    if (!isNaN(tc) && tc > 0) {
      if (!isNaN(p) && p > 0) {
        setLiters((tc / p).toFixed(2));
      } else if (!isNaN(l) && l > 0) {
        setPrice((tc / l).toFixed(2));
      }
    }
  };

  const handleSave = async () => {
    if (!odometer || !liters || !price || !totalCost) {
      toast.error('Please fill in all fields');
      return;
    }

    if (isSubmitting || success) return;
    setIsSubmitting(true);
    
    // Simulate delay
    await new Promise(r => setTimeout(r, 600));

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
      expenseId: editLog?.expenseId,
      isExpenseAdded: addAsExpense,
      createdAt: editLog?.createdAt || new Date().toISOString()
    };

    if (addAsExpense) {
      const activeVehicle = vehicles.find(v => v.id === activeVehId);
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

      if (editLog?.expenseId) {
        storageService.updateExpense(expenseObj);
      } else {
        storageService.addExpense(expenseObj);
      }

      if (onAddExpense) {
        onAddExpense(expenseObj);
      }
    } else if (editLog?.expenseId && !addAsExpense) {
      storageService.deleteExpense(editLog.expenseId);
      log.expenseId = undefined;
    }

    if (editLog) {
      fuelService.updateLog(log);
    } else {
      fuelService.addLog(log);
    }

    setSuccess(true);
    haptics.success();
    toast.success(
      editLog 
        ? 'Fuel log updated!' 
        : addAsExpense 
          ? 'Fuel log saved & added to Expenses!' 
          : 'Fuel log saved!'
    );

    setTimeout(() => {
      setSuccess(false);
      setIsSubmitting(false);
      if (!editLog) {
        setOdometer('');
        setLiters('');
        setTotalCost('');
        setDate(format(new Date(), 'yyyy-MM-dd'));
        setIsFullTank(true);
        setStation('IndianOil');
        setMissedPreviousRefill(false);
        const v = mileageService.getVehicles().find(veh => veh.id === activeVehId);
        setPrice(v?.defaultFuelPrice?.toString() || '');
      } else {
        setOpen(false);
      }
      onSuccess();
    }, 800);
  };

  const overlay = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          
          {isMobile ? (
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.8 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 100) {
                  setOpen(false);
                }
              }}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative w-full z-[9999] rounded-t-3xl border-t border-border/40 overflow-hidden"
              style={{ background: 'hsl(var(--background))', maxHeight: '92dvh', display: 'flex', flexDirection: 'column' }}
            >
              <div className="flex justify-center pt-3 pb-1 shrink-0"><div className="h-1 w-10 rounded-full bg-muted-foreground/30" /></div>
              <div className="relative flex items-center justify-center px-5 py-3 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow">
                    <Fuel className="h-3.5 w-3.5 text-white" />
                  </div>
                  <h2 className="text-sm font-bold">{editLog ? 'Edit Fuel Log' : 'Log Fuel'}</h2>
                </div>
                <button onClick={() => setOpen(false)} className="absolute right-5 h-8 w-8 rounded-xl bg-muted/50 flex items-center justify-center text-muted-foreground"><X className="h-4 w-4" /></button>
              </div>
              <div className="overflow-y-auto flex-1 px-5 pb-10 space-y-6 pt-4">
                 {renderForm()}
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg z-[9999] rounded-2xl border border-border/50 shadow-2xl overflow-hidden"
              style={{ background: 'hsl(var(--background))' }}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border/30">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow"><Fuel className="h-4 w-4 text-white" /></div>
                  <h2 className="font-bold">{editLog ? 'Edit Fuel Record' : 'Log Fuel Fill-up'}</h2>
                </div>
                <button onClick={() => setOpen(false)} className="h-8 w-8 rounded-xl bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
              </div>
              <div className="p-6 space-y-6">
                {renderForm()}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );

  function renderForm() {
    return (
      <div className="space-y-5">
        {/* Vehicle Selection */}
        <div>
          <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3 block ml-1">Select Vehicle</Label>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
            {vehicles.map(v => (
              <button
                key={v.id}
                onClick={() => {
                  setActiveVehId(v.id);
                  haptics.selection();
                  if (!editLog) {
                    if (v.defaultFuelPrice) {
                      const newPrice = v.defaultFuelPrice.toString();
                      setPrice(newPrice);
                      const p = parseFloat(newPrice);
                      const l = parseFloat(liters);
                      const tc = parseFloat(totalCost);
                      if (!isNaN(p) && p > 0) {
                        if (!isNaN(l) && l > 0) {
                          setTotalCost((l * p).toFixed(2));
                        } else if (!isNaN(tc) && tc > 0) {
                          setLiters((tc / p).toFixed(2));
                        }
                      }
                    } else {
                      setPrice('');
                    }
                  }
                }}
                className={cn(
                  "relative flex flex-col items-center gap-2 px-6 py-3 rounded-2xl border transition-all duration-300 min-w-[100px]",
                  activeVehId === v.id ? 'border-primary/30 text-primary' : 'border-border/40 bg-muted/10 text-muted-foreground opacity-60'
                )}
              >
                {activeVehId === v.id && (
                  <motion.div
                    layoutId="active-veh-form-tab"
                    className="absolute inset-0 bg-primary/10 rounded-2xl z-0"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <div className="relative z-10 flex flex-col items-center gap-2">
                  {v.icon === 'car' ? <Car className="h-5 w-5" /> : <Bike className="h-5 w-5" />}
                  <span className="text-[11px] font-bold truncate max-w-[80px]">{v.name}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Odometer */}
        <div className="space-y-3">
          <div>
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
              <GaugeCircle className="h-3 w-3" /> Odometer Reading
            </Label>
            <Input 
              type="number" value={odometer} onChange={e => setOdometer(e.target.value)} placeholder="Current KM"
              className="h-12 bg-muted/30 border-border/40 text-lg font-mono focus:border-primary/50"
            />
          </div>

          <AnimatePresence>
            {isGapUnusuallyLarge && !missedPreviousRefill && (
              <motion.div 
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                className="p-3.5 rounded-2xl bg-warning/10 border border-warning/30 text-warning space-y-2 overflow-hidden"
              >
                <div className="flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-warning" />
                  <div>
                    <p className="text-xs font-bold">Unusually large distance (+{gap} km)</p>
                    <p className="text-[10px] text-warning/80">
                      That's much higher than your average (+{Math.round(avgDistance)} km) refill interval. Did you forget to log a refill in between?
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMissedPreviousRefill(true);
                    haptics.selection();
                  }}
                  className="w-full py-1.5 rounded-lg bg-warning/20 hover:bg-warning/30 text-[10px] font-bold transition-all uppercase tracking-wider"
                >
                  Yes, I missed logging a refill
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
              <Fuel className="h-3 w-3" /> Liters
            </Label>
            <Input 
              type="number" value={liters} onChange={e => handleLitersChange(e.target.value)} placeholder="0.00"
              className="h-12 bg-muted/30 border-border/40 text-lg font-mono focus:border-primary/50"
            />
          </div>
          <div>
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
              <IndianRupee className="h-3 w-3" /> Price / Liter
            </Label>
            <Input 
              type="number" value={price} onChange={e => handlePriceChange(e.target.value)} placeholder="0.00"
              className="h-12 bg-muted/30 border-border/40 text-lg font-mono focus:border-primary/50"
            />
          </div>
        </div>

        <div>
          <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
            <IndianRupee className="h-3 w-3" /> Total Cost
          </Label>
          <Input 
            type="number" value={totalCost} onChange={e => handleTotalCostChange(e.target.value)} placeholder="0.00"
            className="h-12 bg-muted/30 border-border/40 text-lg font-mono focus:border-primary/50 text-primary font-bold"
          />
        </div>

        {/* Fuel Station Selector */}
        <div>
          <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5 ml-1">
            <Fuel className="h-3 w-3 text-primary" /> Fuel Station
          </Label>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
            {INDIAN_STATIONS.map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => { setStation(s.id); haptics.selection(); }}
                className={cn(
                  "relative px-4 py-2 rounded-xl border text-[11px] font-bold transition-all shrink-0 tracking-tight",
                  station === s.id 
                    ? `border-primary/40 bg-primary/10 text-primary shadow-sm` 
                    : 'border-border/40 bg-muted/10 text-muted-foreground hover:border-border/80'
                )}
              >
                {station === s.id && (
                  <motion.div
                    layoutId="active-station-pill"
                    className="absolute inset-0 bg-primary/10 rounded-xl z-0"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                  />
                )}
                <span className="relative z-10">{s.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
              <CalendarDays className="h-3 w-3" /> Date
            </Label>
            <Input 
              type="date" value={date} onChange={e => setDate(e.target.value)}
              className="h-12 bg-muted/30 border-border/40 text-sm focus:border-primary/50"
            />
          </div>
          <div className="flex flex-col justify-end">
            <button
              onClick={() => setIsFullTank(!isFullTank)}
              className={cn(
                "h-12 rounded-xl border text-xs font-bold transition-all",
                isFullTank ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-muted/10 border-border/40 text-muted-foreground'
              )}
            >
              {isFullTank ? '✓ Full Tank' : 'Partial Tank'}
            </button>
          </div>
        </div>

        <div className={cn(
          "flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-300",
          missedPreviousRefill 
            ? "bg-warning/5 border-warning/30 text-warning" 
            : "bg-muted/10 border-border/40 text-muted-foreground/80"
        )}>
          <div className="space-y-0.5 pr-2">
            <Label className={cn(
              "text-xs font-bold flex items-center gap-1.5",
              missedPreviousRefill ? "text-warning" : "text-foreground"
            )}>
              Missed previous refill
            </Label>
            <p className="text-[10px] opacity-75">
              Exclude this entry from fuel economy calculations to keep charts clean.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMissedPreviousRefill(!missedPreviousRefill);
              haptics.selection();
            }}
            className={cn(
              "h-8 px-3 rounded-xl border text-[10px] font-black uppercase transition-all shrink-0 tracking-wider shadow-sm",
              missedPreviousRefill 
                ? "bg-warning/20 border-warning/30 text-warning" 
                : "bg-muted/30 border-border/40 text-muted-foreground hover:border-border/80 hover:text-foreground"
            )}
          >
            {missedPreviousRefill ? 'Yes, Missed' : 'No'}
          </button>
        </div>

        {/* Add as Expense Toggle Card */}
        <div className={cn(
          "flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-300",
          addAsExpense 
            ? "bg-primary/10 border-primary/30 text-foreground" 
            : "bg-muted/10 border-border/40 text-muted-foreground/80"
        )}>
          <div className="space-y-0.5 pr-2">
            <Label className="text-xs font-bold flex items-center gap-1.5 cursor-pointer" onClick={() => { setAddAsExpense(!addAsExpense); haptics.selection(); }}>
              <Receipt className="h-3.5 w-3.5 text-primary" />
              <span>Add as Expense</span>
              {totalCost && Number(totalCost) > 0 && (
                <span className="text-[10px] font-mono font-bold text-primary">
                  ({formatCurrency(Number(totalCost))})
                </span>
              )}
            </Label>
            <p className="text-[10px] opacity-75">
              Automatically record this fuel fill-up as a pending expense for easy tracking
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAddAsExpense(!addAsExpense);
              haptics.selection();
            }}
            className={cn(
              "h-8 px-3 rounded-xl border text-[10px] font-black uppercase transition-all shrink-0 tracking-wider shadow-sm",
              addAsExpense 
                ? "bg-primary text-primary-foreground border-primary" 
                : "bg-muted/30 border-border/40 text-muted-foreground hover:border-border/80 hover:text-foreground"
            )}
          >
            {addAsExpense ? '✓ Yes' : 'No'}
          </button>
        </div>

        <div className="pt-4 border-t border-border/30 mt-2">
          <div className="flex justify-between items-center mb-6 px-1">
            <span className="text-sm font-semibold opacity-70">Summary Cost</span>
            <span className="text-2xl font-black font-mono text-primary">
              {formatCurrency(Number(totalCost || 0))}
            </span>
          </div>
          <SwipeToAdd 
            onConfirm={handleSave} 
            isSubmitting={isSubmitting} 
            success={success} 
            label={editLog ? "Swipe to Update Record" : "Swipe to Log Fuel"}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <div onClick={() => setOpen(true)} className="contents">{trigger}</div>
      {createPortal(overlay, document.body)}
    </>
  );
}
