import { motion, useReducedMotion } from 'framer-motion';
import { MicOff, RotateCcw, X, Check } from 'lucide-react';

export type VoiceState = 'idle' | 'listening' | 'permission_denied' | 'no_speech';

interface VoiceOverlayProps {
  state: VoiceState;
  partialTranscript: string;
  onCancel: () => void;
  onDone: () => void;
  onRetry: () => void;
}

const BAR_HEIGHTS = [0.45, 0.85, 1, 0.65, 0.9, 0.5, 0.75];

export function VoiceOverlay({
  state,
  partialTranscript,
  onCancel,
  onDone,
  onRetry,
}: VoiceOverlayProps) {
  const reduceMotion = useReducedMotion();

  if (state === 'idle') return null;

  if (state === 'permission_denied') {
    return (
      <div
        role="status"
        className="mx-4 mb-2 p-3.5 rounded-2xl bg-destructive/10 border border-destructive/30 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <MicOff className="h-4 w-4 text-destructive shrink-0" />
          <div className="min-w-0">
            <p className="type-label font-medium text-foreground">Microphone access denied</p>
            <p className="type-micro text-muted-foreground">
              Enable mic permission in system settings to use voice.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="h-11 px-3 rounded-xl bg-surface-1 border border-border/60 type-micro font-medium text-foreground shrink-0 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (state === 'no_speech') {
    return (
      <div
        role="status"
        className="mx-4 mb-2 p-3.5 rounded-2xl bg-surface-2 border border-border/60 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="type-label font-medium text-foreground">Didn&apos;t catch that</p>
          <p className="type-micro text-muted-foreground">
            Tap retry and speak clearly near your mic.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Dismiss"
            className="h-11 w-11 rounded-xl bg-surface-1 border border-border/60 flex items-center justify-center text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="h-11 px-3.5 rounded-xl bg-primary text-primary-foreground type-micro font-medium inline-flex items-center gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-4 mb-2 p-3.5 rounded-2xl bg-primary/10 border border-primary/25 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1 h-5" aria-hidden="true">
            {BAR_HEIGHTS.map((h, i) => (
              <motion.span
                key={i}
                className="w-1 rounded-full bg-primary origin-center"
                style={{ height: 18 }}
                animate={
                  reduceMotion
                    ? { scaleY: h }
                    : { scaleY: [0.3, h, 0.35] }
                }
                transition={
                  reduceMotion
                    ? undefined
                    : {
                        duration: 0.7,
                        repeat: Infinity,
                        delay: i * 0.08,
                        ease: 'easeInOut',
                      }
                }
              />
            ))}
          </div>
          <span className="type-label font-medium text-foreground">Listening…</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 px-3 rounded-xl bg-surface-1 border border-border/60 text-muted-foreground type-micro font-medium inline-flex items-center gap-1"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={onDone}
            className="h-11 px-3 rounded-xl bg-primary text-primary-foreground type-micro font-medium inline-flex items-center gap-1"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Done</span>
          </button>
        </div>
      </div>

      {partialTranscript && (
        <p className="type-body text-foreground bg-surface-1/80 rounded-xl px-3 py-2 border border-border/40">
          {partialTranscript}
        </p>
      )}
    </div>
  );
}
