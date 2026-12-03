import { useState, useEffect, useCallback } from 'react';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

const STORAGE_KEY = 'reimburse_theme';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

function applyThemeToDom(resolved: ResolvedTheme) {
  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#14141B' : '#F5F5F8');
  }
}

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'light';
    const stored = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      return stored;
    }
    return 'light';
  });

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(preference)
  );

  const setTheme = useCallback((next: ThemePreference) => {
    localStorage.setItem(STORAGE_KEY, next);
    setPreferenceState(next);
    const resolved = resolveTheme(next);
    setResolvedTheme(resolved);
    applyThemeToDom(resolved);
    window.dispatchEvent(new CustomEvent('theme-changed', { detail: { preference: next, resolved } }));
  }, []);

  useEffect(() => {
    const resolved = resolveTheme(preference);
    setResolvedTheme(resolved);
    applyThemeToDom(resolved);
  }, [preference]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (preference === 'system') {
        const resolved = getSystemTheme();
        setResolvedTheme(resolved);
        applyThemeToDom(resolved);
        window.dispatchEvent(new CustomEvent('theme-changed', { detail: { preference, resolved } }));
      }
    };

    const handleExternalChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.preference && detail.preference !== preference) {
        setPreferenceState(detail.preference);
        setResolvedTheme(detail.resolved);
      }
    };

    media.addEventListener('change', handleMediaChange);
    window.addEventListener('theme-changed', handleExternalChange);
    return () => {
      media.removeEventListener('change', handleMediaChange);
      window.removeEventListener('theme-changed', handleExternalChange);
    };
  }, [preference]);

  const toggle = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  return {
    theme: resolvedTheme,
    preference,
    resolvedTheme,
    setTheme,
    toggle,
  };
}
