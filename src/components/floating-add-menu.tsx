import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { Plus, Receipt, Camera, Utensils, Fuel, Clapperboard, Dumbbell } from 'lucide-react';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { toast } from '@/lib/toast';

import { Expense } from '@/types/expense';
import { walletService } from '@/lib/modules-storage';
import { mediaService } from '@/lib/media-service';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { cameraPhotoToDataUrl, compressImageDataUrl } from '@/lib/image-utils';
import { mediaStorage } from '@/lib/media-storage';
import { cn } from '@/lib/utils';
import { Sheet, useBackHandler } from '@/components/ui/m';
import { ExpenseForm } from './expense-form';
import { VehicleLogForm } from './vehicle-log-form';
import { DiningEntryForm } from './food/DiningEntryForm';
import { MediaEntryForm } from './media/MediaEntryForm';
import { GymEntryForm } from './gym/GymEntryForm';

interface FloatingAddMenuProps {
  onAddExpense: (expense: Expense) => void;
  onFuelSuccess?: () => void;
  onOpenChange?: (open: boolean) => void;
  onNavigate?: (tab: any) => void;
}

export interface FabActionDef {
  id: string;
  label: string;
  subtitle: string;
  icon: any;
  color: string;
  gradient: string;
}

export const ALL_FAB_ACTIONS: FabActionDef[] = [
  {
    id: 'expense',
    label: 'Expense',
    subtitle: 'Log spend or split',
    icon: Receipt,
    color: '#5659E8',
    gradient: 'linear-gradient(135deg, #5659E8 0%, #8585F5 100%)',
  },
  {
    id: 'snap',
    label: 'Wallet',
    subtitle: 'Snap a receipt',
    icon: Camera,
    color: '#5F8FDB',
    gradient: 'linear-gradient(135deg, #479BCB 0%, #5F8FDB 100%)',
  },
  {
    id: 'fuel',
    label: 'Fuel',
    subtitle: 'Fill-up or mileage',
    icon: Fuel,
    color: '#657FAD',
    gradient: 'linear-gradient(135deg, #4E6CA4 0%, #657FAD 100%)',
  },
  {
    id: 'dining',
    label: 'Dining',
    subtitle: 'Rate a restaurant',
    icon: Utensils,
    color: '#E9A13B',
    gradient: 'linear-gradient(135deg, #E3942A 0%, #E9A13B 100%)',
  },
  {
    id: 'watchlist',
    label: 'Watchlist',
    subtitle: 'Movie, show, book',
    icon: Clapperboard,
    color: '#9255D8',
    gradient: 'linear-gradient(135deg, #9255D8 0%, #AD7CE8 100%)',
  },
  {
    id: 'gym',
    label: 'Workout',
    subtitle: 'Start live session',
    icon: Dumbbell,
    color: '#36A66B',
    gradient: 'linear-gradient(135deg, #36A66B 0%, #39AFA1 100%)',
  },
];

export function FloatingAddMenu({
  onAddExpense,
  onFuelSuccess,
  onOpenChange,
  onNavigate,
}: FloatingAddMenuProps) {
  const reduceMotion = useReducedMotion();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [gestureOpen, setGestureOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [fabRect, setFabRect] = useState<DOMRect | null>(null);

  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showFuelForm, setShowFuelForm] = useState(false);
  const [showDiningForm, setShowDiningForm] = useState(false);
  const [showMediaForm, setShowMediaForm] = useState(false);
  const [showGymForm, setShowGymForm] = useState(false);

  const fabRef = useRef<HTMLDivElement>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureActiveRef = useRef(false);
  const openedByGestureRef = useRef(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const highlightedRef = useRef<string | null>(null);
  const suppressNextClickRef = useRef(false);

  useBackHandler(gestureOpen, () => {
    setGestureOpen(false);
    setHighlightedId(null);
    highlightedRef.current = null;
    onOpenChange?.(false);
    return true;
  });

  const [enabledIds, setEnabledIds] = useState<string[]>(
    () => settingsService.get().fabActions || ALL_FAB_ACTIONS.map((a) => a.id)
  );

  useEffect(() => {
    const sync = () => {
      const s = settingsService.get();
      setEnabledIds(s.fabActions || ALL_FAB_ACTIONS.map((a) => a.id));
    };
    window.addEventListener('settings-updated', sync);
    return () => window.removeEventListener('settings-updated', sync);
  }, []);

  const enabledActions = useMemo(
    () => ALL_FAB_ACTIONS.filter((a) => enabledIds.includes(a.id)),
    [enabledIds]
  );

  // Arc coordinates for optional long-press-and-drag power gesture
  const { arcActions, arcRadius } = useMemo(() => {
    const N = enabledActions.length;
    const baseRadius = N > 5 ? 128 : 112;
    const maxSafeRadius =
      typeof window !== 'undefined' ? Math.floor(window.innerWidth * 0.36) : baseRadius;
    const radius = Math.min(baseRadius, maxSafeRadius);

    const actions = enabledActions.map((action, i) => {
      let x = 0;
      let y = -radius;
      if (N > 1) {
        const startDeg = 160;
        const endDeg = 20;
        const deg = startDeg - (i * (startDeg - endDeg)) / (N - 1);
        const rad = (deg * Math.PI) / 180;
        x = Math.round(Math.cos(rad) * radius);
        y = Math.round(-Math.sin(rad) * radius);
      }
      return { ...action, x, y };
    });
    return { arcActions: actions, arcRadius: radius };
  }, [enabledActions]);

  const closeAllMenus = useCallback(() => {
    setSheetOpen(false);
    setGestureOpen(false);
    setHighlightedId(null);
    highlightedRef.current = null;
    onOpenChange?.(false);
  }, [onOpenChange]);

  const handleAction = useCallback(
    async (id: string) => {
      closeAllMenus();
      if (id === 'snap') {
        try {
          const { ocrService } = await import('@/lib/ocr-service');
          const nativeDoc = await ocrService.scanDocumentNative();
          if (nativeDoc?.cancelled) return;

          let mediaRef = nativeDoc?.mediaRef || null;
          if (!mediaRef) {
            let rawDataUrl = nativeDoc?.dataUrl || null;
            if (!rawDataUrl) {
              const image = await CapacitorCamera.getPhoto({
                quality: 80,
                width: 1400,
                height: 1400,
                correctOrientation: true,
                allowEditing: false,
                resultType: CameraResultType.DataUrl,
                source: CameraSource.Camera,
              });
              rawDataUrl = cameraPhotoToDataUrl(image);
            }
            if (rawDataUrl) {
              const compressed = await compressImageDataUrl(rawDataUrl);
              mediaRef = await mediaStorage.saveImage('wallet_' + Date.now(), compressed);
            }
          }

          if (mediaRef) {
            const saved = await walletService.addReceipt(mediaRef, nativeDoc?.text);
            if (saved) {
              haptics.success();
              toast.success(nativeDoc ? 'Auto-cropped receipt saved to Wallet' : 'Receipt saved to Wallet');
            } else {
              haptics.warning();
              toast.error('Storage full — could not save receipt');
            }
          }
        } catch (e: unknown) {
          const msg = String((e as { message?: unknown })?.message || '').toLowerCase();
          if (!msg.includes('cancel')) {
            toast.error('Could not capture or save receipt');
          }
        }
      } else if (id === 'fuel') {
        setShowFuelForm(true);
      } else if (id === 'expense') {
        setShowExpenseForm(true);
      } else if (id === 'dining') {
        setShowDiningForm(true);
      } else if (id === 'watchlist') {
        setShowMediaForm(true);
      } else if (id === 'gym') {
        sessionStorage.setItem('pixel_gym_auto_open_live', 'true');
        window.dispatchEvent(new CustomEvent('start-live-workout'));
        if (onNavigate) onNavigate('gym');
      }
    },
    [closeAllMenus, onNavigate]
  );

  useEffect(() => {
    const handleGlobalTrigger = (e: Event) => {
      const customEvent = e as CustomEvent;
      const action = customEvent.detail?.action;
      if (action) {
        if (action === 'expense') {
          setShowExpenseForm(true);
        } else {
          handleAction(action);
        }
      } else {
        setSheetOpen(true);
        onOpenChange?.(true);
      }
    };
    window.addEventListener('trigger-add-menu', handleGlobalTrigger);
    return () => window.removeEventListener('trigger-add-menu', handleGlobalTrigger);
  }, [handleAction, onOpenChange]);

  const findClosestAction = useCallback(
    (clientX: number, clientY: number) => {
      const rect = fabRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const originX = rect.left + rect.width / 2;
      const originY = rect.top + rect.height / 2;
      const dx = clientX - originX;
      const dy = clientY - originY;
      if (Math.hypot(dx, dy) < 38) return null;

      let bestId: string | null = null;
      let bestDist = 64;
      for (const action of arcActions) {
        const d = Math.hypot(dx - action.x, dy - action.y);
        if (d < bestDist) {
          bestDist = d;
          bestId = action.id;
        }
      }
      return bestId;
    },
    [arcActions]
  );

  const openGestureArc = useCallback(() => {
    if (fabRef.current) setFabRect(fabRef.current.getBoundingClientRect());
    setGestureOpen(true);
    onOpenChange?.(true);
  }, [onOpenChange]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!gestureActiveRef.current) return;
      const start = startPointRef.current;
      if (start && !openedByGestureRef.current) {
        const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (moved > 12) {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          openedByGestureRef.current = true;
          haptics.selection();
          openGestureArc();
        }
      }
      if (openedByGestureRef.current) {
        const nextId = findClosestAction(e.clientX, e.clientY);
        if (nextId !== highlightedRef.current) {
          highlightedRef.current = nextId;
          setHighlightedId(nextId);
          if (nextId) haptics.selection();
        }
      }
    };

    const handlePointerUp = () => {
      if (!gestureActiveRef.current) return;
      gestureActiveRef.current = false;
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (openedByGestureRef.current) {
        const target = highlightedRef.current;
        openedByGestureRef.current = false;
        suppressNextClickRef.current = true;
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 300);
        if (target) {
          haptics.medium();
          handleAction(target);
        } else {
          setGestureOpen(false);
          onOpenChange?.(false);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [findClosestAction, handleAction, openGestureArc, onOpenChange]);

  const handlePointerDown = (e: React.PointerEvent) => {
    gestureActiveRef.current = true;
    openedByGestureRef.current = gestureOpen;
    startPointRef.current = { x: e.clientX, y: e.clientY };

    if (!gestureOpen && !sheetOpen) {
      holdTimerRef.current = setTimeout(() => {
        if (gestureActiveRef.current && !openedByGestureRef.current) {
          openedByGestureRef.current = true;
          haptics.medium();
          openGestureArc();
        }
      }, 220);
    }
  };

  const handleClick = () => {
    if (openedByGestureRef.current || suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    haptics.medium();
    const next = !sheetOpen;
    setSheetOpen(next);
    onOpenChange?.(next);
  };

  const highlightedAction = arcActions.find((a) => a.id === highlightedId);

  const gesturePortal = (
    <AnimatePresence>
      {gestureOpen && fabRect && (
        <div className="fixed inset-0 z-[9999] pointer-events-none select-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 pointer-events-auto"
            style={{ backgroundColor: 'var(--scrim)' }}
            onClick={closeAllMenus}
          />

          <div
            className="absolute pointer-events-auto"
            style={{
              left: fabRect.left + fabRect.width / 2,
              top: fabRect.top + fabRect.height / 2,
            }}
          >
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: 0, top: -(arcRadius + 52) }}
            >
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
              >
                <div className="px-4 py-1.5 rounded-full bg-surface-1 shadow-md whitespace-nowrap">
                  <span className="type-label font-semibold text-foreground">
                    {highlightedAction ? highlightedAction.label : 'Slide to select'}
                  </span>
                </div>
              </motion.div>
            </div>

            {arcActions.map((action, i) => {
              const Icon = action.icon;
              const isHighlighted = highlightedId === action.id;
              return (
                <motion.button
                  key={action.id}
                  type="button"
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0.6 }}
                  animate={{
                    opacity: 1,
                    x: action.x,
                    y: action.y,
                    scale: isHighlighted ? 1.18 : 1,
                  }}
                  exit={{ opacity: 0, x: 0, y: 0, scale: 0.6 }}
                  transition={{ duration: 0.18, delay: i * 0.015 }}
                  onClick={() => handleAction(action.id)}
                  aria-label={action.label}
                  className="absolute w-12 h-12 -ml-6 -mt-6 flex items-center justify-center"
                >
                  <div
                    className={cn(
                      'w-12 h-12 rounded-tile flex items-center justify-center shadow-md transition-transform',
                      isHighlighted ? 'ring-2 ring-primary' : ''
                    )}
                    style={{
                      backgroundColor: isHighlighted ? action.color : 'hsl(var(--surface-1))',
                      color: isHighlighted ? '#FFFFFF' : action.color,
                    }}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2} />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <div ref={fabRef} className="relative flex items-center justify-center">
        <motion.button
          type="button"
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          animate={{ rotate: sheetOpen || gestureOpen ? 45 : 0 }}
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 420, damping: 24 }
          }
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center shadow-glow select-none cursor-pointer transition-colors',
            sheetOpen || gestureOpen
              ? 'bg-surface-3 text-foreground'
              : 'bg-hero-surface text-white'
          )}
          style={{ touchAction: 'none' }}
          aria-label="Quick add"
          aria-expanded={sheetOpen || gestureOpen}
        >
          <Plus className="h-6 w-6" strokeWidth={2.2} />
        </motion.button>
      </div>

      {typeof document !== 'undefined' && createPortal(gesturePortal, document.body)}

      {/* Quick Add 2×3 Grid Sheet */}
      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          onOpenChange?.(open);
        }}
        title="Quick Add"
        subtitle="What would you like to log?"
      >
        <div className="grid grid-cols-2 gap-3 pb-2">
          {enabledActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => {
                  haptics.selection();
                  handleAction(action.id);
                }}
                className="flex flex-col items-start gap-3 p-4 rounded-card bg-surface-2 active:scale-[0.97] transition-transform text-left min-h-[104px]"
              >
                <div
                  className="h-11 w-11 rounded-tile flex items-center justify-center"
                  style={{
                    backgroundColor: `${action.color}1F`,
                    color: action.color,
                  }}
                >
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </div>
                <div>
                  <p className="type-title-s text-foreground leading-tight">{action.label}</p>
                  <p className="type-micro text-muted-foreground mt-0.5">{action.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* Forms */}
      <ExpenseForm
        open={showExpenseForm}
        onOpenChange={setShowExpenseForm}
        onSubmit={onAddExpense}
        trigger={null}
      />
      <VehicleLogForm
        open={showFuelForm}
        onOpenChange={setShowFuelForm}
        onAddExpense={onAddExpense}
        onSuccess={() => {
          onFuelSuccess?.();
        }}
        trigger={<div className="hidden" />}
      />
      <DiningEntryForm
        open={showDiningForm}
        onOpenChange={setShowDiningForm}
        onSubmit={() => {
          window.dispatchEvent(new CustomEvent('dining-updated'));
        }}
        trigger={<div className="hidden" />}
      />
      <MediaEntryForm
        open={showMediaForm}
        onOpenChange={setShowMediaForm}
        onSubmit={(item) => {
          mediaService.addMedia(item);
          window.dispatchEvent(new CustomEvent('media-updated'));
        }}
      />
      <GymEntryForm
        open={showGymForm}
        onOpenChange={setShowGymForm}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent('gym-updated'));
        }}
      />
    </>
  );
}
