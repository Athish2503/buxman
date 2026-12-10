import { useEffect, useState, useRef, useCallback } from 'react';
import { Fingerprint, ShieldCheck, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { Sheet } from './Sheet';
import { biometrics } from '@/lib/biometrics';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export interface BiometricPromptSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  subtitle?: string;
  onVerified: () => void;
}

type AuthState = 'idle' | 'scanning' | 'verified' | 'error';

export function BiometricPromptSheet({
  open,
  onOpenChange,
  title = 'Fingerprint verification',
  subtitle = 'Confirm your identity to view or edit account balances.',
  onVerified,
}: BiometricPromptSheetProps) {
  const [state, setState] = useState<AuthState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const runningRef = useRef(false);
  const onOpenChangeRef = useRef(onOpenChange);
  const onVerifiedRef = useRef(onVerified);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
    onVerifiedRef.current = onVerified;
  }, [onOpenChange, onVerified]);

  const runAuth = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setState('scanning');
    setErrorMsg(null);
    haptics.selection();

    try {
      const ok = await biometrics.authenticate();
      if (ok) {
        setState('verified');
        haptics.success();
        setTimeout(() => {
          onOpenChangeRef.current(false);
          onVerifiedRef.current();
        }, 320);
      } else {
        setState('error');
        setErrorMsg('Fingerprint not recognized or cancelled. Tap to try again.');
        haptics.error();
      }
    } catch {
      setState('error');
      setErrorMsg('Biometric verification failed. Tap to try again.');
      haptics.error();
    } finally {
      runningRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setState('idle');
      setErrorMsg(null);
      runningRef.current = false;
      return;
    }

    // On native devices, automatically invoke the hardware sensor as the sheet opens
    if (Capacitor.isNativePlatform()) {
      const t = setTimeout(() => {
        runAuth();
      }, 180);
      return () => clearTimeout(t);
    }
  }, [open, runAuth]);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      subtitle={subtitle}
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground active:scale-[0.98] transition-transform"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={state === 'scanning' || state === 'verified'}
            onClick={runAuth}
            className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold shadow-glow active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {state === 'scanning'
              ? 'Verifying…'
              : state === 'verified'
              ? 'Verified'
              : state === 'error'
              ? 'Try Again'
              : 'Verify Fingerprint'}
          </button>
        </div>
      }
    >
      <div className="py-5 flex flex-col items-center text-center">
        <button
          type="button"
          onClick={runAuth}
          disabled={state === 'scanning' || state === 'verified'}
          aria-label="Scan fingerprint"
          className="relative h-24 w-24 flex items-center justify-center rounded-full focus:outline-none active:scale-95 transition-transform"
        >
          {/* Pulse rings */}
          {(state === 'idle' || state === 'scanning') && (
            <>
              <motion.span
                animate={{ scale: [1, 1.38], opacity: [0.45, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full bg-primary/25 pointer-events-none"
              />
              <motion.span
                animate={{ scale: [1, 1.22], opacity: [0.35, 0] }}
                transition={{ duration: 1.6, delay: 0.4, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full bg-primary/20 pointer-events-none"
              />
            </>
          )}

          <motion.div
            animate={
              state === 'error'
                ? { x: [0, -6, 6, -4, 4, 0] }
                : state === 'verified'
                ? { scale: [1, 1.12, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 0.35 }}
            className={cn(
              'relative z-10 h-20 w-20 rounded-card flex items-center justify-center shadow-glow transition-colors duration-200',
              state === 'verified'
                ? 'bg-success/15 text-success'
                : state === 'error'
                ? 'bg-destructive/15 text-destructive'
                : 'bg-primary-container text-primary-on-container'
            )}
          >
            {state === 'verified' ? (
              <ShieldCheck className="h-10 w-10" strokeWidth={1.8} />
            ) : (
              <Fingerprint className="h-10 w-10" strokeWidth={1.6} />
            )}
          </motion.div>
        </button>

        <p className="mt-4 type-label text-muted-foreground">
          {state === 'scanning'
            ? 'Touch the fingerprint sensor…'
            : state === 'verified'
            ? 'Identity confirmed'
            : 'Tap the fingerprint icon to verify'}
        </p>

        {errorMsg && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-destructive/10 text-destructive type-micro">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </Sheet>
  );
}
