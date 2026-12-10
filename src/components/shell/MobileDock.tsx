import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppSpace, DOCK_SPACES } from '@/lib/nav-config';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

const SPACE_INDEX: Record<AppSpace, number> = {
  home: 0,
  money: 1,
  life: 2,
  you: 3,
};

const SPACE_PILL_STYLE: Record<AppSpace, { bg: string; fg: string; glow: string }> = {
  home: {
    bg: 'rgba(86, 89, 232, 0.16)',
    fg: '#5659E8',
    glow: '0 4px 16px -4px rgba(86, 89, 232, 0.35)',
  },
  money: {
    bg: 'rgba(57, 175, 161, 0.16)',
    fg: '#2D9589',
    glow: '0 4px 16px -4px rgba(57, 175, 161, 0.35)',
  },
  life: {
    bg: 'rgba(233, 161, 59, 0.18)',
    fg: '#C77D1A',
    glow: '0 4px 16px -4px rgba(233, 161, 59, 0.35)',
  },
  you: {
    bg: 'rgba(146, 85, 216, 0.16)',
    fg: '#8144C7',
    glow: '0 4px 16px -4px rgba(146, 85, 216, 0.35)',
  },
};

interface MobileDockProps {
  activeSpace: AppSpace;
  onSelectSpace: (space: AppSpace) => void;
  hidden?: boolean;
  dimmed?: boolean;
  fabSlot: React.ReactNode;
}

export function MobileDock({
  activeSpace,
  onSelectSpace,
  hidden = false,
  dimmed = false,
  fabSlot,
}: MobileDockProps) {
  const reducedMotion = useReducedMotion();
  const leftSpaces = DOCK_SPACES.slice(0, 2);
  const rightSpaces = DOCK_SPACES.slice(2, 4);
  const [pulseKey, setPulseKey] = useState(0);
  const prevSpaceRef = useRef<AppSpace>(activeSpace);
  const [dashDir, setDashDir] = useState<number>(1);

  useEffect(() => {
    if (prevSpaceRef.current !== activeSpace) {
      setDashDir(SPACE_INDEX[activeSpace] >= SPACE_INDEX[prevSpaceRef.current] ? 1 : -1);
      prevSpaceRef.current = activeSpace;
      setPulseKey((k) => k + 1);
    }
  }, [activeSpace]);

  return (
    <motion.div
      initial={false}
      animate={{
        y: hidden ? 120 : 0,
        opacity: hidden ? 0 : 1,
        scaleY: hidden ? 0.92 : 1,
      }}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : { type: 'spring', stiffness: 400, damping: 28, mass: 0.85 }
      }
      className={cn(
        'fixed inset-x-0 z-40 flex justify-center px-4 pointer-events-none',
        hidden && 'pointer-events-none'
      )}
      style={{
        bottom: 'max(14px, calc(var(--safe-area-bottom, 0px) + 10px))',
      }}
    >
      <motion.nav
        key={pulseKey}
        aria-label="Primary navigation"
        initial={false}
        animate={
          reducedMotion || pulseKey <= 1
            ? { y: 0, scaleX: 1, scaleY: 1 }
            : {
                y: [0, 2.5, -1, 0],
                scaleX: [1, 1.014, 0.995, 1],
                scaleY: [1, 0.982, 1.006, 1],
              }
        }
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'w-full max-w-[410px] h-16 rounded-dock bg-surface-1/90 dark:bg-surface-1/92 backdrop-blur-xl shadow-lg dark:shadow-xl border border-border/60 dark:border-white/[0.07] flex items-center px-2 pointer-events-auto transition-opacity duration-150 will-change-transform',
          dimmed && 'opacity-30 pointer-events-none'
        )}
      >
        {leftSpaces.map((space) => (
          <DockTab
            key={space.id}
            spaceId={space.id}
            label={space.label}
            icon={space.icon}
            active={activeSpace === space.id}
            dashDir={dashDir}
            onClick={() => {
              haptics.selection();
              onSelectSpace(space.id);
            }}
          />
        ))}

        <div className="px-1.5 flex items-center justify-center shrink-0">
          {fabSlot}
        </div>

        {rightSpaces.map((space) => (
          <DockTab
            key={space.id}
            spaceId={space.id}
            label={space.label}
            icon={space.icon}
            active={activeSpace === space.id}
            dashDir={dashDir}
            onClick={() => {
              haptics.selection();
              onSelectSpace(space.id);
            }}
          />
        ))}
      </motion.nav>
    </motion.div>
  );
}

function DockTab({
  spaceId,
  label,
  icon: Icon,
  active,
  dashDir,
  onClick,
}: {
  spaceId: AppSpace;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active: boolean;
  dashDir: number;
  onClick: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const pillStyle = SPACE_PILL_STYLE[spaceId];

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      whileTap={reducedMotion ? undefined : { scaleX: 1.12, scaleY: 0.86 }}
      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
      className="relative flex-1 h-12 flex items-center justify-center rounded-full select-none cursor-pointer touch-manipulation"
    >
      {active ? (
        <motion.div
          layoutId="dock-active-pill"
          transition={
            reducedMotion
              ? { duration: 0.01 }
              : {
                  layout: { type: 'spring', stiffness: 380, damping: 20, mass: 0.85 },
                  backgroundColor: { duration: 0.24, ease: 'easeOut' },
                }
          }
          style={{
            backgroundColor: pillStyle.bg,
            color: pillStyle.fg,
            boxShadow: pillStyle.glow,
          }}
          className="relative h-10 px-3.5 rounded-full flex items-center justify-center gap-1.5 will-change-transform overflow-hidden"
        >
          {/* Color dash streak that sweeps across and settles into jelly wobble */}
          {!reducedMotion && (
            <motion.span
              key={`dash-${spaceId}`}
              initial={{ x: -dashDir * 44, scaleX: 1.5, opacity: 0.85 }}
              animate={{ x: dashDir * 36, scaleX: 0.6, opacity: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              style={{ backgroundColor: pillStyle.fg }}
              className="pointer-events-none absolute inset-y-1 w-8 rounded-full opacity-25 blur-[6px]"
            />
          )}
          <motion.span
            key={`active-${label}`}
            initial={
              reducedMotion
                ? false
                : { x: -dashDir * 10, scaleX: 1.38, scaleY: 0.72 }
            }
            animate={
              reducedMotion
                ? { x: 0, scaleX: 1, scaleY: 1 }
                : {
                    x: [ -dashDir * 10, dashDir * 3, -dashDir * 1.5, 0 ],
                    scaleX: [1.38, 0.86, 1.09, 0.96, 1.02, 1],
                    scaleY: [0.72, 1.16, 0.92, 1.04, 0.99, 1],
                  }
            }
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex items-center justify-center gap-1.5 will-change-transform"
          >
            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} />
            <span className="type-micro font-semibold whitespace-nowrap">{label}</span>
          </motion.span>
        </motion.div>
      ) : (
        <motion.div
          initial={false}
          animate={{ scale: 1 }}
          whileHover={reducedMotion ? undefined : { scale: 1.05 }}
          className="h-10 w-10 flex items-center justify-center text-muted-foreground"
        >
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </motion.div>
      )}
    </motion.button>
  );
}
