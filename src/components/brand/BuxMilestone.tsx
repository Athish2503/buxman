import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Bux } from './Bux';
import { haptics } from '@/lib/haptics';
import type { MilestonePayload } from '@/lib/bux-milestone';

function canPlayConfetti(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const raw = localStorage.getItem('reimburse_settings_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as { reduceEffects?: boolean };
      if (parsed?.reduceEffects) return false;
    }
  } catch {
    // Ignore malformed settings
  }
  return true;
}

export function BuxMilestoneHost() {
  const [active, setActive] = useState<MilestonePayload | null>(null);
  const [triggerKey, setTriggerKey] = useState(0);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<MilestonePayload>).detail;
      if (detail?.type) {
        haptics.success();
        if (detail.confetti && canPlayConfetti()) {
          confetti({ particleCount: 70, spread: 65, origin: { y: 0.72 } });
        }
        setTriggerKey((k) => k + 1);
        setActive(detail);
      }
    };
    window.addEventListener('bux-milestone', handler);
    return () => window.removeEventListener('bux-milestone', handler);
  }, []);

  const dismiss = useCallback(() => {
    setActive(null);
  }, []);

  const handleComplete = useCallback(() => {
    window.setTimeout(() => {
      setActive(null);
    }, 350);
  }, []);

  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-[9500] pointer-events-none flex justify-center px-4"
      style={{ paddingBottom: 'calc(96px + var(--safe-area-bottom, 0px))' }}
    >
      <div className="pointer-events-auto relative w-full max-w-[340px] rounded-card bg-surface-1 border border-border shadow-xl p-4 pr-10 flex items-center gap-3.5 animate-in fade-in slide-in-from-bottom-4 duration-200">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss celebration"
          className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-surface-2 active:scale-95 transition-transform"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="shrink-0">
          <Bux
            key={`${active.type}-${triggerKey}`}
            pose="success"
            size={84}
            surface="surface"
            decorative
            onComplete={handleComplete}
          />
        </div>

        <div className="min-w-0 text-left">
          <p className="type-title-s text-foreground truncate">{active.title}</p>
          {active.subtitle && (
            <p className="type-label text-muted-foreground mt-0.5 line-clamp-2">
              {active.subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
