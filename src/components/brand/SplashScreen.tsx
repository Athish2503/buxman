import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Bux } from './Bux';
import styles from './splash-screen.module.css';

const MIN_SPLASH_MS = 2300;
const BAR_COMPLETE_MS = 3800;
const HARD_CAP_MS = 6000;
const REDUCED_MOTION_MS = 400;
const FADE_OUT_MS = 220;
const REDUCED_FADE_OUT_MS = 120;

/**
 * Module-level cold-start guard: prevents replaying on background resume,
 * HMR updates, or in-app route transitions.
 */
let hasPlayedColdStartSplash = false;

function hideNativeSplash(): void {
  try {
    const win = window as unknown as {
      NativeBridge?: { hideSplash?: () => void };
      Capacitor?: {
        Plugins?: {
          SplashScreen?: { hide?: (opts: { fadeOutDuration: number }) => Promise<void> | void };
        };
      };
    };
    win.NativeBridge?.hideSplash?.();
    win.Capacitor?.Plugins?.SplashScreen?.hide?.({ fadeOutDuration: 0 });
  } catch {
    // Ignore when running on web
  }
}

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (mediaReduced) return true;
  try {
    const raw = localStorage.getItem('reimburse_settings_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as { reduceEffects?: boolean };
      if (parsed?.reduceEffects) return true;
    }
  } catch {
    // Ignore malformed settings
  }
  return false;
}

export interface SplashScreenProps {
  ready: boolean;
  onDone: () => void;
  forceReplay?: boolean;
}

export function SplashScreen({ ready, onDone, forceReplay = false }: SplashScreenProps) {
  const [shouldRender] = useState(() => forceReplay || !hasPlayedColdStartSplash);
  const [reducedMotion] = useState(() => detectReducedMotion());
  const [minElapsed, setMinElapsed] = useState(false);
  const [isIndeterminate, setIsIndeterminate] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const dismissedRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Mark cold start as played on mount and dismiss native splash after first painted frame
  useEffect(() => {
    if (!shouldRender) {
      hideNativeSplash();
      onDoneRef.current();
      return;
    }

    hasPlayedColdStartSplash = true;

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        hideNativeSplash();
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [shouldRender]);

  // Sequence timers: min display, indeterminate fallback, and 6s hard cap
  useEffect(() => {
    if (!shouldRender) return;

    const minDelay = reducedMotion ? REDUCED_MOTION_MS : MIN_SPLASH_MS;
    const minTimer = window.setTimeout(() => {
      setMinElapsed(true);
    }, minDelay);

    const indeterminateTimer = reducedMotion
      ? undefined
      : window.setTimeout(() => {
          setIsIndeterminate(true);
        }, BAR_COMPLETE_MS);

    const fadeMs = reducedMotion ? REDUCED_FADE_OUT_MS : FADE_OUT_MS;
    const capTimer = window.setTimeout(() => {
      if (dismissedRef.current) return;
      dismissedRef.current = true;
      setIsFadingOut(true);
      window.setTimeout(() => {
        onDoneRef.current();
      }, fadeMs);
    }, Math.max(minDelay, HARD_CAP_MS - fadeMs));

    return () => {
      window.clearTimeout(minTimer);
      if (indeterminateTimer !== undefined) {
        window.clearTimeout(indeterminateTimer);
      }
      window.clearTimeout(capTimer);
    };
  }, [shouldRender, reducedMotion]);

  // Dismiss once both min sequence has elapsed AND app is ready
  useEffect(() => {
    if (!shouldRender || !minElapsed || !ready || dismissedRef.current) return;

    dismissedRef.current = true;
    setIsFadingOut(true);
    const fadeMs = reducedMotion ? REDUCED_FADE_OUT_MS : FADE_OUT_MS;
    const timer = window.setTimeout(() => {
      onDoneRef.current();
    }, fadeMs);

    return () => window.clearTimeout(timer);
  }, [shouldRender, minElapsed, ready, reducedMotion]);

  if (!shouldRender) return null;

  return (
    <div
      className={cn(
        styles.overlay,
        reducedMotion && styles.reduced,
        isFadingOut && styles.fadingOut
      )}
      aria-busy={!ready}
    >
      <div className={styles.center}>
        <div className={styles.buxWrap}>
          <Bux
            pose="splash"
            size="100%"
            reducedMotion={reducedMotion}
          />
        </div>
        <div className={styles.wordmark}>Buxman</div>
        <div className={styles.tagline}>Your money, sorted.</div>
      </div>

      <div className={styles.bar} role="progressbar" aria-label="Loading Buxman">
        <i className={isIndeterminate && !ready ? styles.barIndeterminate : styles.barFill} />
      </div>
    </div>
  );
}
