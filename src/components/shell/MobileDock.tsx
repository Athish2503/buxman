import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppSpace, DOCK_SPACES } from '@/lib/nav-config';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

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

  return (
    <motion.div
      initial={false}
      animate={{
        y: hidden ? 120 : 0,
        opacity: hidden ? 0 : 1,
      }}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : { type: 'spring', stiffness: 380, damping: 34 }
      }
      className={cn(
        'fixed inset-x-0 z-40 flex justify-center px-4 pointer-events-none',
        hidden && 'pointer-events-none'
      )}
      style={{
        bottom: 'max(14px, calc(var(--safe-area-bottom, 0px) + 10px))',
      }}
    >
      <nav
        aria-label="Primary navigation"
        className={cn(
          'w-full max-w-[410px] h-16 rounded-dock bg-surface-1/90 dark:bg-surface-1/92 backdrop-blur-xl shadow-lg dark:shadow-xl border border-border/60 dark:border-white/[0.07] flex items-center px-2 pointer-events-auto transition-opacity duration-150',
          dimmed && 'opacity-30 pointer-events-none'
        )}
      >
        {leftSpaces.map((space) => (
          <DockTab
            key={space.id}
            label={space.label}
            icon={space.icon}
            active={activeSpace === space.id}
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
            label={space.label}
            icon={space.icon}
            active={activeSpace === space.id}
            onClick={() => {
              haptics.selection();
              onSelectSpace(space.id);
            }}
          />
        ))}
      </nav>
    </motion.div>
  );
}

function DockTab({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: any;
  active: boolean;
  onClick: () => void;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className="relative flex-1 h-12 flex items-center justify-center rounded-full select-none cursor-pointer active:scale-95 transition-transform"
    >
      {active ? (
        <motion.div
          layoutId="dock-active-pill"
          transition={
            reducedMotion
              ? { duration: 0.01 }
              : { type: 'spring', stiffness: 420, damping: 32 }
          }
          className="h-10 px-3.5 rounded-full bg-primary-container text-primary-on-container flex items-center justify-center gap-1.5"
        >
          <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} />
          <span className="type-micro font-semibold whitespace-nowrap">{label}</span>
        </motion.div>
      ) : (
        <div className="h-10 w-10 flex items-center justify-center text-muted-foreground">
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </div>
      )}
    </button>
  );
}
