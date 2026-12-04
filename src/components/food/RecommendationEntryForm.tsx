import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Check, MapPin } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { DiningRecommendation, PriceRange } from '@/types/food';
import { foodService } from '@/lib/food-service';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { LocationPicker } from './LocationPicker';
import { Sheet, FullScreenSheet, ChipRow, FormField, MobileInput } from '@/components/ui/m';

const recommendationSchema = z.object({
  restaurantName: z.string().min(1, 'Restaurant name is required'),
  cuisine: z.string().optional(),
  priceRange: z.enum(['budget', 'mid', 'premium', 'luxury']).optional(),
  address: z.string().optional(),
  recommendedBy: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof recommendationSchema>;

export interface RecommendationEntryFormProps {
  onSubmit?: (recommendation: DiningRecommendation) => void;
  initialData?: DiningRecommendation;
  isEdit?: boolean;
  onClose?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const PRICE_RANGES: { value: PriceRange; label: string }[] = [
  { value: 'budget', label: '₹' },
  { value: 'mid', label: '₹₹' },
  { value: 'premium', label: '₹₹₹' },
  { value: 'luxury', label: '₹₹₹₹' },
];

export function RecommendationEntryForm({
  onSubmit,
  initialData,
  isEdit = false,
  onClose,
  open = false,
  onOpenChange,
}: RecommendationEntryFormProps) {
  const [resolvedCoords, setResolvedCoords] = useState<{ lat?: number; lng?: number }>({
    lat: initialData?.location?.lat,
    lng: initialData?.location?.lng,
  });
  const [mapOpen, setMapOpen] = useState(false);

  const {
    setValue,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(recommendationSchema),
    defaultValues: {
      restaurantName: initialData?.restaurantName || '',
      cuisine: initialData?.cuisine || '',
      priceRange: initialData?.priceRange || 'mid',
      address: initialData?.location?.address || '',
      recommendedBy: initialData?.recommendedBy || '',
      notes: initialData?.notes || '',
    },
  });

  useEffect(() => {
    if (open && initialData) {
      reset({
        restaurantName: initialData.restaurantName,
        cuisine: initialData.cuisine || '',
        priceRange: initialData.priceRange || 'mid',
        address: initialData.location?.address || '',
        recommendedBy: initialData.recommendedBy || '',
        notes: initialData.notes || '',
      });
      setResolvedCoords({
        lat: initialData.location?.lat,
        lng: initialData.location?.lng,
      });
    }
  }, [open, initialData, reset]);

  const onFormSubmit = (data: FormData) => {
    const rec: DiningRecommendation = {
      id: initialData?.id || crypto.randomUUID(),
      restaurantName: data.restaurantName.trim(),
      cuisine: data.cuisine?.trim() || undefined,
      priceRange: data.priceRange || 'mid',
      location: data.address?.trim()
        ? {
            address: data.address.trim(),
            lat: resolvedCoords.lat,
            lng: resolvedCoords.lng,
          }
        : undefined,
      recommendedBy: data.recommendedBy?.trim() || undefined,
      notes: data.notes?.trim() || undefined,
      dishes: initialData?.dishes || [],
      createdAt: initialData?.createdAt || new Date().toISOString(),
    };

    if (isEdit && initialData) foodService.updateRecommendation(rec);
    else foodService.addRecommendation(rec);

    onSubmit?.(rec);
    haptics.success();
    toast.success(isEdit ? 'Wishlist updated' : 'Saved to Dining Wishlist');
    onOpenChange?.(false);
    onClose?.();
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(val) => {
          onOpenChange?.(val);
          if (!val) onClose?.();
        }}
        title={isEdit ? 'Edit wishlist spot' : 'Add to Dining Wishlist'}
        snap="75%"
        footer={
          <button
            type="button"
            onClick={handleSubmit(onFormSubmit)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2"
          >
            <Check className="h-4 w-4" />
            <span>{isEdit ? 'Save changes' : 'Save to wishlist'}</span>
          </button>
        }
      >
        <div className="space-y-4 pb-2">
          <FormField
            label="Restaurant"
            htmlFor="rec-rest"
            required
            error={errors.restaurantName?.message}
          >
            <MobileInput
              id="rec-rest"
              value={watch('restaurantName') || ''}
              onChange={(e) => setValue('restaurantName', e.target.value, { shouldValidate: true })}
              placeholder="e.g. Bombay Canteen"
              autoFocus
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Cuisine" htmlFor="rec-cuisine">
              <MobileInput
                id="rec-cuisine"
                value={watch('cuisine') || ''}
                onChange={(e) => setValue('cuisine', e.target.value)}
                placeholder="Modern Indian"
              />
            </FormField>
            <FormField label="Recommended by" htmlFor="rec-by">
              <MobileInput
                id="rec-by"
                value={watch('recommendedBy') || ''}
                onChange={(e) => setValue('recommendedBy', e.target.value)}
                placeholder="Friend or Reel"
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">Price range</span>
            <ChipRow<PriceRange>
              value={watch('priceRange') || 'mid'}
              onChange={(v) => setValue('priceRange', v)}
              options={PRICE_RANGES}
            />
          </div>

          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <FormField label="Location" htmlFor="rec-addr">
                <MobileInput
                  id="rec-addr"
                  value={watch('address') || ''}
                  onChange={(e) => setValue('address', e.target.value)}
                  placeholder="Area or address"
                />
              </FormField>
            </div>
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              aria-label="Pick on map"
              className="h-12 w-12 shrink-0 rounded-input bg-primary-container text-primary-on-container flex items-center justify-center"
            >
              <MapPin className="h-5 w-5" />
            </button>
          </div>

          <FormField label="Notes / Must-try" htmlFor="rec-notes">
            <Textarea
              id="rec-notes"
              value={watch('notes') || ''}
              onChange={(e) => setValue('notes', e.target.value)}
              placeholder="Dishes to order…"
              className="min-h-[76px] rounded-input bg-surface-2 border-transparent"
            />
          </FormField>
        </div>
      </Sheet>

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
          address={watch('address') || ''}
          onChangeAddress={(a) => setValue('address', a)}
          lat={resolvedCoords.lat}
          lng={resolvedCoords.lng}
          onChangeCoords={setResolvedCoords}
        />
      </FullScreenSheet>
    </>
  );
}
