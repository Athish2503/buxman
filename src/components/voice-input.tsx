import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Loader2, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import FinancialNotification from '@/lib/financial-notifications';
import { permissions } from '@/lib/permissions';
import { nlpEngine, ParsedNLPData } from '@/lib/nlp-engine';

interface VoiceInputProps {
  onParse: (data: ParsedNLPData) => void;
  autoStart?: boolean;
}

export function VoiceInput({ onParse, autoStart }: VoiceInputProps) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);
  const transcriptRef = useRef('');
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (recognitionRef.current && isListeningRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  useEffect(() => {
    if (autoStart) {
      const timer = setTimeout(() => {
        startListening();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [autoStart]);

  const startListening = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        setIsListening(true);
        setError(null);
        haptics.medium();
        const res = await FinancialNotification.recognizeSpeech({
          prompt: 'Speak your expense (e.g. Spent 450 on coffee)',
          language: 'en-IN',
          preferOffline: true,
        });
        setIsListening(false);
        const text = (res?.text || '').trim();
        if (text) {
          setTranscript(text);
          const parsed = nlpEngine.parse(text);
          onParse(parsed);
          haptics.success();
          toast.success('Voice expense parsed');
        }
        return;
      } catch (err: any) {
        setIsListening(false);
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel')) {
          return;
        }
        // Fall through to Web SpeechRecognition if native RecognizerIntent is unavailable
      }
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice recognition not supported on this device');
      return;
    }

    if (isListeningRef.current) {
      stopListening();
      return;
    }

    // Check permission first to avoid "unable to access" errors
    const checkPermission = async () => {
      const hasPermission = await permissions.checkMicrophonePermission();
      if (!hasPermission) {
        toast.info('Requesting microphone access...');
        await permissions.requestMicrophonePermission();
        // Check again after request
        const nowHasPermission = await permissions.checkMicrophonePermission();
        if (!nowHasPermission) {
          toast.error('Microphone access is required for voice input');
          return false;
        }
      }
      return true;
    };

    checkPermission().then(granted => {
      if (!granted) return;

      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;

      const resetSilenceTimer = () => {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => {
          if (isListeningRef.current) stopListening();
        }, 4000); // 4 seconds of silence to stop
      };

      recognition.onstart = () => {
        isListeningRef.current = true;
        transcriptRef.current = '';
        setIsListening(true);
        setError(null);
        setTranscript('');
        setInterimTranscript('');
        haptics.medium();
        resetSilenceTimer();
      };

      recognition.onresult = (event: any) => {
        resetSilenceTimer();
        setError(null);
        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }

        if (final) {
          const accumulated = `${transcriptRef.current} ${final}`.trim();
          transcriptRef.current = accumulated;
          setTranscript(accumulated);
          parseTranscript(accumulated);
        }
        setInterimTranscript(interim);
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        if (event.error === 'no-speech') {
          setError('no-speech');
          haptics.warning();
        } else if (event.error === 'not-allowed') {
          isListeningRef.current = false;
          setIsListening(false);
          toast.error('Microphone access denied');
        } else {
          isListeningRef.current = false;
          setIsListening(false);
          toast.error(`Recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        setIsListening(false);
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      };

      try {
        recognition.start();
      } catch (e) {
        console.error('Failed to start recognition', e);
      }
    });
  };

  const stopListening = () => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    isListeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    setIsListening(false);
  };

  const parseTranscript = (text: string) => {
    try {
      const data = nlpEngine.parse(text);
      onParse(data);
      haptics.success();
    } catch (e) {
      console.error('NLP Voice parsing error:', e);
    }
  };

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
        onClick={startListening}
        className={cn(
          "h-10 w-10 rounded-full transition-all duration-500 relative z-10",
          isListening 
            ? "bg-primary text-white border-primary shadow-[0_0_20px_rgba(var(--primary-rgb),0.5)]" 
            : "bg-muted/50 border-border/40 hover:bg-muted"
        )}
      >
        <AnimatePresence mode="wait">
          {isListening ? (
            <motion.div
              key="listening"
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 180 }}
            >
              <Sparkles className="h-5 w-5 animate-pulse" />
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
            >
              <Mic className="h-5 w-5" />
            </motion.div>
          )}
        </AnimatePresence>
      </Button>

      <AnimatePresence>
        {isListening && (
          <>
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 2, opacity: 0 }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeOut" }}
              className="absolute inset-0 rounded-full border-2 border-primary/30 pointer-events-none"
            />
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 2.5, opacity: 0 }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeOut", delay: 0.5 }}
              className="absolute inset-0 rounded-full border border-primary/20 pointer-events-none"
            />

            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="fixed bottom-24 left-4 right-4 mx-auto max-w-sm glass p-4 rounded-2xl border border-primary/20 shadow-2xl z-[100] text-center"
            >
              <div className="flex items-center justify-center gap-2 mb-2">
                <div className="flex gap-1">
                  {[1, 2, 3].map(i => (
                    <motion.div
                      key={i}
                      animate={{ height: [4, 12, 4] }}
                      transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.1 }}
                      className="w-1 bg-primary rounded-full"
                    />
                  ))}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary">Listening...</span>
              </div>
              <p className="text-xs font-medium line-clamp-2">
                {error === 'no-speech' 
                  ? "No speech detected. Please speak louder or check your mic."
                  : (interimTranscript || transcript || "Say something like \"Spent 500 at Starbucks yesterday for coffee\"")
                }
              </p>
              <button
                type="button"
                aria-label="Stop voice input"
                onClick={(e) => { e.stopPropagation(); stopListening(); }}
                className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-muted border border-border flex items-center justify-center"
              >
                <X className="h-3 w-3" />
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
