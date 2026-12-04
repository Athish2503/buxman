import { useState, useEffect } from 'react';
import { Car, Bike, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { VehicleRate } from '@/types/modules';
import { mileageService } from '@/lib/modules-storage';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { Sheet, ChipRow, FormField, MobileInput } from '@/components/ui/m';

interface VehicleFormProps {
  onSuccess: () => void;
  trigger?: React.ReactNode;
  editVehicle?: VehicleRate;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function VehicleForm({
  onSuccess,
  trigger,
  editVehicle,
  open: externalOpen,
  onOpenChange,
}: VehicleFormProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [ratePerKm, setRatePerKm] = useState('');
  const [icon, setIcon] = useState<'car' | 'bike'>('car');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [fuelType, setFuelType] = useState<VehicleRate['fuelType']>('petrol');
  const [licensePlate, setLicensePlate] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [serviceInterval, setServiceInterval] = useState('');
  const [lastServiceOdo, setLastServiceOdo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setStep(1);
    if (editVehicle) {
      setName(editVehicle.name);
      setIcon(editVehicle.icon);
      setRatePerKm(editVehicle.ratePerKm?.toString() || '');
      setDefaultPrice(editVehicle.defaultFuelPrice?.toString() || '');
      setFuelType(editVehicle.fuelType || 'petrol');
      setLicensePlate(editVehicle.licensePlate || '');
      setInsuranceExpiry(editVehicle.insuranceExpiry || '');
      setServiceInterval(editVehicle.serviceInterval?.toString() || '');
      setLastServiceOdo(editVehicle.lastServiceOdo?.toString() || '');
    } else {
      setName('');
      setIcon('car');
      setRatePerKm('');
      setDefaultPrice('');
      setFuelType('petrol');
      setLicensePlate('');
      setInsuranceExpiry('');
      setServiceInterval('');
      setLastServiceOdo('');
    }
  }, [editVehicle, open]);

  const handleSave = () => {
    if (!name.trim()) {
      toast.error('Vehicle name is required');
      setStep(1);
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);

    const vehicle: VehicleRate = {
      id: editVehicle?.id || crypto.randomUUID(),
      name: name.trim(),
      icon,
      defaultFuelPrice: Number(defaultPrice) || undefined,
      ratePerKm: Number(ratePerKm) || (icon === 'car' ? 12 : 6),
      fuelType,
      licensePlate: licensePlate.trim() || undefined,
      insuranceExpiry: insuranceExpiry || undefined,
      serviceInterval: Number(serviceInterval) || undefined,
      lastServiceOdo: Number(lastServiceOdo) || undefined,
    };

    const vehicles = mileageService.getVehicles();
    const updated = editVehicle
      ? vehicles.map((v) => (v.id === editVehicle.id ? vehicle : v))
      : [...vehicles, vehicle];

    mileageService.saveVehicles(updated);
    haptics.success();
    toast.success(editVehicle ? 'Vehicle updated' : 'Vehicle added');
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

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={editVehicle ? 'Edit vehicle' : 'Add vehicle'}
        subtitle={step === 1 ? 'Step 1 of 2 · Basics' : 'Step 2 of 2 · Specs & service'}
        footer={
          step === 1 ? (
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) {
                  toast.error('Enter a vehicle name');
                  return;
                }
                haptics.selection();
                setStep(2);
              }}
              className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2"
            >
              <span>Next: Specs</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Back"
                className="h-12 w-12 shrink-0 rounded-tile bg-surface-2 flex items-center justify-center text-foreground"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSave}
                className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2"
              >
                <Check className="h-4 w-4" />
                <span>{editVehicle ? 'Save vehicle' : 'Add to Garage'}</span>
              </button>
            </div>
          )
        }
      >
        {step === 1 ? (
          <div className="space-y-4 pb-2">
            <FormField label="Vehicle name" htmlFor="veh-name" required>
              <MobileInput
                id="veh-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Honda City, Royal Enfield"
                autoFocus
              />
            </FormField>

            <div className="space-y-1.5">
              <span className="type-label text-muted-foreground px-1">Type</span>
              <ChipRow<'car' | 'bike'>
                value={icon}
                onChange={setIcon}
                options={[
                  { value: 'car', label: 'Car', icon: Car, tintColor: '#657FAD' },
                  { value: 'bike', label: 'Bike / Scooter', icon: Bike, tintColor: '#5659E8' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <span className="type-label text-muted-foreground px-1">Fuel type</span>
              <ChipRow
                value={fuelType || 'petrol'}
                onChange={(v) => setFuelType(v as VehicleRate['fuelType'])}
                options={[
                  { value: 'petrol', label: 'Petrol' },
                  { value: 'diesel', label: 'Diesel' },
                  { value: 'cng', label: 'CNG' },
                  { value: 'electric', label: 'Electric' },
                ]}
              />
            </div>

            <FormField label="License plate (optional)" htmlFor="veh-plate">
              <MobileInput
                id="veh-plate"
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                placeholder="MH 12 AB 1234"
                className="font-mono uppercase"
              />
            </FormField>
          </div>
        ) : (
          <div className="space-y-4 pb-2">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Mileage rate (₹/km)" htmlFor="veh-rate">
                <MobileInput
                  id="veh-rate"
                  type="number"
                  inputMode="decimal"
                  value={ratePerKm}
                  onChange={(e) => setRatePerKm(e.target.value)}
                  placeholder={icon === 'car' ? '12' : '6'}
                  className="font-mono"
                />
              </FormField>
              <FormField label="Default fuel ₹/L" htmlFor="veh-price">
                <MobileInput
                  id="veh-price"
                  type="number"
                  inputMode="decimal"
                  value={defaultPrice}
                  onChange={(e) => setDefaultPrice(e.target.value)}
                  placeholder="104.5"
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Service interval (km)" htmlFor="veh-svc-int">
                <MobileInput
                  id="veh-svc-int"
                  type="number"
                  inputMode="numeric"
                  value={serviceInterval}
                  onChange={(e) => setServiceInterval(e.target.value)}
                  placeholder="5000"
                  className="font-mono"
                />
              </FormField>
              <FormField label="Last service odo" htmlFor="veh-svc-odo">
                <MobileInput
                  id="veh-svc-odo"
                  type="number"
                  inputMode="numeric"
                  value={lastServiceOdo}
                  onChange={(e) => setLastServiceOdo(e.target.value)}
                  placeholder="15000"
                  className="font-mono"
                />
              </FormField>
            </div>

            <FormField label="Insurance expiry" htmlFor="veh-ins">
              <MobileInput
                id="veh-ins"
                type="date"
                value={insuranceExpiry}
                onChange={(e) => setInsuranceExpiry(e.target.value)}
              />
            </FormField>
          </div>
        )}
      </Sheet>
    </>
  );
}
