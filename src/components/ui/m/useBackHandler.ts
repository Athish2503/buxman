import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

type BackHandlerFn = () => boolean | void;

interface BackEntry {
  id: number;
  handler: BackHandlerFn;
}

let nextId = 1;
const stack: BackEntry[] = [];

export function registerBackHandler(handler: BackHandlerFn): () => void {
  const id = nextId++;
  stack.push({ id, handler });
  return () => {
    const idx = stack.findIndex((e) => e.id === id);
    if (idx !== -1) stack.splice(idx, 1);
  };
}

export function dispatchBack(): boolean {
  for (let i = stack.length - 1; i >= 0; i--) {
    const result = stack[i].handler();
    if (result !== false) {
      return true;
    }
  }
  return false;
}

/**
 * Registers a back-button handler on the LIFO stack while `enabled` is true.
 * Return `false` from `onBack` to pass through to the next handler; otherwise
 * returning `void` or `true` consumes the back event.
 */
export function useBackHandler(enabled: boolean, onBack: BackHandlerFn) {
  const handlerRef = useRef(onBack);
  handlerRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;
    return registerBackHandler(() => handlerRef.current());
  }, [enabled]);
}

/**
 * Mount once at the app shell root to bridge Capacitor Android hardware/gesture
 * back events to the registered LIFO stack.
 */
export function useGlobalBackListener(onRootBack?: () => void) {
  const fallbackRef = useRef(onRootBack);
  fallbackRef.current = onRootBack;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('backButton', () => {
      const handled = dispatchBack();
      if (!handled) {
        fallbackRef.current?.();
      }
    });
    return () => {
      handle.then((l) => l.remove()).catch(() => {});
    };
  }, []);
}
