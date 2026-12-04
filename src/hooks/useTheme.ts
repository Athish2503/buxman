import { useState, useEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { storageEngine } from '@/lib/storage-engine';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';
export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

const STORAGE_KEY = 'reimburse_theme';
const TRUE_BLACK_KEY = 'reimburse_true_black';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

function applyThemeToDom(resolved: ResolvedTheme, trueBlack: boolean) {
  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    if (trueBlack) root.classList.add('true-black');
    else root.classList.remove('true-black');
  } else {
    root.classList.remove('dark');
    root.classList.remove('true-black');
    root.classList.add('light');
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      'content',
      resolved === 'dark' ? (trueBlack ? '#000000' : '#111116') : '#F5F5F8'
    );
  }
}

/**
 * Expands the new theme/accent from the tap origin using the View Transitions API,
 * falling back to an immediate update when unsupported or under reduced motion.
 */
export function runThemeTransition(
  origin: ThemeTransitionOrigin | undefined,
  applyChange: () => void
) {
  const doc = document as any;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!doc.startViewTransition || reducedMotion) {
    applyChange();
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = doc.startViewTransition(() => {
    flushSync(() => {
      applyChange();
    });
  });

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 460,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    })
    .catch(() => {});
}

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'dark';
    const stored = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      return stored;
    }
    return 'dark';
  });

  const [trueBlack, setTrueBlackState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(TRUE_BLACK_KEY) === 'true';
  });

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(preference)
  );

  const setTheme = useCallback(
    (next: ThemePreference, origin?: ThemeTransitionOrigin) => {
      storageEngine.set(STORAGE_KEY, next);
      const resolved = resolveTheme(next);
      runThemeTransition(origin, () => {
        setPreferenceState(next);
        setResolvedTheme(resolved);
        applyThemeToDom(resolved, trueBlack);
      });
      window.dispatchEvent(
        new CustomEvent('theme-changed', {
          detail: { preference: next, resolved, trueBlack },
        })
      );
    },
    [trueBlack]
  );

  const setTrueBlack = useCallback(
    (next: boolean, origin?: ThemeTransitionOrigin) => {
      storageEngine.set(TRUE_BLACK_KEY, String(next));
      const resolved = resolveTheme(preference);
      runThemeTransition(origin, () => {
        setTrueBlackState(next);
        applyThemeToDom(resolved, next);
      });
      window.dispatchEvent(
        new CustomEvent('theme-changed', {
          detail: { preference, resolved, trueBlack: next },
        })
      );
    },
    [preference]
  );

  useEffect(() => {
    const resolved = resolveTheme(preference);
    setResolvedTheme(resolved);
    applyThemeToDom(resolved, trueBlack);
  }, [preference, trueBlack]);

  // Re-sync after native Capacitor Preferences hydrate localStorage on startup
  useEffect(() => {
    const handleHydrated = () => {
      const storedPref = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
      const validPref: ThemePreference =
        storedPref === 'dark' || storedPref === 'light' || storedPref === 'system'
          ? storedPref
          : preference;
      const storedTb = localStorage.getItem(TRUE_BLACK_KEY) === 'true';
      const resolved = resolveTheme(validPref);
      setPreferenceState(validPref);
      setTrueBlackState(storedTb);
      setResolvedTheme(resolved);
      applyThemeToDom(resolved, storedTb);
    };

    window.addEventListener('storage-hydrated', handleHydrated);
    return () => window.removeEventListener('storage-hydrated', handleHydrated);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (preference === 'system') {
        const resolved = getSystemTheme();
        setResolvedTheme(resolved);
        applyThemeToDom(resolved, trueBlack);
        window.dispatchEvent(
          new CustomEvent('theme-changed', {
            detail: { preference, resolved, trueBlack },
          })
        );
      }
    };

    const handleExternalChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.preference && detail.preference !== preference) {
        setPreferenceState(detail.preference);
        setResolvedTheme(detail.resolved);
      }
      if (typeof detail?.trueBlack === 'boolean' && detail.trueBlack !== trueBlack) {
        setTrueBlackState(detail.trueBlack);
      }
    };

    media.addEventListener('change', handleMediaChange);
    window.addEventListener('theme-changed', handleExternalChange);
    return () => {
      media.removeEventListener('change', handleMediaChange);
      window.removeEventListener('theme-changed', handleExternalChange);
    };
  }, [preference, trueBlack]);

  const toggle = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      setTheme(resolvedTheme === 'dark' ? 'light' : 'dark', origin);
    },
    [resolvedTheme, setTheme]
  );

  return {
    theme: resolvedTheme,
    preference,
    resolvedTheme,
    trueBlack,
    setTrueBlack,
    setTheme,
    toggle,
  };
}
