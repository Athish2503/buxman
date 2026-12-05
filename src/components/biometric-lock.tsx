import { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Fingerprint, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { biometrics } from '@/lib/biometrics';
import { Button } from '@/components/ui/button';
import { haptics } from '@/lib/haptics';

interface BiometricLockProps {
  children: React.ReactNode;
  enabled: boolean;
  /** When true, holds the lock screen without triggering the native prompt until splash dismisses. */
  deferPrompt?: boolean;
}

export function BiometricLock({ children, enabled, deferPrompt = false }: BiometricLockProps) {
  const [isLocked, setIsLocked] = useState(enabled);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const isAuthenticatingRef = useRef(false);
  const lastAuthTime = useRef<number>(0);

  useEffect(() => {
    if (enabled) {
      // If we are currently locked and splash has dismissed, try to auth immediately
      if (isLocked && !deferPrompt && !isAuthenticatingRef.current) {
        handleAuth();
      }
      
      // Re-lock on app resume (Banking style security)
      const handleResume = () => {
        // 1. If we are currently in the middle of authenticating, ignore resume
        // (The biometric prompt itself triggers resume on Android when it closes)
        if (isAuthenticatingRef.current) {
          console.log('[BiometricLock] Ignoring resume during active authentication');
          return;
        }

        // 2. Cooldown: If we just authenticated successfully (within 2 seconds), ignore resume
        const now = Date.now();
        if (now - lastAuthTime.current < 2000) {
          console.log('[BiometricLock] Ignoring resume event during success cooldown');
          return;
        }

        // 3. Only lock if we are currently unlocked
        setIsLocked(true);
      };
      
      const handleFocus = () => {
        if (!Capacitor.isNativePlatform() && enabled && !isLocked) {
          // setIsLocked(true); 
        }
      };

      document.addEventListener('resume', handleResume);
      window.addEventListener('focus', handleFocus);

      return () => {
        document.removeEventListener('resume', handleResume);
        window.removeEventListener('focus', handleFocus);
      };
    } else {
      setIsLocked(false);
    }
  }, [enabled, isLocked, deferPrompt]);

  // Handle re-auth when isLocked becomes true and splash is no longer active
  useEffect(() => {
    if (enabled && isLocked && !deferPrompt && !isAuthenticatingRef.current) {
      const timer = setTimeout(() => {
        handleAuth();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isLocked, enabled, deferPrompt]);

  const handleAuth = async () => {
    if (isAuthenticatingRef.current) return;
    
    setIsAuthenticating(true);
    isAuthenticatingRef.current = true;
    try {
      const success = await biometrics.authenticate();
      if (success) {
        lastAuthTime.current = Date.now();
        setIsLocked(false);
        haptics.success();
      } else {
        haptics.error();
      }
    } catch (error) {
      console.error('Auth error:', error);
      if (!Capacitor.isNativePlatform()) setIsLocked(false);
    } finally {
      setIsAuthenticating(false);
      isAuthenticatingRef.current = false;
    }
  };

  if (!enabled || !isLocked) {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 z-[10000] bg-background flex flex-col items-center justify-center px-6 text-center">
      <div className="h-20 w-20 rounded-card bg-primary-container text-primary-on-container flex items-center justify-center mb-6 shadow-glow">
        <Fingerprint className="h-10 w-10" strokeWidth={1.6} />
      </div>
      <h1 className="type-title-m text-foreground">Buxman is locked</h1>
      <p className="type-body text-muted-foreground mt-2 max-w-[260px]">
        Verify your identity to access your finances.
      </p>
      <button
        type="button"
        disabled={isAuthenticating}
        onClick={handleAuth}
        className="mt-8 min-h-[52px] px-8 rounded-tile bg-primary text-primary-foreground type-title-s font-semibold shadow-glow active:scale-[0.98] transition-transform disabled:opacity-60"
      >
        {isAuthenticating ? 'Verifying…' : 'Unlock'}
      </button>
    </div>
  );
}
