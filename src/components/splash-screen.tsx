import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';

export function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [isVisible, setVisible] = useState(true);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onComplete, reducedMotion ? 20 : 220);
    }, reducedMotion ? 300 : 950);

    return () => clearTimeout(timer);
  }, [onComplete, reducedMotion]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background"
        >
          {/* Soft indigo glow behind logo */}
          <div
            aria-hidden="true"
            className="absolute w-44 h-44 rounded-full bg-primary/20 blur-3xl pointer-events-none"
          />

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center gap-3"
          >
            <div className="h-16 w-16 rounded-card bg-surface-1 flex items-center justify-center shadow-glow overflow-hidden">
              <img
                src="/logo.png"
                alt="Buxman"
                className="h-11 w-11 object-contain"
              />
            </div>
            <span className="type-title-m text-foreground tracking-tight">Buxman</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
