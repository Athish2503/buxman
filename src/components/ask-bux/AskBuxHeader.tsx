import { useState } from 'react';
import { HelpCircle, MoreVertical, RotateCcw, Square, Volume2, VolumeX, Mic } from 'lucide-react';
import { Bux, BuxPose } from '@/components/brand/Bux';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

interface AskBuxHeaderProps {
  pose: BuxPose;
  voiceReplies: boolean;
  isSpeaking: boolean;
  autoSendVoice: boolean;
  hasMessages: boolean;
  onToggleVoiceReplies: () => void;
  onStopSpeaking: () => void;
  onToggleAutoSendVoice: () => void;
  onClearChat: () => void;
  onOpenHelp: () => void;
}

export function AskBuxHeader({
  pose,
  voiceReplies,
  isSpeaking,
  autoSendVoice,
  hasMessages,
  onToggleVoiceReplies,
  onStopSpeaking,
  onToggleAutoSendVoice,
  onClearChat,
  onOpenHelp,
}: AskBuxHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative flex items-center justify-between gap-3 px-4 pt-1 pb-2.5 border-b border-border/50 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <Bux
          pose={pose}
          size={36}
          surface="surface"
          interactive
          decorative
          className="shrink-0"
        />
        <div className="min-w-0">
          <h2 className="type-title-s text-foreground truncate leading-tight">
            Ask Bux
          </h2>
          <p className="type-micro text-muted-foreground truncate">
            Offline · on your device
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isSpeaking && (
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onStopSpeaking();
            }}
            aria-label="Stop speaking"
            className="h-11 px-3 rounded-xl bg-primary/15 text-primary type-micro font-medium inline-flex items-center gap-1.5"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setMenuOpen((o) => !o);
          }}
          aria-label="Ask Bux options"
          aria-expanded={menuOpen}
          className="h-11 w-11 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
        >
          <MoreVertical className="h-5 w-5" />
        </button>
      </div>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            className="absolute right-4 top-14 z-50 w-56 rounded-2xl bg-surface-1 border border-border/70 shadow-lg p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleVoiceReplies();
                setMenuOpen(false);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl hover:bg-surface-2 flex items-center justify-between gap-2 type-label text-foreground"
            >
              <span className="flex items-center gap-2">
                {voiceReplies ? (
                  <Volume2 className="h-4 w-4 text-primary" />
                ) : (
                  <VolumeX className="h-4 w-4 text-muted-foreground" />
                )}
                <span>Speak replies</span>
              </span>
              <span
                className={cn(
                  'type-micro font-medium px-2 py-0.5 rounded-full',
                  voiceReplies ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted-foreground'
                )}
              >
                {voiceReplies ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleAutoSendVoice();
                setMenuOpen(false);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl hover:bg-surface-2 flex items-center justify-between gap-2 type-label text-foreground"
            >
              <span className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-muted-foreground" />
                <span>Auto-send voice</span>
              </span>
              <span
                className={cn(
                  'type-micro font-medium px-2 py-0.5 rounded-full',
                  autoSendVoice ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted-foreground'
                )}
              >
                {autoSendVoice ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenHelp();
              }}
              className="w-full min-h-[44px] px-3 rounded-xl hover:bg-surface-2 flex items-center gap-2 type-label text-foreground"
            >
              <HelpCircle className="h-4 w-4 text-muted-foreground" />
              <span>What can I ask?</span>
            </button>

            {hasMessages && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onClearChat();
                }}
                className="w-full min-h-[44px] px-3 rounded-xl hover:bg-destructive/10 flex items-center gap-2 type-label text-destructive"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Clear chat</span>
              </button>
            )}
          </div>
        </>
      )}
    </header>
  );
}
