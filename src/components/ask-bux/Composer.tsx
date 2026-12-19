import { useEffect, useRef } from 'react';
import { ArrowUp, Mic, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ComposerProps {
  value: string;
  onChange: (val: string) => void;
  onSend: () => void;
  onStartVoice: () => void;
  isListening: boolean;
  disabled?: boolean;
  contextualChips?: string[];
  onSelectChip?: (chip: string) => void;
  inputRef?: React.RefObject<HTMLTextAreaElement>;
}

export function Composer({
  value,
  onChange,
  onSend,
  onStartVoice,
  isListening,
  disabled,
  contextualChips = [],
  onSelectChip,
  inputRef: externalRef,
}: ComposerProps) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = externalRef || internalRef;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxH = 96; // ~4 lines
    el.style.height = `${Math.min(el.scrollHeight, maxH)}px`;
  }, [value, textareaRef]);

  const hasText = value.trim().length > 0;

  return (
    <div
      className="shrink-0 bg-surface-1 border-t border-border/50 pt-2 px-4 space-y-2"
      style={{ paddingBottom: 'calc(max(12px, var(--safe-area-bottom, 0px)))' }}
    >
      {contextualChips.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
          {contextualChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={disabled}
              onClick={() => onSelectChip?.(chip)}
              className="min-h-[36px] px-3 rounded-xl bg-surface-2/80 border border-border/50 hover:bg-surface-3 text-foreground type-micro font-medium whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (hasText && !disabled) onSend();
        }}
        className="flex items-end gap-2"
      >
        <div className="relative flex-1 flex items-center bg-surface-2 border border-border/60 rounded-2xl focus-within:border-primary/60 transition-colors">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (hasText && !disabled) onSend();
              }
            }}
            placeholder={isListening ? 'Listening…' : 'Ask or say "Log 450 Uber"'}
            aria-label="Ask Bux message input"
            className="w-full min-h-[44px] max-h-[96px] py-2.5 pl-3.5 pr-9 bg-transparent text-foreground placeholder:text-muted-foreground type-body resize-none focus:outline-none leading-snug"
          />
          {hasText && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear input"
              className="absolute right-1.5 bottom-1.5 h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type={hasText ? 'submit' : 'button'}
          disabled={disabled}
          onClick={!hasText ? onStartVoice : undefined}
          aria-label={hasText ? 'Send message' : 'Start voice input'}
          className={cn(
            'h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center active:scale-95 transition-all disabled:opacity-40',
            hasText
              ? 'bg-primary text-primary-foreground'
              : isListening
              ? 'bg-destructive/15 text-destructive border border-destructive/40'
              : 'bg-surface-2 text-foreground border border-border/60 hover:bg-surface-3'
          )}
        >
          {hasText ? (
            <ArrowUp className="h-5 w-5" strokeWidth={2} />
          ) : (
            <Mic className="h-5 w-5" strokeWidth={1.75} />
          )}
        </button>
      </form>
    </div>
  );
}
