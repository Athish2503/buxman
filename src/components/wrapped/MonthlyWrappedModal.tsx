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
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/95 backdrop-blur-2xl select-none"
          >
            {/* Desktop Surrounding Ambient Backlight */}
            <div
              className="absolute w-[32rem] h-[32rem] rounded-full blur-[120px] pointer-events-none opacity-40 transition-all duration-700 hidden sm:block"
              style={{ background: atmosphere.blob1Color }}
            />

            {/* Main Story Container: 9:16 aspect viewport on desktop, true fullscreen on mobile */}
            <div
              className="relative w-full max-w-md h-full sm:h-[92vh] sm:rounded-[2.8rem] overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.8)] border-0 sm:border sm:border-white/15 flex flex-col justify-between transition-all duration-700"
              style={{ background: atmosphere.background }}
              onMouseDown={handlePointerDown}
              onMouseUp={handlePointerUp}
              onTouchStart={handlePointerDown}
              onTouchEnd={handlePointerUp}
            >
              {/* Dynamic Animated Ambient Mesh Blobs */}
              <div
                className="absolute -top-36 -right-36 w-88 h-88 rounded-full blur-3xl pointer-events-none transition-all duration-1000"
                style={{ background: atmosphere.blob1Color }}
              />
              <div
                className="absolute -bottom-36 -left-36 w-88 h-88 rounded-full blur-3xl pointer-events-none transition-all duration-1000"
                style={{ background: atmosphere.blob2Color }}
              />

              {/* Light Leak Overlay */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.12),transparent_70%)] pointer-events-none" />

              {/* Header: Progress Bar & Controls */}
              <div className="relative z-30 p-4 pt-5 sm:pt-6 space-y-2">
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

              {/* Story Invisible Tap Navigation Targets (Left 1/3, Right 2/3) */}
              <div
                className="absolute inset-y-16 left-0 w-1/3 z-20 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  prevSlide();
                }}
              />
              <div
                className="absolute inset-y-16 right-0 w-2/3 z-20 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  nextSlide();
                }}
              />

              {/* Main Content Viewport with Framer Motion Slide Transitions */}
              <div className="relative z-10 flex-1 px-5 sm:px-7 flex flex-col justify-center overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSlide}
                    initial={{ opacity: 0, y: 25, filter: 'blur(6px)', scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)', scale: 1 }}
                    exit={{ opacity: 0, y: -25, filter: 'blur(6px)', scale: 0.96 }}
                    transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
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
              <div className="relative z-30 p-4 pb-5 flex items-center justify-between border-t border-white/10 bg-black/20 backdrop-blur-xl">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    prevSlide();
                  }}
                  disabled={currentSlide === 0}
                  className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-20 disabled:pointer-events-none text-white font-bold text-xs flex items-center gap-1 transition-all active:scale-95"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>

                <div className="text-[11px] font-black text-white/50 tracking-widest">
                  {currentSlide + 1} / {TOTAL_SLIDES}
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    nextSlide();
                  }}
                  disabled={currentSlide === TOTAL_SLIDES - 1}
                  className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-20 disabled:pointer-events-none text-white font-bold text-xs flex items-center gap-1 transition-all active:scale-95"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )
    : null;
};
