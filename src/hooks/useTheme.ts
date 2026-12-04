import { useState, useEffect, useCallback } from 'react';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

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
    (next: ThemePreference) => {
      localStorage.setItem(STORAGE_KEY, next);
      setPreferenceState(next);
      const resolved = resolveTheme(next);
      setResolvedTheme(resolved);
      applyThemeToDom(resolved, trueBlack);
      window.dispatchEvent(
        new CustomEvent('theme-changed', {
          detail: { preference: next, resolved, trueBlack },
        })
      );
    },
    [trueBlack]
  );

  const setTrueBlack = useCallback(
    (next: boolean) => {
      localStorage.setItem(TRUE_BLACK_KEY, String(next));
      setTrueBlackState(next);
      const resolved = resolveTheme(preference);
      applyThemeToDom(resolved, next);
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

  const toggle = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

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
