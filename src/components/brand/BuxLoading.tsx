import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Bux } from './Bux';

const DEFAULT_MESSAGES = [
  'Counting your coins',
  'Sorting your receipts',
  'Almost there',
];

export interface BuxLoadingProps {
  /** 'hero' renders the indigo gradient card/overlay; 'inline' renders a compact 44px pill row. */
  variant?: 'hero' | 'inline';
  messages?: string[];
  /** Optional single status message (overrides rotation when provided). */
  status?: string;
  rotateIntervalMs?: number;
  className?: string;
}

export function BuxLoading({
  variant = 'hero',
  messages = DEFAULT_MESSAGES,
  status,
  rotateIntervalMs = 2500,
  className,
}: BuxLoadingProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (status || messages.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % messages.length);
    }, rotateIntervalMs);
    return () => window.clearInterval(id);
  }, [status, messages.length, rotateIntervalMs]);

  const activeMessage = status || messages[index % messages.length];

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex items-center gap-3 rounded-tile bg-primary-container text-primary-on-container px-3.5 py-2.5 text-sm font-semibold',
          className
        )}
      >
        <Bux pose="loading" size={44} surface="surface" decorative className="shrink-0" />
        <span className="truncate">{activeMessage}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-card p-6 text-center text-white',
        className
      )}
      style={{
        background:
          'radial-gradient(circle at 50% 40%, rgba(255, 255, 255, 0.22), transparent 55%), var(--hero-surface, linear-gradient(135deg, #4346C8 0%, #5659E8 55%, #7374F0 100%))',
      }}
    >
      <Bux pose="loading" size={140} surface="indigo" decorative />
      <p className="text-[15px] font-semibold tracking-tight text-white">
        {activeMessage}
        <span aria-hidden="true">…</span>
      </p>
    </div>
  );
}
