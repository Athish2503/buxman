import React, { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { LargeTitleHeader } from './LargeTitleHeader';

export interface ScreenProps {
  title?: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onBack?: () => void;
  pinned?: React.ReactNode;
  /** Custom header instead of LargeTitleHeader */
  header?: React.ReactNode;
  /** Extra space at bottom to clear floating dock (default true) */
  dockInset?: boolean;
  /** Callback when scroll direction changes (useful for hiding dock on scroll down) */
  onScrollDirection?: (direction: 'up' | 'down', scrollY: number) => void;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function Screen({
  title,
  subtitle,
  trailing,
  onBack,
  pinned,
  header,
  dockInset = true,
  onScrollDirection,
  children,
  className,
  contentClassName,
}: ScreenProps) {
  const [scrollY, setScrollY] = useState(0);
  const lastScrollY = useRef(0);

  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const current = e.currentTarget.scrollTop;
      setScrollY(current);
      if (onScrollDirection) {
        const delta = current - lastScrollY.current;
        if (Math.abs(delta) > 8) {
          onScrollDirection(delta > 0 && current > 48 ? 'down' : 'up', current);
          lastScrollY.current = current;
        }
      }
    },
    [onScrollDirection]
  );

  return (
    <div
      data-scroll-container="true"
      onScroll={handleScroll}
      className={cn(
        'h-[100dvh] w-full bg-background text-foreground overflow-y-auto overflow-x-hidden overscroll-y-contain',
        className
      )}
    >
      {header !== undefined ? (
        header
      ) : title ? (
        <LargeTitleHeader
          title={title}
          subtitle={subtitle}
          trailing={trailing}
          onBack={onBack}
          scrollY={scrollY}
          pinned={pinned}
        />
      ) : (
        <div style={{ paddingTop: 'var(--safe-area-top, 0px)' }} />
      )}

      <main
        className={cn(
          'px-screen pt-2 flex flex-col gap-section',
          dockInset ? 'pb-nav' : 'pb-6',
          contentClassName
        )}
      >
        {children}
      </main>
    </div>
  );
}
