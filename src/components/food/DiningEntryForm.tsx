import { useState, useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { Plus, MapPin, ArrowRight, ArrowLeft, Check, Camera, Loader2 } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { DiningExperience, Dish, PriceRange } from '@/types/food';
import { foodService } from '@/lib/food-service';
import { storageService } from '@/lib/storage';
import { settingsService } from '@/lib/settings';
import { Switch } from '@/components/ui/switch';
import { ocrService } from '@/lib/ocr-service';
import { Capacitor } from '@capacitor/core';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { DishEditor } from './DishEditor';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { LocationPicker } from './LocationPicker';
import { BuxLoading } from '@/components/brand/BuxLoading';
import {
  FullScreenSheet,
  ChipRow,
  RatingInput,
  FormField,
  MobileInput,
  EmptyState,
} from '@/components/ui/m';

const experienceSchema = z.object({
  restaurantName: z.string().min(1, 'Restaurant name is required'),
  visitDate: z.string().optional().nullable(),
  cuisine: z.string().optional(),
  priceRange: z.enum(['budget', 'mid', 'premium', 'luxury']).optional(),
  address: z.string().optional(),
});

type FormData = z.infer<typeof experienceSchema>;

export interface DiningEntryFormPrefill {
  restaurantName?: string;
  visitDate?: string;
  priceRange?: PriceRange;
  disableExpenseSync?: boolean;
}

export interface DiningEntryFormProps {
  onSubmit?: (experience: DiningExperience) => void;
  initialData?: DiningExperience;
  prefill?: DiningEntryFormPrefill;
  isEdit?: boolean;
  onClose?: () => void;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const PRICE_RANGES: { value: PriceRange; label: string }[] = [
  { value: 'budget', label: '₹' },
  { value: 'mid', label: '₹₹' },
  { value: 'premium', label: '₹₹₹' },
  { value: 'luxury', label: '₹₹₹₹' },
];

const CUISINE_CHIPS = [
  'Indian', 'Italian', 'Japanese', 'Chinese', 'Cafe', 'Mexican', 'Thai', 'Desserts',
];

export function DiningEntryForm({
  onSubmit,
  initialData,
  prefill,
  isEdit = false,
  onClose,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: DiningEntryFormProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (onOpenChange) onOpenChange(val);
    else setInternalOpen(val);
    if (!val) onClose?.();
  };

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dishes, setDishes] = useState<Dish[]>(initialData?.dishes || []);
  const [expandedDishId, setExpandedDishId] = useState<string | null>(
    initialData?.dishes?.[0]?.id || null
  );
  const [overallRating, setOverallRating] = useState<number>(
    initialData?.overallRating || 4
  );
  const [alsoLogExpense, setAlsoLogExpense] = useState(false);
  const [expenseTotalStr, setExpenseTotalStr] = useState(() => {
    const dishSum = (initialData?.dishes || []).reduce((s, d) => s + (d.price || 0), 0);
    return dishSum > 0 ? String(Math.round(dishSum)) : '';
  });
  const [overallNotes, setOverallNotes] = useState<string>(
    initialData?.overallNotes || ''
  );
  const [resolvedCoords, setResolvedCoords] = useState<{ lat?: number; lng?: number }>({
    lat: initialData?.location?.lat,
    lng: initialData?.location?.lng,
  });
  const [mapOpen, setMapOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isScanningBill, setIsScanningBill] = useState(false);
  const billInputRef = useRef<HTMLInputElement>(null);

  const {
    setValue,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      restaurantName: initialData?.restaurantName || '',
      visitDate: initialData?.visitDate
        ? format(new Date(initialData.visitDate), 'yyyy-MM-dd')
        : format(new Date(), 'yyyy-MM-dd'),
      cuisine: initialData?.cuisine || '',
      priceRange: initialData?.priceRange || 'mid',
      address: initialData?.location?.address || '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      if (initialData) {
        setDishes(initialData.dishes || []);
        setOverallRating(initialData.overallRating || 4);
        setOverallNotes(initialData.overallNotes || '');
        setResolvedCoords({
          lat: initialData.location?.lat,
          lng: initialData.location?.lng,
        });
        reset({
          restaurantName: initialData.restaurantName,
          visitDate: initialData.visitDate
            ? format(new Date(initialData.visitDate), 'yyyy-MM-dd')
            : '',
          cuisine: initialData.cuisine || '',
          priceRange: initialData.priceRange || 'mid',
          address: initialData.location?.address || '',
        });
      } else {
        setDishes([]);
        setExpandedDishId(null);
        setOverallRating(4);
        setOverallNotes('');
        setResolvedCoords({});
        setAlsoLogExpense(false);
        reset({
          restaurantName: prefill?.restaurantName || '',
          visitDate: prefill?.visitDate || format(new Date(), 'yyyy-MM-dd'),
          cuisine: '',
          priceRange: prefill?.priceRange || 'mid',
          address: '',
        });
      }
    }
  }, [isOpen, initialData, prefill, reset]);

  const restaurantName = watch('restaurantName');
  const cuisineValue = watch('cuisine');
  const priceRange = watch('priceRange') || 'mid';
  const address = watch('address');
  const visitDate = watch('visitDate');

  const suggestions = useMemo(() => {
    if (!restaurantName || isEdit) return [];
    return foodService
      .getUniqueRestaurants()
      .filter(
        (r) =>
          r.restaurantName.toLowerCase().includes(restaurantName.toLowerCase()) &&
          r.restaurantName.toLowerCase() !== restaurantName.toLowerCase()
      )
      .slice(0, 3);
  }, [restaurantName, isEdit]);

  const addDish = () => {
    const newDish: Dish = {
      id: crypto.randomUUID(),
      name: '',
      status: 'liked',
      notes: '',
      images: [],
    };
    setDishes((prev) => [...prev, newDish]);
    setExpandedDishId(newDish.id);
    haptics.medium();
  };

  const onFormSubmit = (data: FormData) => {
    if (isProcessing) return;
    setIsProcessing(true);

    const exp: DiningExperience = {
      id: initialData?.id || crypto.randomUUID(),
      restaurantName: data.restaurantName.trim(),
      visitDate: data.visitDate || null,
      cuisine: data.cuisine?.trim() || undefined,
      priceRange: data.priceRange || 'mid',
      location: data.address?.trim()
        ? {
            address: data.address.trim(),
            lat: resolvedCoords.lat,
            lng: resolvedCoords.lng,
          }
        : undefined,
      dishes: dishes.filter((d) => d.name.trim() !== ''),
      overallRating,
      overallNotes: overallNotes.trim() || undefined,
      createdAt: initialData?.createdAt || new Date().toISOString(),
    };

    if (isEdit && initialData) {
      foodService.updateExperience(exp);
    } else {
      foodService.addExperience(exp);
      const parsedTotal = parseFloat(expenseTotalStr);
      if (alsoLogExpense && Number.isFinite(parsedTotal) && parsedTotal > 0) {
        const currency = settingsService.get().currency || 'INR';
        const nowIso = new Date().toISOString();
        storageService.addExpense({
          id: crypto.randomUUID(),
          date: exp.visitDate ? new Date(exp.visitDate).toISOString() : nowIso,
          vendor: exp.restaurantName,
          category: 'food',
          amount: parsedTotal,
          currency,
          description: `Dining visit${exp.dishes.length > 0 ? ` · ${exp.dishes.length} dishes` : ''}`,
          status: 'pending',
          isReimbursement: false,
          type: 'debit',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        window.dispatchEvent(new Event('storage-hydrated'));
      }
    }
    onSubmit?.(exp);
    haptics.success();
    toast.success(isEdit ? 'Visit updated' : 'Dining visit saved');
    setIsProcessing(false);
    setIsOpen(false);
  };

  const processBillImage = async (base64Image: string, preExtractedText?: string) => {
    setIsScanningBill(true);
    haptics.medium();
    try {
      const parsed = preExtractedText && preExtractedText.trim().length > 0
        ? ocrService.parseRestaurantReceipt(preExtractedText)
        : await ocrService.scanRestaurantReceipt(base64Image);
      setValue('restaurantName', parsed.restaurantName, { shouldValidate: true });
      if (parsed.visitDate) setValue('visitDate', parsed.visitDate);
      if (parsed.cuisine) setValue('cuisine', parsed.cuisine);
      if (parsed.priceRange) setValue('priceRange', parsed.priceRange);
      if (parsed.address) setValue('address', parsed.address);

      if (parsed.dishes.length > 0) {
        const mappedDishes: Dish[] = parsed.dishes.map((d) => ({
          id: crypto.randomUUID(),
          name: d.name,
          status: 'liked',
          notes: d.qty > 1 ? `Qty ${d.qty} × ${d.unitPrice}` : '',
          price: d.price,
          images: [],
        }));
        setDishes(mappedDishes);
        setExpandedDishId(mappedDishes[0].id);
        toast.success(`Detected ${mappedDishes.length} ${mappedDishes.length === 1 ? 'dish' : 'dishes'} from ${parsed.restaurantName}`);
      } else {
        toast.info(`Scanned ${parsed.restaurantName}. No line-item dishes detected — add them in Step 2.`);
      }

      if (parsed.totalAmount && !overallNotes.trim()) {
        const taxPart = parsed.taxAmount ? ` (Tax: ${parsed.taxAmount})` : '';
        setOverallNotes(`Bill Total: ${parsed.totalAmount}${taxPart}`);
      }
      haptics.success();
    } catch (err) {
      console.error('Bill scan failed:', err);
      toast.error('Could not read bill clearly. Try a sharper photo.');
    } finally {
      setIsScanningBill(false);
    }
  };

  const handleScanBillClick = async () => {
    if (isScanningBill) return;
    if (Capacitor.isNativePlatform()) {
      try {
        const scanned = await ocrService.scanDocumentNative();
        if (scanned?.cancelled) return;
        if (scanned?.dataUrl) {
          await processBillImage(scanned.dataUrl, scanned.text);
          return;
        }
        const photo = await CapacitorCamera.getPhoto({
          quality: 90,
          allowEditing: false,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Prompt,
        });
        if (photo.dataUrl) {
          await processBillImage(photo.dataUrl);
        }
      } catch (err: any) {
        setIsScanningBill(false);
        if (!String(err?.message || '').toLowerCase().includes('cancel')) {
          toast.error('Camera unavailable');
        }
      }
      return;
    }
    billInputRef.current?.click();
  };

  const handleBillFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processBillImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <input
        ref={billInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleBillFileChange}
        className="hidden"
      />
      {trigger && (
        <div
          onClick={() => {
            haptics.light();
            setIsOpen(true);
          }}
        >
          {trigger}
        </div>
      )}

      <FullScreenSheet
        open={isOpen}
        onOpenChange={setIsOpen}
        title={isEdit ? 'Edit visit' : 'Log dining visit'}
        subtitle={`Step ${step} of 3 · ${
          step === 1 ? 'Restaurant' : step === 2 ? 'Dishes' : 'Review'
        }`}
        headerRight={
          !isEdit ? (
            <button
              type="button"
              onClick={handleScanBillClick}
              disabled={isScanningBill}
              className="min-h-[44px] px-4 rounded-full bg-primary-container text-primary-on-container type-label font-semibold flex items-center gap-1.5 press-scale disabled:opacity-60"
            >
              {isScanningBill ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              <span>{isScanningBill ? 'Scanning…' : 'Scan Bill'}</span>
            </button>
          ) : undefined
        }
        footer={
          <div className="flex items-center gap-2.5">
            {step > 1 && (
              <button
                type="button"
                aria-label="Previous step"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="h-12 w-12 shrink-0 rounded-tile bg-surface-2 flex items-center justify-center text-foreground"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !restaurantName.trim()) {
                    toast.error('Enter restaurant name');
                    return;
                  }
                  haptics.selection();
                  setStep((s) => (s === 1 ? 2 : 3));
                }}
                className="flex-1 min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleSubmit(onFormSubmit)}
                className="flex-1 min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2 shadow-glow"
              >
                <Check className="h-5 w-5" />
                <span>{isEdit ? 'Update visit' : 'Save visit'}</span>
              </button>
            )}
          </div>
        }
      >
        {isScanningBill && (
          <BuxLoading variant="inline" status="Scanning bill for dishes & total…" className="mb-4" />
        )}
        {step === 1 && (
          <div className="space-y-5 pt-1">
            <FormField
              label="Restaurant"
              htmlFor="dining-rest"
              required
              error={errors.restaurantName?.message}
            >
              <MobileInput
                id="dining-rest"
                value={restaurantName}
                onChange={(e) => setValue('restaurantName', e.target.value, { shouldValidate: true })}
                placeholder="e.g. Third Wave, Burma Burma"
              />
            </FormField>

            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s.restaurantName}
                    type="button"
                    onClick={() => {
                      setValue('restaurantName', s.restaurantName, { shouldValidate: true });
                      if (s.cuisine) setValue('cuisine', s.cuisine);
                      if (s.priceRange) setValue('priceRange', s.priceRange as PriceRange);
                      if (s.location?.address) setValue('address', s.location.address);
                      if (s.location?.lat && s.location?.lng) {
                        setResolvedCoords({ lat: s.location.lat, lng: s.location.lng });
                      }
                    }}
                    className="px-3 py-1.5 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold"
                  >
                    {s.restaurantName}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <span className="type-label text-muted-foreground px-1">Cuisine</span>
              <ChipRow
                value={cuisineValue || ''}
                onChange={(v) => setValue('cuisine', v)}
                options={CUISINE_CHIPS.map((c) => ({ value: c, label: c }))}
              />
              <MobileInput
                value={cuisineValue || ''}
                onChange={(e) => setValue('cuisine', e.target.value)}
                placeholder="Or type custom cuisine…"
                className="mt-2"
              />
            </div>

            <div className="space-y-1.5">
              <span className="type-label text-muted-foreground px-1">Price range</span>
              <ChipRow<PriceRange>
                value={priceRange}
                onChange={(v) => setValue('priceRange', v as PriceRange)}
                options={PRICE_RANGES}
              />
            </div>

            <FormField label="Visit date" htmlFor="dining-date">
              <MobileInput
                id="dining-date"
                type="date"
                value={visitDate || ''}
                onChange={(e) => setValue('visitDate', e.target.value)}
              />
            </FormField>

            <div className="space-y-1.5">
              <span className="type-label text-muted-foreground px-1">Location</span>
              <div className="flex gap-2">
                <MobileInput
                  value={address || ''}
                  onChange={(e) => setValue('address', e.target.value)}
                  placeholder="Area or address"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  aria-label="Pick on map"
                  className="h-12 w-12 shrink-0 rounded-input bg-primary-container text-primary-on-container flex items-center justify-center"
                >
                  <MapPin className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 pt-1">
            <div className="flex items-center justify-between">
              <span className="type-title-s text-foreground">
                Dishes ({dishes.length})
              </span>
              <button
                type="button"
                onClick={addDish}
                className="min-h-[40px] px-4 rounded-full bg-primary-container text-primary-on-container type-label font-semibold flex items-center gap-1"
              >
                <Plus className="h-4 w-4" />
                <span>Add dish</span>
              </button>
            </div>

            {dishes.length === 0 ? (
              <EmptyState
                icon={Plus}
                mascot
                message="Add dishes you tried with photos and ratings (optional)."
                ctaLabel="Add first dish"
                onCta={addDish}
              />
            ) : (
              <div className="space-y-3">
                {dishes.map((dish, idx) => (
                  <DishEditor
                    key={dish.id}
                    dish={dish}
                    isExpanded={expandedDishId === dish.id}
                    onToggle={() =>
                      setExpandedDishId((id) => (id === dish.id ? null : dish.id))
                    }
                    onChange={(updated) =>
                      setDishes((prev) => prev.map((d, i) => (i === idx ? updated : d)))
                    }
                    onRemove={() =>
                      setDishes((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5 pt-1">
            <RatingInput
              label="Overall rating"
              value={overallRating}
              onChange={setOverallRating}
            />
            <FormField label="Overall notes & review" htmlFor="dining-notes">
              <Textarea
                id="dining-notes"
                value={overallNotes}
                onChange={(e) => setOverallNotes(e.target.value)}
                placeholder="Ambience, service, highlights…"
                className="min-h-[120px] rounded-input bg-surface-2 border-transparent"
              />
            </FormField>

            {!isEdit && !prefill?.disableExpenseSync && (
              <div className="rounded-card bg-surface-2 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="type-label font-semibold text-foreground">
                      Also log as Expense
                    </p>
                    <p className="type-micro text-muted-foreground">
                      Adds this visit to your Food spending ledger
                    </p>
                  </div>
                  <Switch
                    checked={alsoLogExpense}
                    onCheckedChange={(checked) => {
                      haptics.selection();
                      setAlsoLogExpense(checked);
                      if (checked && !expenseTotalStr) {
                        const dishSum = dishes.reduce((s, d) => s + (d.price || 0), 0);
                        if (dishSum > 0) setExpenseTotalStr(String(Math.round(dishSum)));
                      }
                    }}
                  />
                </div>
                {alsoLogExpense && (
                  <FormField label="Bill total" htmlFor="dining-expense-total">
                    <MobileInput
                      id="dining-expense-total"
                      type="number"
                      inputMode="decimal"
                      value={expenseTotalStr}
                      onChange={(e) => setExpenseTotalStr(e.target.value)}
                      placeholder="Enter amount (e.g. 1250)"
                    />
                  </FormField>
                )}
              </div>
            )}
          </div>
        )}
      </FullScreenSheet>

      <FullScreenSheet
        open={mapOpen}
        onOpenChange={setMapOpen}
        navigationStyle="back"
        title="Pick location"
        footer={
          <button
            type="button"
            onClick={() => setMapOpen(false)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Confirm location
          </button>
        }
      >
        <LocationPicker
          address={address || ''}
          onChangeAddress={(a) => setValue('address', a)}
          lat={resolvedCoords.lat}
          lng={resolvedCoords.lng}
          onChangeCoords={setResolvedCoords}
        />
      </FullScreenSheet>
    </>
  );
}
