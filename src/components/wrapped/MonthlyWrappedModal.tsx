import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MonthlyWrappedData, wrappedService } from '@/lib/wrapped-service';
import { generateWrappedCopy } from './wrapped-copy';
import { SLIDE_ATMOSPHERES } from './wrapped-theme';
import { WrappedProgress } from './WrappedProgress';
import { WrappedControls } from './WrappedControls';
import { WrappedSlideCover } from './slides/WrappedSlideCover';
import { WrappedSlideSpending } from './slides/WrappedSlideSpending';
import { WrappedSlideFitness } from './slides/WrappedSlideFitness';
import { WrappedSlideFood } from './slides/WrappedSlideFood';
import { WrappedSlideLifestyle } from './slides/WrappedSlideLifestyle';
import { WrappedSlideScore } from './slides/WrappedSlideScore';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { shareService } from '@/lib/share-service';
import { rewardBurst } from '@/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useBackHandler } from '@/components/ui/m';

interface MonthlyWrappedModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetDate?: Date;
}

const TOTAL_SLIDES = 6;
const SLIDE_DURATION = 6000; // 6 seconds per slide

export const MonthlyWrappedModal: React.FC<MonthlyWrappedModalProps> = ({
  isOpen,
  onClose,
  targetDate,
}) => {
  const [data, setData] = useState<MonthlyWrappedData | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);

  useBackHandler(isOpen, () => {
    onClose();
    return true;
  });

  const startTimeRef = useRef<number>(Date.now());
  const elapsedBeforePauseRef = useRef<number>(0);

  // Define navigation handlers first so hooks can reference them safely
  const nextSlide = useCallback(() => {
    setCurrentSlide(prev => {
      if (prev < TOTAL_SLIDES - 1) {
        setProgress(0);
        elapsedBeforePauseRef.current = 0;
        if (!isMuted) {
          audio.tick?.();
        }
        haptics.selection();
        return prev + 1;
      }
      return prev;
    });
  }, [isMuted]);

  const prevSlide = useCallback(() => {
    setCurrentSlide(prev => {
      if (prev > 0) {
        setProgress(0);
        elapsedBeforePauseRef.current = 0;
        if (!isMuted) {
          audio.tick?.();
        }
        haptics.selection();
        return prev - 1;
      }
      return prev;
    });
  }, [isMuted]);

  // Load Wrapped aggregated data when modal opens
  useEffect(() => {
    if (isOpen) {
      const computed = wrappedService.getMonthlyWrappedData(targetDate);
      setData(computed);
      setCurrentSlide(0);
      setProgress(0);
      setIsPaused(false);
      elapsedBeforePauseRef.current = 0;
      wrappedService.markMonthAsViewed(targetDate);

      if (!isMuted) {
        audio.shimmer?.();
      }
      haptics.medium();
    }
  }, [isOpen, targetDate, isMuted]);

  // Keyboard navigation & controls
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        prevSlide();
      } else if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, nextSlide, prevSlide, onClose]);

  // Story Auto-Advance Timer Interval
  useEffect(() => {
    if (!isOpen || isPaused) return;

    startTimeRef.current = Date.now() - elapsedBeforePauseRef.current;

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min((elapsed / SLIDE_DURATION) * 100, 100);
      setProgress(pct);

      if (elapsed >= SLIDE_DURATION) {
        elapsedBeforePauseRef.current = 0;
        if (currentSlide < TOTAL_SLIDES - 1) {
          nextSlide();
        } else {
          setIsPaused(true);
        }
      }
    }, 40);

    return () => clearInterval(interval);
  }, [isOpen, isPaused, currentSlide, nextSlide]);

  // Fire reward burst & audio on final payoff slide reveal
  useEffect(() => {
    if (isOpen && currentSlide === TOTAL_SLIDES - 1) {
      rewardBurst();
      if (!isMuted) {
        audio.playNotificationSound?.();
      }
    }
  }, [isOpen, currentSlide, isMuted]);

  if (!isOpen || !data) return null;

  const insights = generateWrappedCopy(data);
  const atmosphere = SLIDE_ATMOSPHERES[currentSlide] || SLIDE_ATMOSPHERES[0];

  const handlePointerDown = () => {
    elapsedBeforePauseRef.current = Date.now() - startTimeRef.current;
    setIsPaused(true);
  };

  const handlePointerUp = () => {
    setIsPaused(false);
  };

  const handleShare = () => {
    haptics.medium();
    shareService.shareAsImage(
      'wrapped-share-card',
      `Buxman-Wrapped-${data.monthName.replace(/\s+/g, '-')}`
    );
  };

  const handleReplay = () => {
    setCurrentSlide(0);
    setProgress(0);
    setIsPaused(false);
    elapsedBeforePauseRef.current = 0;
  };

  return typeof document !== 'undefined'
    ? ReactDOM.createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 select-none"
          >
            {/* Main Story Container: Full-page Indigo Flow gradient with opening animation */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-md h-full sm:h-[88vh] sm:max-h-[780px] sm:rounded-[24px] overflow-hidden shadow-xl border-0 sm:border sm:border-white/20 bg-indigo-gradient text-white flex flex-col justify-between"
              onMouseDown={handlePointerDown}
              onMouseUp={handlePointerUp}
              onTouchStart={handlePointerDown}
              onTouchEnd={handlePointerUp}
            >
              {/* Animated opening gradient bloom & light sweep */}
              <motion.div
                initial={{ opacity: 0, scale: 0.75 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-0 bg-indigo-gradient"
              />
              <motion.div
                initial={{ x: '-110%', opacity: 0.55 }}
                animate={{ x: '130%', opacity: 0 }}
                transition={{ duration: 0.85, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-y-0 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
              />

              {/* Subtle geometric ring accents */}
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/15 bg-white/[0.04]"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 rounded-full border border-white/10"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -left-20 -bottom-20 h-60 w-60 rounded-full border border-white/10 bg-white/[0.03]"
              />

              {/* Header: Progress Bar & Controls */}
              <div className="relative z-30 p-4 pt-5 space-y-2 border-b border-white/15 bg-black/10 backdrop-blur-sm">
                <WrappedProgress
                  totalSlides={TOTAL_SLIDES}
                  currentSlide={currentSlide}
                  progress={progress}
                />

                <WrappedControls
                  monthName={data.monthName}
                  isPaused={isPaused}
                  isMuted={isMuted}
                  onToggleMute={() => setIsMuted(prev => !prev)}
                  onClose={onClose}
                />
              </div>

              {/* Tap Navigation Targets (Left 1/3, Right 2/3) */}
              <div
                className="absolute inset-y-20 left-0 w-1/3 z-20 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  prevSlide();
                }}
              />
              <div
                className="absolute inset-y-20 right-0 w-2/3 z-20 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  nextSlide();
                }}
              />

              {/* Main Content Viewport */}
              <div className="relative z-10 flex-1 px-5 sm:px-6 flex flex-col justify-center overflow-y-auto">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSlide}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full h-full flex flex-col justify-center"
                  >
                    {currentSlide === 0 && (
                      <WrappedSlideCover data={data} insights={insights} isActive={currentSlide === 0} />
                    )}
                    {currentSlide === 1 && (
                      <WrappedSlideSpending data={data} insights={insights} isActive={currentSlide === 1} />
                    )}
                    {currentSlide === 2 && (
                      <WrappedSlideFitness data={data} insights={insights} isActive={currentSlide === 2} />
                    )}
                    {currentSlide === 3 && (
                      <WrappedSlideFood data={data} insights={insights} isActive={currentSlide === 3} />
                    )}
                    {currentSlide === 4 && (
                      <WrappedSlideLifestyle data={data} insights={insights} isActive={currentSlide === 4} />
                    )}
                    {currentSlide === 5 && (
                      <WrappedSlideScore
                        data={data}
                        insights={insights}
                        isActive={currentSlide === 5}
                        onShare={handleShare}
                        onReplay={handleReplay}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Minimal Bottom Bar Controls */}
              <div className="relative z-30 p-4 flex items-center justify-between border-t border-white/15 bg-black/15 backdrop-blur-sm">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    prevSlide();
                  }}
                  disabled={currentSlide === 0}
                  className="h-9 px-3.5 rounded-[12px] bg-white/15 hover:bg-white/25 border border-white/20 disabled:opacity-35 disabled:pointer-events-none text-white font-medium text-xs flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.75} /> Prev
                </button>

                <div className="text-xs font-medium text-white/80 tabular-nums">
                  {currentSlide + 1} / {TOTAL_SLIDES}
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    nextSlide();
                  }}
                  disabled={currentSlide === TOTAL_SLIDES - 1}
                  className="h-9 px-3.5 rounded-[12px] bg-white hover:bg-white/95 disabled:opacity-35 disabled:pointer-events-none text-[#383BB5] font-semibold text-xs flex items-center gap-1 transition-colors shadow-xs"
                >
                  Next <ChevronRight className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )
    : null;
};
