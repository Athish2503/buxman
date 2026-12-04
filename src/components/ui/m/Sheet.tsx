import React from 'react';
import { Drawer as VaulDrawer } from 'vaul';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { useBackHandler } from './useBackHandler';

export type SheetSnap = 'auto' | '75%' | 'full';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  snap?: SheetSnap;
  showHandle?: boolean;
  dismissible?: boolean;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  subtitle,
  headerRight,
  footer,
  snap = 'auto',
  showHandle = true,
  dismissible = true,
  children,
  className,
  contentClassName,
}: SheetProps) {
  useBackHandler(open && dismissible, () => {
    onOpenChange(false);
    return true;
  });

  const snapClass = {
    auto: 'max-h-[90dvh]',
    '75%': 'h-[75dvh] max-h-[90dvh]',
    full: 'h-[94dvh] max-h-[96dvh]',
  }[snap];

  return (
    <VaulDrawer.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) haptics.light();
        onOpenChange(next);
      }}
      dismissible={dismissible}
    >
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay
          className="fixed inset-0 z-50"
          style={{ backgroundColor: 'var(--scrim)' }}
        />
        <VaulDrawer.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-sheet bg-surface-1 text-foreground outline-none',
            snapClass,
            className
          )}
        >
          {showHandle && (
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="h-1 w-10 rounded-full bg-surface-4" />
            </div>
          )}

          {(title || headerRight) && (
            <div className="px-5 pt-2 pb-3 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 flex-1">
                {title && (
                  <VaulDrawer.Title className="type-title-m text-foreground truncate">
                    {title}
                  </VaulDrawer.Title>
                )}
                {subtitle && (
                  <p className="type-label text-muted-foreground mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
              {headerRight && (
                <div className="flex items-center gap-1 shrink-0">{headerRight}</div>
              )}
            </div>
          )}

          {!title && (
            <VaulDrawer.Title className="sr-only">Sheet</VaulDrawer.Title>
          )}

          <div
            className={cn(
              'flex-1 overflow-y-auto overscroll-contain px-5 pb-4',
              contentClassName
            )}
          >
            {children}
          </div>

          {footer && (
            <div
              className="shrink-0 px-5 pt-3 bg-surface-1 border-t border-border/50"
              style={{
                paddingBottom: 'calc(max(16px, var(--safe-area-bottom, 0px)))',
              }}
            >
              {footer}
            </div>
          )}

          {!footer && (
            <div
              className="shrink-0"
              style={{ height: 'var(--safe-area-bottom, 0px)' }}
            />
          )}
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}
