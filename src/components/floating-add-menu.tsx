import { useState, useRef, useLayoutEffect, useEffect, useMemo, useCallback } from 'react';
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
import { cn } from '@/lib/utils';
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
  icon: any;
  accentClass: string;
  activeBgClass: string;
  glassStyle: {
    background: string;
    boxShadow: string;
  };
}

export const ALL_FAB_ACTIONS: FabActionDef[] = [
  {
    id: 'watchlist',
    label: 'Watchlist',
    icon: Clapperboard,
    accentClass: 'text-module-watchlist',
    activeBgClass: 'bg-module-watchlist/20 border-module-watchlist',
    glassStyle: {
      background: 'linear-gradient(135deg, rgba(146, 85, 216, 0.86) 0%, rgba(173, 124, 232, 0.74) 100%)',
      boxShadow: '0 8px 20px rgba(146, 85, 216, 0.34), 0 2px 6px rgba(146, 85, 216, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.44)',
    },
  },
  {
    id: 'dining',
    label: 'Dining',
    icon: Utensils,
    accentClass: 'text-module-dining',
    activeBgClass: 'bg-module-dining/20 border-module-dining',
    glassStyle: {
      background: 'linear-gradient(135deg, rgba(227, 148, 42, 0.88) 0%, rgba(242, 180, 82, 0.76) 100%)',
      boxShadow: '0 8px 20px rgba(233, 161, 59, 0.34), 0 2px 6px rgba(233, 161, 59, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.46)',
    },
  },
  {
    id: 'fuel',
    label: 'Fuel',
    icon: Fuel,
    accentClass: 'text-module-garage',
    activeBgClass: 'bg-module-garage/20 border-module-garage',
    glassStyle: {
      background: 'linear-gradient(135deg, rgba(78, 108, 164, 0.88) 0%, rgba(110, 142, 198, 0.76) 100%)',
      boxShadow: '0 8px 20px rgba(82, 112, 168, 0.34), 0 2px 6px rgba(82, 112, 168, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.44)',
    },
  },
  {
    id: 'snap',
    label: 'Wallet',
    icon: Camera,
    accentClass: 'text-primary',
    activeBgClass: 'bg-primary/20 border-primary',
    glassStyle: {
      background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.88) 0%, rgba(96, 165, 250, 0.76) 100%)',
      boxShadow: '0 8px 20px rgba(59, 130, 246, 0.34), 0 2px 6px rgba(59, 130, 246, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.44)',
    },
  },
  {
    id: 'gym',
    label: 'Workout',
    icon: Dumbbell,
    accentClass: 'text-module-gym',
    activeBgClass: 'bg-module-gym/20 border-module-gym',
    glassStyle: {
      background: 'linear-gradient(135deg, rgba(54, 166, 107, 0.88) 0%, rgba(57, 175, 161, 0.76) 100%)',
      boxShadow: '0 8px 20px rgba(54, 166, 107, 0.34), 0 2px 6px rgba(54, 166, 107, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.44)',
    },
  },
  {
    id: 'expense',
    label: 'Expense',
    icon: Receipt,
    accentClass: 'text-module-finance',
    activeBgClass: 'bg-module-finance/20 border-module-finance',
    glassStyle: {
      background: 'linear-gradient(135deg, rgba(86, 89, 232, 0.88) 0%, rgba(133, 133, 245, 0.76) 100%)',
      boxShadow: '0 8px 20px rgba(86, 89, 232, 0.36), 0 2px 6px rgba(86, 89, 232, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.44)',
    },
  },
];

export function FloatingAddMenu({ onAddExpense, onFuelSuccess, onOpenChange, onNavigate }: FloatingAddMenuProps) {
  const reduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showFuelForm, setShowFuelForm] = useState(false);
  const [showDiningForm, setShowDiningForm] = useState(false);
  const [showMediaForm, setShowMediaForm] = useState(false);
  const [showGymForm, setShowGymForm] = useState(false);
  const [fabRect, setFabRect] = useState<DOMRect | null>(null);
  const fabRef = useRef<HTMLDivElement>(null);

  // Hold & swipe gesture state
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureActiveRef = useRef(false);
  const openedByGestureRef = useRef(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const highlightedRef = useRef<string | null>(null);

  // Compute radial arc coordinates (clamped for narrow mobile viewports)
  const { activeActions, arcRadius } = useMemo(() => {
    const settings = settingsService.get();
    const enabledIds = settings.fabActions || ['expense', 'gym', 'snap', 'fuel', 'dining', 'watchlist'];
    const filtered = ALL_FAB_ACTIONS.filter(a => enabledIds.includes(a.id));
    const N = filtered.length;
    const baseRadius = N > 5 ? 128 : 112;
    const maxSafeRadius = typeof window !== 'undefined' ? Math.floor(window.innerWidth * 0.36) : baseRadius;
    const radius = Math.min(baseRadius, maxSafeRadius);

    const actions = filtered.map((action, i) => {
      let x = 0;
      let y = -radius;
      if (N > 1) {
        // 160° (left) to 20° (right) keeps outer icons cleanly above the bottom nav bar
        const startDeg = 160;
        const endDeg = 20;
        const deg = startDeg - (i * (startDeg - endDeg) / (N - 1));
        const rad = (deg * Math.PI) / 180;
        x = Math.round(Math.cos(rad) * radius);
        y = Math.round(-Math.sin(rad) * radius);
      }
      return { ...action, x, y };
    });
    return { activeActions: actions, arcRadius: radius };
  }, [isOpen]);

  const updateRect = useCallback(() => {
    if (fabRef.current) setFabRect(fabRef.current.getBoundingClientRect());
  }, []);

  const openMenu = useCallback(() => {
    updateRect();
    setIsOpen(true);
    onOpenChange?.(true);
  }, [onOpenChange, updateRect]);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setHighlightedId(null);
    highlightedRef.current = null;
    onOpenChange?.(false);
  }, [onOpenChange]);

  const handleAction = useCallback(async (id: string) => {
    closeMenu();
    if (id === 'snap') {
      try {
        const image = await CapacitorCamera.getPhoto({
          quality: 90, allowEditing: false,
          resultType: CameraResultType.Base64,
          source: CameraSource.Camera,
        });
        if (image.base64String) {
          walletService.addReceipt(`data:image/${image.format};base64,${image.base64String}`);
          haptics.success();
          toast.success('Receipt saved to Wallet');
        }
      } catch (e: any) {
        if (e?.message !== 'User cancelled photos app') toast.error('Camera unavailable');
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
  }, [closeMenu, onNavigate]);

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
      }
    };
    window.addEventListener('trigger-add-menu', handleGlobalTrigger);
    return () => window.removeEventListener('trigger-add-menu', handleGlobalTrigger);
  }, [handleAction]);

  useLayoutEffect(() => {
    if (isOpen) {
      updateRect();
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') closeMenu();
      };
      window.addEventListener('scroll', updateRect, true);
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('scroll', updateRect, true);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, updateRect, closeMenu]);

  // Hit-test pointer position against arc items
  const findClosestAction = useCallback((clientX: number, clientY: number) => {
    const rect = fabRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const dx = clientX - originX;
    const dy = clientY - originY;
    const distFromCenter = Math.hypot(dx, dy);

    // Ignore while finger is still inside the center FAB button
    if (distFromCenter < 38) return null;

    let bestId: string | null = null;
    let bestDist = 64; // max snap radius around an arc tile
    for (const action of activeActions) {
      const d = Math.hypot(dx - action.x, dy - action.y);
      if (d < bestDist) {
        bestDist = d;
        bestId = action.id;
      }
    }
    return bestId;
  }, [activeActions]);

  // Global pointer move / up listeners for seamless hold-and-swipe
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!gestureActiveRef.current) return;

      const start = startPointRef.current;
      if (start && !openedByGestureRef.current) {
        const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (moved > 10) {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          openedByGestureRef.current = true;
          haptics.selection();
          openMenu();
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
        if (target) {
          haptics.medium();
          handleAction(target);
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
  }, [findClosestAction, handleAction, openMenu]);

  const handlePointerDown = (e: React.PointerEvent) => {
    gestureActiveRef.current = true;
    openedByGestureRef.current = isOpen;
    startPointRef.current = { x: e.clientX, y: e.clientY };

    if (!isOpen) {
      holdTimerRef.current = setTimeout(() => {
        if (gestureActiveRef.current && !openedByGestureRef.current) {
          openedByGestureRef.current = true;
          haptics.medium();
          openMenu();
        }
      }, 160);
    }
  };

  const handleClick = () => {
    // If opened via long-press/swipe, pointerup already handled it
    if (openedByGestureRef.current) return;
    haptics.medium();
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  const highlightedAction = activeActions.find(a => a.id === highlightedId);

  const portalContent = (
    <AnimatePresence>
      {isOpen && fabRect && (
        <div className="fixed inset-0 z-[9999] pointer-events-none select-none">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 bg-black/55 backdrop-blur-[6px] pointer-events-auto"
            onClick={closeMenu}
          />

          {/* Radial Arc Anchor */}
          <div
            className="absolute pointer-events-auto"
            style={{
              left: fabRect.left + fabRect.width / 2,
              top: fabRect.top + fabRect.height / 2,
            }}
          >
            {/* Dynamic Single Label Pill positioned above the arc so thumb never covers it */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.15 }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: 0, top: -(arcRadius + 52) }}
            >
              <div className="px-3.5 py-1.5 rounded-full garage-glass whitespace-nowrap">
                <span className={cn(
                  'text-xs font-medium transition-colors duration-100',
                  highlightedAction ? 'text-foreground' : 'text-muted-foreground'
                )}>
                  {highlightedAction ? highlightedAction.label : 'Swipe or tap'}
                </span>
              </div>
            </motion.div>

            {/* Radial Arc Icon Tiles */}
            {activeActions.map((action, i) => {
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
                  transition={{
                    duration: 0.2,
                    ease: [0.22, 1, 0.36, 1],
                    delay: i * 0.02,
                  }}
                  onClick={() => handleAction(action.id)}
                  aria-label={action.label}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                  style={{ touchAction: 'none' }}
                >
                  <div
                    className={cn(
                      'w-12 h-12 rounded-[16px] border flex items-center justify-center backdrop-blur-xl transition-all duration-150',
                      isHighlighted   
                        ? 'border-white/60 ring-2 ring-white/40 brightness-110'
                        : 'border-white/30'
                    )}
                    style={action.glassStyle}
                  >
                    <Icon
                      className="h-5 w-5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
                      strokeWidth={1.9}
                    />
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
      {/* FAB Core */}
      <div ref={fabRef} className="relative flex items-center justify-center w-[50px] h-[50px] -translate-y-1">
        <motion.button
          type="button"
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          animate={{ rotate: isOpen ? 45 : 0 }}
          whileTap={reduceMotion ? undefined : { scale: 0.94 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 420, damping: 24 }
          }
          className={cn(
            'relative z-[110] w-[50px] h-[50px] rounded-[16px] flex items-center justify-center transition-colors select-none cursor-pointer',
            isOpen
              ? 'bg-destructive border border-destructive text-destructive-foreground shadow-lg'
              : 'liquid-glass-fab text-white'
          )}
          style={{ touchAction: 'none' }}
          aria-label={isOpen ? 'Close quick add' : 'Hold and swipe or tap to add'}
        >
          <Plus className="h-[22px] w-[22px]" strokeWidth={2.1} />
        </motion.button>
      </div>

      {createPortal(portalContent, document.body)}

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
