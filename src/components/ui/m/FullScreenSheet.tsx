import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { useBackHandler } from './useBackHandler';

export interface FullScreenSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  subtitle?: string;
  /** 'close' shows Cancel/X, 'back' shows back chevron */
  navigationStyle?: 'close' | 'back';
  cancelLabel?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function FullScreenSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  navigationStyle = 'close',
  cancelLabel = 'Cancel',
  headerRight,
  footer,
  children,
  className,
  contentClassName,
}: FullScreenSheetProps) {
  const reducedMotion = useReducedMotion();

  useBackHandler(open, () => {
    onOpenChange(false);
    return true;
  });

  const handleClose = () => {
    haptics.light();
    onOpenChange(false);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Full screen view'}
          initial={reducedMotion ? { opacity: 0 } : { y: '100%', opacity: 0.6 }}
          animate={reducedMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { y: '100%', opacity: 0.6 }}
          transition={
            reducedMotion
              ? { duration: 0.01 }
              : { type: 'spring', stiffness: 380, damping: 34 }
          }
          className={cn(
            'fixed inset-0 z-50 flex flex-col bg-background text-foreground',
            className
          )}
        >
          {/* Header */}
          <header
            className="shrink-0 px-screen pb-3 flex items-center justify-between gap-2 bg-background"
            style={{ paddingTop: 'calc(var(--safe-area-top, 0px) + 8px)' }}
          >
            <div className="flex items-center gap-1 min-w-0 flex-1">
              {navigationStyle === 'back' ? (
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Go back"
                  className="-ml-3 h-12 w-12 shrink-0 flex items-center justify-center rounded-full text-foreground active:bg-surface-2 transition-colors"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className="-ml-2 min-h-[48px] px-2 flex items-center gap-1.5 rounded-tile type-label font-medium text-muted-foreground active:text-foreground transition-colors"
                >
                  <X className="h-5 w-5 sm:hidden" />
                  <span>{cancelLabel}</span>
                </button>
              )}

              {title && (
                <div className="min-w-0 flex-1 ml-1">
                  <h2 className="type-title-s text-foreground truncate">{title}</h2>
                  {subtitle && (
                    <p className="type-micro text-muted-foreground truncate">{subtitle}</p>
                  )}
                </div>
              )}
            </div>

            {headerRight && (
              <div className="flex items-center gap-1 shrink-0">{headerRight}</div>
            )}
          </header>

          {/* Body */}
          <div
            className={cn(
              'flex-1 overflow-y-auto overscroll-contain px-screen pb-6',
              contentClassName
            )}
          >
            {children}
          </div>

          {/* Sticky Footer */}
          {footer ? (
            <div
              className="shrink-0 px-screen pt-3 bg-background/95 backdrop-blur-md border-t border-border/40"
              style={{
                paddingBottom: 'calc(max(16px, var(--safe-area-bottom, 0px)))',
              }}
            >
              {footer}
            </div>
          ) : (
            <div
              className="shrink-0"
              style={{ height: 'var(--safe-area-bottom, 0px)' }}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
