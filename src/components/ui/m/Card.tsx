import React from 'react';
import { motion, useMotionValue, useTransform, useReducedMotion, PanInfo } from 'framer-motion';
import { ChevronRight, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

/* ── Card ── */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  tonal?: 'surface-1' | 'surface-2' | 'primary-container';
  interactive?: boolean;
}

export function Card({
  padding = 'md',
  tonal = 'surface-1',
  interactive = false,
  className,
  children,
  onClick,
  ...props
}: CardProps) {
  const padClass = {
    none: '',
    sm: 'p-3.5',
    md: 'p-4',
    lg: 'p-5',
  }[padding];

  const bgClass = {
    'surface-1': 'bg-surface-1 shadow-xs dark:shadow-none',
    'surface-2': 'bg-surface-2',
    'primary-container': 'bg-primary-container text-primary-on-container',
  }[tonal];

  const isInteractive = !!(interactive || onClick);

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        isInteractive && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
              }
            }
          : undefined
      }
      className={cn(
        'rounded-card',
        bgClass,
        padClass,
        isInteractive && 'active:scale-[0.985] transition-transform duration-150 cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ── HeroCard ── */
export interface HeroCardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'md' | 'lg';
}

export function HeroCard({
  padding = 'lg',
  className,
  children,
  ...props
}: HeroCardProps) {
  return (
    <div
      className={cn(
        'rounded-card bg-hero-surface text-white relative overflow-hidden shadow-glow',
        padding === 'lg' ? 'p-5' : 'p-4',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ── SectionHeader ── */
export interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  trailing?: React.ReactNode;
  className?: string;
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  trailing,
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between gap-2 min-h-[32px]', className)}>
      <h2 className="type-title-m text-foreground truncate">{title}</h2>
      {trailing}
      {!trailing && actionLabel && onAction && (
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onAction();
          }}
          className="min-h-[48px] -my-2 -mr-2 px-2 flex items-center gap-0.5 type-label font-medium text-primary active:opacity-70 transition-opacity shrink-0"
        >
          <span>{actionLabel}</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/* ── ListRow ── */
export interface ListRowSwipeAction {
  label: string;
  icon?: LucideIcon;
  colorClass?: string; // e.g., 'bg-destructive text-white'
  onTrigger: () => void;
}

export interface ListRowProps {
  icon?: LucideIcon;
  /** Hex or CSS color for the 12% alpha chip background and icon color */
  iconColor?: string;
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  /** Right-aligned mono amount string */
  amount?: string;
  amountTone?: 'default' | 'positive' | 'negative' | 'muted';
  /** Small status dot next to trailing meta */
  statusDotColor?: string;
  statusLabel?: string;
  onClick?: () => void;
  onLongPress?: () => void;
  swipeLeft?: ListRowSwipeAction;
  swipeRight?: ListRowSwipeAction;
  selected?: boolean;
  className?: string;
}

export function ListRow({
  icon: Icon,
  iconColor,
  leading,
  title,
  subtitle,
  trailing,
  amount,
  amountTone = 'default',
  statusDotColor,
  statusLabel,
  onClick,
  onLongPress,
  swipeLeft,
  swipeRight,
  selected = false,
  className,
}: ListRowProps) {
  const reducedMotion = useReducedMotion();
  const x = useMotionValue(0);
  const leftOpacity = useTransform(x, [20, 80], [0, 1]);
  const rightOpacity = useTransform(x, [-80, -20], [1, 0]);
  const longPressTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = React.useRef(false);

  const swipeEnabled = !!(swipeLeft || swipeRight);

  const handleDragEnd = (_: any, info: PanInfo) => {
    if (info.offset.x > 84 && swipeRight) {
      suppressNextClickRef.current = true;
      haptics.medium();
      swipeRight.onTrigger();
    } else if (info.offset.x < -84 && swipeLeft) {
      suppressNextClickRef.current = true;
      haptics.medium();
      swipeLeft.onTrigger();
    }
  };

  const amountColorClass = {
    default: 'text-foreground',
    positive: 'text-success',
    negative: 'text-destructive',
    muted: 'text-muted-foreground',
  }[amountTone];

  const startLongPress = (e: React.PointerEvent) => {
    if (!onLongPress) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimer.current = setTimeout(() => {
      suppressNextClickRef.current = true;
      haptics.medium();
      onLongPress();
    }, 450);
  };

  const moveLongPress = (e: React.PointerEvent) => {
    if (!longPressTimer.current || !pointerStartRef.current) return;
    const dist = Math.hypot(
      e.clientX - pointerStartRef.current.x,
      e.clientY - pointerStartRef.current.y
    );
    if (dist > 6) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const cancelLongPress = () => {
    pointerStartRef.current = null;
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const rowContent = (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={() => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        if (onClick) {
          haptics.light();
          onClick();
        }
      }}
      onPointerDown={startLongPress}
      onPointerMove={moveLongPress}
      onPointerUp={cancelLongPress}
      onPointerCancel={cancelLongPress}
      onPointerLeave={cancelLongPress}
      className={cn(
        'relative flex items-center gap-3 min-h-[60px] px-4 py-3 rounded-tile transition-colors select-none',
        selected
          ? 'bg-primary-container text-primary-on-container'
          : 'bg-surface-1 active:bg-surface-2',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {/* Leading icon chip or custom node */}
      {leading ? (
        <div className="shrink-0">{leading}</div>
      ) : Icon ? (
        <div
          className="h-11 w-11 rounded-tile shrink-0 flex items-center justify-center"
          style={{
            backgroundColor: iconColor ? `${iconColor}1F` : 'hsl(var(--primary-container))',
            color: iconColor || 'hsl(var(--on-primary-container))',
          }}
        >
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
      ) : null}

      {/* Title & Subtitle */}
      <div className="flex-1 min-w-0">
        <p className="type-title-s text-foreground truncate">{title}</p>
        {subtitle && (
          <p className="type-label text-muted-foreground truncate mt-0.5">{subtitle}</p>
        )}
      </div>

      {/* Trailing amount / meta */}
      {trailing ? (
        <div className="shrink-0 flex items-center gap-2">{trailing}</div>
      ) : amount !== undefined ? (
        <div className="shrink-0 flex flex-col items-end">
          <span className={cn('type-title-s font-mono tabular-nums', amountColorClass)}>
            {amount}
          </span>
          {(statusDotColor || statusLabel) && (
            <div className="flex items-center gap-1.5 mt-0.5">
              {statusDotColor && (
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: statusDotColor }}
                  aria-hidden="true"
                />
              )}
              {statusLabel && (
                <span className="type-micro text-muted-foreground">{statusLabel}</span>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );

  if (!swipeEnabled || reducedMotion) {
    return rowContent;
  }

  return (
    <div className="relative overflow-hidden rounded-tile">
      {/* Left reveal (swipe right) */}
      {swipeRight && (
        <motion.div
          style={{ opacity: leftOpacity }}
          className={cn(
            'absolute inset-y-0 left-0 flex items-center px-5 rounded-tile',
            swipeRight.colorClass || 'bg-primary text-primary-foreground'
          )}
        >
          <div className="flex items-center gap-1.5 type-label font-semibold">
            {swipeRight.icon && <swipeRight.icon className="h-4 w-4" />}
            <span>{swipeRight.label}</span>
          </div>
        </motion.div>
      )}

      {/* Right reveal (swipe left) */}
      {swipeLeft && (
        <motion.div
          style={{ opacity: rightOpacity }}
          className={cn(
            'absolute inset-y-0 right-0 flex items-center px-5 rounded-tile',
            swipeLeft.colorClass || 'bg-destructive text-destructive-foreground'
          )}
        >
          <div className="flex items-center gap-1.5 type-label font-semibold">
            {swipeLeft.icon && <swipeLeft.icon className="h-4 w-4" />}
            <span>{swipeLeft.label}</span>
          </div>
        </motion.div>
      )}

      <motion.div
        style={{ x, touchAction: 'pan-y' }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: swipeLeft ? -110 : 0, right: swipeRight ? 110 : 0 }}
        dragElastic={0.2}
        dragSnapToOrigin
        onDragEnd={handleDragEnd}
      >
        {rowContent}
      </motion.div>
    </div>
  );
}
