import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import {
  X,
  Plus,
  Upload,
  Tag,
  Briefcase,
  Receipt,
  Check,
  Camera,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Users,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Plane,
  Loader2,
} from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';

import { Expense, ExpenseCategory, ExpenseStatus } from '@/types/expense';
import { categoryService, iconMap } from '@/lib/category-service';
import { storageService } from '@/lib/storage';
import { vendorService } from '@/lib/recurring';
import { settingsService } from '@/lib/settings';
import { tripService } from '@/lib/trip-service';
import { haptics } from '@/lib/haptics';
import { cn, rewardBurst } from '@/lib/utils';
import { toast } from '@/lib/toast';
import { VoiceInput } from './voice-input';
import { BuxLoading } from '@/components/brand/BuxLoading';
import { localIntelligence } from '@/lib/intelligence';
import { contactService } from '@/lib/contact-service';
import { ExpenseSplit } from '@/types/split';
import { SplitBillSection } from './split/SplitBillSection';
import { scheduleSplitReminders } from '@/lib/split-reminders';
import { ocrService } from '@/lib/ocr-service';
import { mediaStorage } from '@/lib/media-storage';
import { compressImageDataUrl } from '@/lib/image-utils';
import {
  FullScreenSheet,
  Sheet,
  SegmentedControl,
  AmountInput,
  Numpad,
  Chip,
  ChipRow,
  FormField,
  MobileInput,
  Card,
  MediaImage,
} from '@/components/ui/m';

const expenseSchema = z.object({
  vendor: z.string().min(1, 'Vendor is required'),
  amount: z.number().min(0.01, 'Enter an amount > 0'),
  date: z.string().min(1, 'Date is required'),
  time: z.string().optional(),
  category: z.string().min(1, 'Pick a category'),
  description: z.string().optional(),
  status: z.string().min(1, 'Pick a status'),
  projectCode: z.string().optional(),
  isReimbursement: z.boolean().default(false),
  type: z.enum(['debit', 'credit']).default('debit'),
});
type FormData = z.infer<typeof expenseSchema>;

const STATUS_OPTIONS: {
  value: ExpenseStatus;
  label: string;
  icon: any;
  color: string;
}[] = [
  { value: 'pending', label: 'Pending', icon: Clock, color: '#E3A440' },
  { value: 'approved', label: 'Approved', icon: CheckCircle2, color: '#36A66B' },
  { value: 'reimbursed', label: 'Reimbursed', icon: RefreshCw, color: '#5659E8' },
  { value: 'rejected', label: 'Rejected', icon: XCircle, color: '#DC6666' },
];

export interface ExpenseFormProps {
  onSubmit: (expense: Expense) => void;
  initialData?: Expense;
  isEdit?: boolean;
  onClose?: () => void;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  tripId?: string;
  participants?: string[];
  defaultType?: 'debit' | 'credit';
}

export function ExpenseForm({
  onSubmit,
  initialData,
  isEdit = false,
  onClose,
  trigger,
  open: controlledOpen,
  onOpenChange,
  tripId: propTripId,
  participants,
  defaultType = 'debit',
}: ExpenseFormProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (onOpenChange) onOpenChange(val);
    else setInternalOpen(val);
    if (!val) onClose?.();
  };

  const currency = settingsService.get().currency || 'INR';

  const [amountStr, setAmountStr] = useState<string>(() =>
    initialData?.amount ? String(initialData.amount) : '0'
  );
  const [numpadVisible, setNumpadVisible] = useState<boolean>(() => !isEdit);
  const [moreOpen, setMoreOpen] = useState<boolean>(() => isEdit);
  const [splitSheetOpen, setSplitSheetOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [newCatSheetOpen, setNewCatSheetOpen] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');

  const [receiptPreview, setReceiptPreview] = useState<string | null>(
    initialData?.receiptImage || null
  );
  const [isScanningOcr, setIsScanningOcr] = useState(false);
  const [tags, setTags] = useState<string[]>(initialData?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [selectedTripId, setSelectedTripId] = useState<string | undefined>(
    propTripId || initialData?.tripId
  );
  const [showVendors, setShowVendors] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [split, setSplit] = useState<ExpenseSplit | undefined>(initialData?.split);
  const [paidBy, setPaidBy] = useState<string | undefined>(initialData?.paidBy);
  const [splitKey, setSplitKey] = useState(0);
  const [manualCategorySet, setManualCategorySet] = useState(false);

  const [categories, setCategories] = useState(() => categoryService.getVisible());
  const trips = useMemo(() => {
    try {
      return tripService.getTrips();
    } catch {
      return [];
    }
  }, [isOpen]);

  const {
    handleSubmit,
    setValue,
    watch,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(expenseSchema),
    mode: 'onBlur',
    defaultValues: initialData
      ? {
          vendor: initialData.vendor,
          amount: initialData.amount,
          date: format(new Date(initialData.date), 'yyyy-MM-dd'),
          time: format(new Date(initialData.date), 'HH:mm'),
          category: initialData.category,
          description: initialData.description,
          status: initialData.status,
          projectCode: initialData.projectCode || '',
          isReimbursement: initialData.isReimbursement || false,
          type: initialData.type || 'debit',
        }
      : {
          vendor: '',
          amount: 0,
          date: format(new Date(), 'yyyy-MM-dd'),
          time: format(new Date(), 'HH:mm'),
          category: categories[0]?.id || 'food',
          description: '',
          status: 'pending',
          projectCode: '',
          isReimbursement: false,
          type: defaultType,
        },
  });

  // Sync amountStr -> react-hook-form amount
  const handleAmountStrChange = (next: string) => {
    setAmountStr(next);
    const parsed = parseFloat(next);
    setValue('amount', Number.isNaN(parsed) ? 0 : parsed, { shouldValidate: false });
  };

  useEffect(() => {
    const handleUpdate = () => setCategories(categoryService.getVisible());
    window.addEventListener('categories-updated', handleUpdate);
    return () => window.removeEventListener('categories-updated', handleUpdate);
  }, []);

  // Re-sync when initialData changes
  useEffect(() => {
    if (initialData && isOpen) {
      setAmountStr(String(initialData.amount || 0));
      setReceiptPreview(initialData.receiptImage || null);
      setTags(initialData.tags || []);
      setSplit(initialData.split);
      setPaidBy(initialData.paidBy);
      setSelectedTripId(propTripId || initialData.tripId);
      reset({
        vendor: initialData.vendor,
        amount: initialData.amount,
        date: format(new Date(initialData.date), 'yyyy-MM-dd'),
        category: initialData.category,
        description: initialData.description,
        status: initialData.status,
        projectCode: initialData.projectCode || '',
        isReimbursement: initialData.isReimbursement || false,
        type: initialData.type || 'debit',
      });
    } else if (!initialData && isOpen) {
      setValue('type', defaultType);
    }
  }, [initialData, isOpen, propTripId, reset, defaultType, setValue]);

  const cat = watch('category');
  const status = watch('status');
  const amount = watch('amount');
  const vendor = watch('vendor');
  const dateVal = watch('date');
  const typeVal = watch('type');
  const isReimbursement = watch('isReimbursement');

  const displayCategories = useMemo(() => {
    if (!initialData?.category) return categories;
    const exists = categories.some((c) => c.id === initialData.category);
    if (exists) return categories;
    const hidden = categoryService.getById(initialData.category);
    if (categories.some((c) => c.id === hidden.id)) return categories;
    return [...categories, hidden];
  }, [categories, initialData]);

  const vendors = useMemo(() => {
    try {
      return vendorService.getFromExpenses(storageService.getExpenses()).sort();
    } catch {
      return [];
    }
  }, [isOpen]);

  const filteredVendors = useMemo(() => {
    const q = (vendor || '').toLowerCase();
    if (!q) return vendors.slice(0, 5);
    return vendors.filter((v) => v.toLowerCase().includes(q)).slice(0, 5);
  }, [vendors, vendor]);

  // Auto-categorize from vendor history
  useEffect(() => {
    if (!vendor || manualCategorySet || isEdit) return;
    const t = setTimeout(() => {
      const predicted = localIntelligence.predictCategory(vendor, amount || 0);
      if (predicted && predicted !== 'others') {
        setValue('category', predicted, { shouldValidate: true });
      }
    }, 600);
    return () => clearTimeout(t);
  }, [vendor, manualCategorySet, isEdit, setValue, amount]);

  const handleVoiceParse = (data: any) => {
    if (data.amount) {
      handleAmountStrChange(String(data.amount));
    }
    if (data.vendor) setValue('vendor', data.vendor, { shouldValidate: true });
    if (data.category) setValue('category', data.category, { shouldValidate: true });
    if (data.date) setValue('date', data.date, { shouldValidate: true });
    if (data.description) {
      const current = watch('description') || '';
      setValue('description', current ? `${current} ${data.description}` : data.description);
    }

    const contactMap: Record<string, string> = {};
    if (data.newContactsToCreate?.length) {
      for (const name of data.newContactsToCreate) {
        const created = contactService.addContact({ name });
        contactMap[`NEW_CONTACT:${name}`] = created.id;
      }
    }

    let finalPaidBy = data.paidBy;
    if (finalPaidBy?.startsWith('NEW_CONTACT:')) {
      finalPaidBy = contactMap[finalPaidBy] || 'user';
    }
    let finalSplit = data.split;
    if (finalSplit?.members) {
      finalSplit = {
        ...finalSplit,
        members: finalSplit.members.map((m: any) =>
          m.contactId?.startsWith('NEW_CONTACT:')
            ? { ...m, contactId: contactMap[m.contactId] || m.contactId }
            : m
        ),
      };
    }

    if (finalPaidBy !== undefined) setPaidBy(finalPaidBy);
    if (finalSplit !== undefined) {
      setSplit(finalSplit);
      setSplitKey((k) => k + 1);
    }
  };

  const handleReceiptFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      const compressed = await compressImageDataUrl(dataUrl);
      const savedRef = await mediaStorage.saveImage('receipt_' + Date.now(), compressed);
      setReceiptPreview(savedRef);
      setIsScanningOcr(true);
      try {
        const parsed = await ocrService.scanReceipt(dataUrl);
        if (parsed.amount && (!amount || amount <= 0)) {
          handleAmountStrChange(String(parsed.amount));
        }
        if (parsed.vendor && !vendor) {
          setValue('vendor', parsed.vendor, { shouldValidate: true });
        }
        if (parsed.category && !manualCategorySet) {
          setValue('category', parsed.category, { shouldValidate: true });
        }
        toast.success('Receipt scanned');
      } catch {
        // OCR optional; preview is still attached
      } finally {
        setIsScanningOcr(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCustomCategory = () => {
    const label = newCatLabel.trim();
    if (!label) return;
    const newId = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`;
    categoryService.add({
      id: newId,
      label,
      iconName: 'Tag',
      gradientFrom: '#5659E8',
      gradientTo: '#8585F5',
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      description: 'Custom category',
      isVisible: true,
    });
    setValue('category', newId, { shouldValidate: true });
    setManualCategorySet(true);
    setNewCatLabel('');
    setNewCatSheetOpen(false);
    haptics.success();
  };

  const onFormSubmit = async (data: FormData) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const now = new Date();
      let expenseDate: string;
      const initialDateStr = initialData?.date ? format(new Date(initialData.date), 'yyyy-MM-dd') : null;
      const initialTimeStr = initialData?.date ? format(new Date(initialData.date), 'HH:mm') : null;
      if (isEdit && initialData?.date && initialDateStr === data.date && initialTimeStr === data.time) {
        expenseDate = initialData.date;
      } else {
        const [year, month, day] = data.date.split('-').map(Number);
        const [hours, minutes] = data.time ? data.time.split(':').map(Number) : [now.getHours(), now.getMinutes()];
        const combined = new Date(
          year,
          month - 1,
          day,
          Number.isFinite(hours) ? hours : now.getHours(),
          Number.isFinite(minutes) ? minutes : now.getMinutes(),
          now.getSeconds(),
          now.getMilliseconds()
        );
        expenseDate = combined.toISOString();
      }

      const expense: Expense = {
        id: initialData?.id || crypto.randomUUID(),
        vendor: data.vendor,
        amount: data.amount,
        date: expenseDate,
        category: data.category as ExpenseCategory,
        description: data.description || '',
        status: data.isReimbursement ? (data.status as ExpenseStatus) : 'approved',
        currency,
        type: data.type,
        receiptImage: receiptPreview || initialData?.receiptImage,
        isReimbursement: data.isReimbursement,
        tags,
        projectCode: data.projectCode || undefined,
        paidBy,
        split,
        tripId: selectedTripId || propTripId || initialData?.tripId,
        createdAt: initialData?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      onSubmit(expense);
      scheduleSplitReminders(expense);
      haptics.success();
      setSuccess(true);

      if (!isEdit) {
        rewardBurst();
      }

      await new Promise((r) => setTimeout(r, 450));
      setSuccess(false);

      if (!isEdit) {
        setAmountStr('0');
        setReceiptPreview(null);
        setTags([]);
        setPaidBy(undefined);
        setSplit(undefined);
        setSplitKey((k) => k + 1);
        setManualCategorySet(false);
        reset({
          vendor: '',
          amount: 0,
          date: format(new Date(), 'yyyy-MM-dd'),
          time: format(new Date(), 'HH:mm'),
          category: categories[0]?.id || 'food',
          description: '',
          status: 'pending',
          projectCode: '',
          isReimbursement: false,
          type: 'debit',
        });
        clearErrors();
      }
      setIsOpen(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) setTags((p) => [...p, t]);
    setTagInput('');
  };

  const dateDisplayLabel = useMemo(() => {
    if (!dateVal) return 'Today';
    const today = format(new Date(), 'yyyy-MM-dd');
    if (dateVal === today) return 'Today';
    try {
      return format(new Date(dateVal), 'MMM d');
    } catch {
      return dateVal;
    }
  }, [dateVal]);

  return (
    <>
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
        title={isEdit ? 'Edit expense' : 'New expense'}
        headerRight={
          <div className="flex items-center gap-1">
            <VoiceInput onParse={handleVoiceParse} />
            <label
              aria-label="Scan receipt"
              className="h-11 w-11 rounded-full bg-surface-2 flex items-center justify-center text-foreground cursor-pointer active:scale-95 transition-transform"
            >
              {isScanningOcr ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleReceiptFile(f);
                }}
              />
            </label>
          </div>
        }
        footer={
          <div className="space-y-3">
            {numpadVisible && (
              <Numpad
                value={amountStr}
                onChange={handleAmountStrChange}
                onDone={() => setNumpadVisible(false)}
              />
            )}
            <button
              type="button"
              disabled={isSubmitting || isProcessing || success}
              onClick={handleSubmit(onFormSubmit)}
              className="w-full min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2 shadow-glow active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              {success ? (
                <>
                  <Check className="h-5 w-5" />
                  <span>Saved</span>
                </>
              ) : (
                <span>{isEdit ? 'Update expense' : 'Save expense'}</span>
              )}
            </button>
          </div>
        }
      >
        <div className="space-y-5 pt-1">
          {isScanningOcr && (
            <BuxLoading variant="inline" status="Scanning receipt…" />
          )}
          {/* Debit / Credit Segmented Control */}
          <div className="max-w-[220px] mx-auto">
            <SegmentedControl
              size="sm"
              value={typeVal}
              onChange={(v) => setValue('type', v)}
              options={[
                { value: 'debit', label: 'Expense' },
                { value: 'credit', label: 'Income / Credit' },
              ]}
            />
          </div>

          {/* Hero Amount */}
          <AmountInput
            value={amountStr}
            currency={currency}
            active={numpadVisible}
            onPress={() => setNumpadVisible((v) => !v)}
            error={errors.amount?.message}
          />

          {/* Row 1: Category Chips */}
          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">Category</span>
            <ChipRow
              value={cat}
              onChange={(val) => {
                setValue('category', val, { shouldValidate: true });
                setManualCategorySet(true);
              }}
              options={displayCategories.map((c) => ({
                value: c.id,
                label: c.label.split(' ')[0],
                icon: iconMap[c.iconName] || Receipt,
                tintColor: c.gradientFrom,
              }))}
              trailing={
                <Chip
                  label="Add"
                  icon={Plus}
                  onClick={() => setNewCatSheetOpen(true)}
                />
              }
            />
            {errors.category && (
              <p className="type-micro text-destructive px-1">{errors.category.message}</p>
            )}
          </div>

          {/* Row 2: Vendor + Date Chip */}
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0 relative">
              <FormField
                label="Merchant"
                htmlFor="exp-vendor"
                error={errors.vendor?.message}
              >
                <MobileInput
                  id="exp-vendor"
                  placeholder="e.g. Swiggy, Uber"
                  value={vendor || ''}
                  hasError={!!errors.vendor}
                  autoFocus={!numpadVisible}
                  onFocus={() => {
                    setNumpadVisible(false);
                    setShowVendors(true);
                  }}
                  onBlur={() => setTimeout(() => setShowVendors(false), 180)}
                  onChange={(e) => setValue('vendor', e.target.value, { shouldValidate: true })}
                  autoComplete="off"
                />
              </FormField>

              {showVendors && filteredVendors.length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 rounded-tile bg-surface-1 shadow-lg border border-border overflow-hidden">
                  {filteredVendors.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setValue('vendor', v, { shouldValidate: true });
                        setShowVendors(false);
                      }}
                      className="w-full px-4 py-3 text-left type-body text-foreground active:bg-surface-2 border-b border-border/40 last:border-0"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setNumpadVisible(false);
                setDateSheetOpen(true);
              }}
              className="min-h-[48px] px-4 rounded-input bg-surface-2 flex items-center gap-1.5 type-label font-medium text-foreground shrink-0 active:scale-95 transition-transform"
            >
              <CalendarDays className="h-4 w-4 text-primary" />
              <span>{dateDisplayLabel}</span>
            </button>
          </div>

          {/* Quick Split + More Details Expander */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setNumpadVisible(false);
                setSplitSheetOpen(true);
              }}
              className={cn(
                'min-h-[44px] px-4 rounded-full flex items-center gap-2 type-label font-medium transition-colors',
                split
                  ? 'bg-primary-container text-primary-on-container font-semibold'
                  : 'bg-surface-2 text-muted-foreground'
              )}
            >
              <Users className="h-4 w-4" />
              <span>
                {split ? `Split (${split.members.length + 1})` : 'Split bill'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.light();
                setNumpadVisible(false);
                setMoreOpen((v) => !v);
              }}
              className="min-h-[44px] px-4 rounded-full bg-surface-2 text-muted-foreground flex items-center gap-1.5 type-label font-medium"
            >
              <span>More details</span>
              {moreOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {moreOpen && (
            <div className="space-y-4 pt-1">
              {/* Notes */}
              <FormField label="Notes" htmlFor="exp-notes">
                <Textarea
                  id="exp-notes"
                  value={watch('description') || ''}
                  onChange={(e) => setValue('description', e.target.value)}
                  placeholder="Optional context or purpose"
                  className="min-h-[76px] rounded-input bg-surface-2 border-transparent focus:border-primary text-body"
                />
              </FormField>

              {/* Reimbursement Toggle + Status */}
              <Card tonal="surface-2" className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="type-title-s text-foreground">Reimbursable claim</p>
                    <p className="type-micro text-muted-foreground">
                      Include in work reimbursement reports
                    </p>
                  </div>
                  <Switch
                    checked={isReimbursement}
                    onCheckedChange={(checked) => setValue('isReimbursement', checked)}
                  />
                </div>

                {isReimbursement && (
                  <ChipRow
                    value={status}
                    onChange={(val) => setValue('status', val, { shouldValidate: true })}
                    options={STATUS_OPTIONS.map((s) => ({
                      value: s.value,
                      label: s.label,
                      icon: s.icon,
                      tintColor: s.color,
                    }))}
                  />
                )}
              </Card>

              {/* Trip Picker */}
              {trips.length > 0 && (
                <div className="space-y-1.5">
                  <span className="type-label text-muted-foreground px-1">Trip</span>
                  <ChipRow
                    value={selectedTripId || 'none'}
                    onChange={(val) => setSelectedTripId(val === 'none' ? undefined : val)}
                    options={[
                      { value: 'none', label: 'No trip' },
                      ...trips.map((t) => ({
                        value: t.id,
                        label: t.name,
                        icon: Plane,
                        tintColor: '#479BCB',
                      })),
                    ]}
                  />
                </div>
              )}

              {/* Receipt Upload */}
              <div className="space-y-2">
                <span className="type-label text-muted-foreground px-1">Receipt</span>
                {receiptPreview ? (
                  <div className="relative rounded-tile overflow-hidden bg-surface-2 p-2">
                    <MediaImage
                      src={receiptPreview}
                      alt="Receipt"
                      className="w-full max-h-36 object-contain rounded-lg"
                    />
                    <button
                      type="button"
                      aria-label="Remove receipt"
                      onClick={() => setReceiptPreview(null)}
                      className="absolute top-3 right-3 h-11 w-11 rounded-full bg-destructive text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ) : (
                  <label className="min-h-[56px] rounded-input bg-surface-2 flex items-center justify-center gap-2 type-label font-medium text-muted-foreground cursor-pointer">
                    <Upload className="h-4 w-4" />
                    <span>Upload receipt image (OCR auto-fill)</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleReceiptFile(f);
                      }}
                    />
                  </label>
                )}
              </div>

              {/* Tags + Project */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Project code" htmlFor="exp-proj">
                  <MobileInput
                    id="exp-proj"
                    value={watch('projectCode') || ''}
                    onChange={(e) => setValue('projectCode', e.target.value)}
                    placeholder="PROJ-2026"
                    className="font-mono"
                  />
                </FormField>

                <div className="space-y-1.5">
                  <span className="type-label text-muted-foreground px-1">Tags</span>
                  <div className="flex gap-2">
                    <Input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag();
                        }
                      }}
                      placeholder="Add tag"
                      className="min-h-[48px] text-[16px] rounded-input bg-surface-2 border-transparent"
                    />
                    <button
                      type="button"
                      onClick={addTag}
                      aria-label="Add tag"
                      className="h-12 w-12 shrink-0 rounded-input bg-surface-2 flex items-center justify-center text-foreground active:scale-95 transition-transform"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <Chip
                      key={t}
                      label={`#${t}`}
                      icon={Tag}
                      selected
                      onClick={() => setTags((p) => p.filter((x) => x !== t))}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </FullScreenSheet>

      {/* Nested Split Sheet */}
      <Sheet
        open={splitSheetOpen}
        onOpenChange={setSplitSheetOpen}
        title="Split bill"
        snap="75%"
        footer={
          <button
            type="button"
            onClick={() => setSplitSheetOpen(false)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Done
          </button>
        }
      >
        <SplitBillSection
          key={splitKey}
          amount={amount || 0}
          onSplitChange={setSplit}
          onPaidByChange={setPaidBy}
          initialSplit={split}
          initialPaidBy={paidBy}
          tripParticipants={participants}
        />
      </Sheet>

      {/* Date & Time Picker Sheet */}
      <Sheet
        open={dateSheetOpen}
        onOpenChange={setDateSheetOpen}
        title="Select date & time"
        footer={
          <button
            type="button"
            onClick={() => setDateSheetOpen(false)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Done
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-3 pb-2">
          <div className="space-y-1.5">
            <label className="type-caption text-muted-foreground">Date</label>
            <Input
              type="date"
              value={dateVal || format(new Date(), 'yyyy-MM-dd')}
              onChange={(e) => {
                setValue('date', e.target.value, { shouldValidate: true });
              }}
              className="min-h-[48px] rounded-input bg-surface-2 border-transparent"
            />
          </div>
          <div className="space-y-1.5">
            <label className="type-caption text-muted-foreground">Time (optional)</label>
            <Input
              type="time"
              value={watch('time') || format(new Date(), 'HH:mm')}
              onChange={(e) => {
                setValue('time', e.target.value, { shouldValidate: true });
              }}
              className="min-h-[48px] rounded-input bg-surface-2 border-transparent"
            />
          </div>
        </div>
      </Sheet>

      {/* Inline Add Category Sheet */}
      <Sheet
        open={newCatSheetOpen}
        onOpenChange={setNewCatSheetOpen}
        title="New category"
        footer={
          <button
            type="button"
            onClick={handleAddCustomCategory}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Add category
          </button>
        }
      >
        <FormField label="Category name" htmlFor="new-cat-name">
          <MobileInput
            id="new-cat-name"
            placeholder="e.g. Subscriptions"
            value={newCatLabel}
            onChange={(e) => setNewCatLabel(e.target.value)}
            autoFocus
          />
        </FormField>
      </Sheet>
    </>
  );
}
