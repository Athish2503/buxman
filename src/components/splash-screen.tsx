import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';

export function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [isVisible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onComplete, 260);
    }, 1400);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background"
        >
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3.5"
          >
            <div className="h-14 w-14 rounded-[18px] bg-card border border-border flex items-center justify-center shadow-sm overflow-hidden">
              <img
                src="/logo.png"
                alt="Buxman"
                className="h-10 w-10 object-contain"
              />
            </div>

            <div className="flex flex-col">
              <span className="font-display text-2xl font-semibold tracking-tight text-foreground leading-none">
                Buxman
              </span>
              <span className="text-xs text-muted-foreground mt-1">
                Personal OS
              </span>
            </div>
          </motion.div>

          <div className="absolute bottom-14 w-28 h-[2px] bg-surface-2 rounded-full overflow-hidden">
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: '200%' }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
              className="h-full w-1/2 bg-primary rounded-full"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
