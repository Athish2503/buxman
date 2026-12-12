import { useState, useRef, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, RotateCw, Trash2, ImageOff, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useResolvedMedia } from '@/hooks/useResolvedMedia';

interface ImageViewerProps {
  src: string;
  isOpen: boolean;
  onClose: () => void;
  onDelete?: () => void;
  onProcess?: () => void;
  processLabel?: string;
  title?: string;
  subtitle?: string;
}

export function ImageViewer({
  src,
  isOpen,
  onClose,
  onDelete,
  onProcess,
  processLabel = 'Process receipt',
  title,
  subtitle,
}: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [imgError, setImgError] = useState(false);
  const resolvedSrc = useResolvedMedia(src);
  const isDragging = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (isOpen) {
      setScale(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      setImgError(false);
    }
  }, [isOpen, src, resolvedSrc]);

  const handleZoomIn = () => {
    haptics.light();
    setScale((s) => Math.min(s + 0.5, 4));
  };

  const handleZoomOut = () => {
    haptics.light();
    setScale((s) => {
      const next = Math.max(s - 0.5, 1);
      if (next === 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  };

  const handleRotate = () => {
    haptics.light();
    setRotation((r) => (r + 90) % 360);
  };

  const handleReset = () => {
    setScale(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  };

  const handleDelete = () => {
    if (!onDelete) return;
    haptics.heavy();
    onDelete();
    toast.success('Removed from wallet');
    onClose();
  };

  const handleMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (scale === 1) return;
    isDragging.current = true;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    startPos.current = { x: clientX - position.x, y: clientY - position.y };
  };

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDragging.current || scale === 1) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setPosition({
      x: clientX - startPos.current.x,
      y: clientY - startPos.current.y,
    });
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideCloseButton
        className="max-w-[100vw] w-screen h-[100dvh] p-0 bg-neutral-950 border-none shadow-none rounded-none flex flex-col overflow-hidden"
      >
        <div className="sr-only">
          <DialogTitle>{title || 'Receipt preview'}</DialogTitle>
          <DialogDescription>
            Full screen view of the receipt with zoom and rotate controls.
          </DialogDescription>
        </div>

        {/* Top bar */}
        <header
          className="shrink-0 z-20 px-4 pb-3 flex items-center justify-between gap-3 border-b border-white/10 bg-neutral-950/90"
          style={{ paddingTop: 'calc(var(--safe-area-top, 0px) + 12px)' }}
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-medium text-white truncate">
              {title || 'Receipt preview'}
            </h3>
            <p className="text-[11px] text-white/60 tabular-nums truncate">
              {subtitle ? `${subtitle} · ${Math.round(scale * 100)}%` : `${Math.round(scale * 100)}% zoom`}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete receipt"
                className="h-9 w-9 text-red-400 hover:text-red-300 hover:bg-white/10"
                onClick={handleDelete}
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Rotate image"
              className="h-9 w-9 text-white/85 hover:text-white hover:bg-white/10"
              onClick={handleRotate}
            >
              <RotateCw className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom out"
              className="h-9 w-9 text-white/85 hover:text-white hover:bg-white/10 disabled:opacity-35"
              onClick={handleZoomOut}
              disabled={scale === 1}
            >
              <ZoomOut className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom in"
              className="h-9 w-9 text-white/85 hover:text-white hover:bg-white/10 disabled:opacity-35"
              onClick={handleZoomIn}
              disabled={scale === 4}
            >
              <ZoomIn className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close preview"
              className="h-9 w-9 rounded-full bg-white/10 text-white hover:bg-white/20 ml-1"
              onClick={onClose}
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          </div>
        </header>

        {/* Image viewport */}
        <div
          className="flex-1 min-h-0 w-full flex items-center justify-center touch-none overflow-hidden p-4"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
          onDoubleClick={handleReset}
        >
          {imgError ? (
            <div className="flex flex-col items-center gap-2 text-white/60 text-center">
              <ImageOff className="h-8 w-8" strokeWidth={1.5} />
              <p className="text-sm font-medium text-white/80">Could not load receipt image</p>
              <p className="text-xs text-white/50">Try capturing the receipt again</p>
            </div>
          ) : !resolvedSrc ? (
            <div className="h-7 w-7 rounded-full border-2 border-white/40 border-t-white animate-spin" />
          ) : (
            <div
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${scale}) rotate(${rotation}deg)`,
                transition: isDragging.current ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="relative max-w-full max-h-full flex items-center justify-center"
            >
              <img
                src={resolvedSrc}
                alt={title || 'Receipt preview'}
                onError={() => setImgError(true)}
                className="max-w-[94vw] max-h-[76dvh] object-contain select-none pointer-events-none rounded-lg"
              />
            </div>
          )}
        </div>

        {/* Bottom bar */}
        <footer
          className="shrink-0 z-20 px-4 pt-3 border-t border-white/10 bg-neutral-950/90 flex items-center justify-between gap-3"
          style={{ paddingBottom: 'calc(var(--safe-area-bottom, 0px) + 16px)' }}
        >
          <p className="text-xs text-white/55">
            {scale > 1 ? 'Drag to pan · Double-tap to reset' : 'Double-tap or use controls to zoom'}
          </p>
          {onProcess && (
            <button
              type="button"
              onClick={() => {
                haptics.medium();
                onProcess();
              }}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
            >
              <span>{processLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  );
}
