import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { haptics } from '@/lib/haptics';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const lockedAxisRef = useRef<'x' | 'y' | null>(null);

  const pullThreshold = 80;

  const isAtScrollTop = (target: EventTarget | null) => {
    const el = target instanceof HTMLElement ? target : null;
    const scrollParent = el?.closest('[data-scroll-container="true"]');
    if (scrollParent) return scrollParent.scrollTop <= 1;
    return window.scrollY <= 1;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isRefreshing) return;
    if (isAtScrollTop(e.target)) {
      startPointRef.current = {
        x: e.touches[0].pageX,
        y: e.touches[0].pageY,
      };
      lockedAxisRef.current = null;
    } else {
      startPointRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!startPointRef.current || isRefreshing) return;
    const dx = e.touches[0].pageX - startPointRef.current.x;
    const dy = e.touches[0].pageY - startPointRef.current.y;

    if (!lockedAxisRef.current) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      lockedAxisRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }

    if (lockedAxisRef.current === 'x') return;

    const distance = Math.max(0, dy);
    if (distance > 0) {
      const dampening = 0.4;
      const newDistance = Math.min(120, distance * dampening);
      if (newDistance > pullThreshold && pullDistance <= pullThreshold) {
        haptics.selection();
      }
      setPullDistance(newDistance);
    }
  };

  const handleTouchEnd = async () => {
    if (pullDistance > pullThreshold && !isRefreshing) {
      setIsRefreshing(true);
      haptics.medium();
      await onRefresh();
      setIsRefreshing(false);
    }
    setPullDistance(0);
    startPointRef.current = null;
    lockedAxisRef.current = null;
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="relative touch-pan-y"
    >
      <motion.div
        style={{
          height: isRefreshing ? 50 : pullDistance,
          opacity: isRefreshing ? 1 : pullDistance / pullThreshold,
        }}
        className="flex items-center justify-center overflow-hidden bg-primary/5"
      >
        <motion.div
          animate={isRefreshing ? { rotate: 360 } : { rotate: (pullDistance / pullThreshold) * 180 }}
          transition={isRefreshing ? { repeat: Infinity, duration: 1, ease: "linear" } : {}}
        >
          <RefreshCw className={isRefreshing ? "text-primary h-5 w-5" : "text-muted-foreground h-5 w-5"} />
        </motion.div>
      </motion.div>
      
      <motion.div
        animate={{ y: isRefreshing ? 50 : pullDistance }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      >
        {children}
      </motion.div>
    </div>
  );
}
