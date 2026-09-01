import React from 'react';

interface WrappedProgressProps {
  totalSlides: number;
  currentSlide: number;
  progress: number; // 0 to 100
}

export const WrappedProgress: React.FC<WrappedProgressProps> = ({
  totalSlides,
  currentSlide,
  progress,
}) => {
  return (
    <div className="flex gap-1.5 w-full items-center">
      {Array.from({ length: totalSlides }).map((_, idx) => {
        const isPast = idx < currentSlide;
        const isCurrent = idx === currentSlide;

        return (
          <div
            key={idx}
            className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden backdrop-blur-md transition-all duration-300"
          >
            <div
              className="h-full bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)] transition-all duration-75 ease-linear"
              style={{
                width: isPast ? '100%' : isCurrent ? `${progress}%` : '0%',
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
