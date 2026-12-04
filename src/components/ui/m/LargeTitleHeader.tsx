import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

export interface LargeTitleHeaderProps {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  /** Scroll offset in px from the parent Screen scroll container */
  scrollY?: number;
  /** Optional pinned sub-bar (e.g. SegmentedControl) rendered below the title */
  pinned?: React.ReactNode;
  className?: string;
}

export function LargeTitleHeader({
  title,
  subtitle,
  trailing,
  onBack,
  backLabel = 'Go back',
  scrollY = 0,
  pinned,
  className,
}: LargeTitleHeaderProps) {
  const collapsed = scrollY > 36;

  return (
    <header
      className={cn(
        'sticky top-0 z-20 transition-colors duration-200',
        collapsed
          ? 'bg-background/90 backdrop-blur-md'
          : 'bg-background',
        className
      )}
      style={{ paddingTop: 'var(--safe-area-top, 0px)' }}
    >
      {/* Compact 56px top bar */}
      <div className="h-14 px-screen flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0 flex-1">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onBack();
              }}
              aria-label={backLabel}
              className="-ml-3 h-12 w-12 shrink-0 flex items-center justify-center rounded-full text-foreground active:bg-surface-2 transition-colors"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          <span
            className={cn(
              'type-title-s text-foreground truncate transition-all duration-200',
              collapsed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'
            )}
            aria-hidden={!collapsed}
          >
            {title}
          </span>
        </div>

        {trailing && (
          <div className="flex items-center gap-1 shrink-0">{trailing}</div>
        )}
      </div>

      {/* Collapsing large title */}
      <div
        className={cn(
          'px-screen overflow-hidden transition-all duration-200 ease-out',
          collapsed ? 'max-h-0 opacity-0 pb-0' : 'max-h-24 opacity-100 pb-3'
        )}
      >
        <h1 className="type-title-l text-foreground truncate">{title}</h1>
        {subtitle && (
          <p className="type-label text-muted-foreground mt-0.5 truncate">{subtitle}</p>
        )}
      </div>

      {pinned && (
        <div className="px-screen pb-3 pt-1">{pinned}</div>
      )}
    </header>
  );
}
