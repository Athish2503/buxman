import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUp, Check, ChevronRight, Fuel, Mic, MicOff, Pencil, Receipt, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import FinancialNotification from '@/lib/financial-notifications';
import { permissions } from '@/lib/permissions';
import { Expense, ExpenseCategory } from '@/types/expense';
import { Bux, BuxPose } from '@/components/brand/Bux';
import { Sheet } from '@/components/ui/m';
import {
  askBux,
  AskBuxActionDraft,
  AskBuxCitation,
  AskBuxExpenseDraft,
  AskBuxFuelDraft,
  invalidateAskBuxIndex,
  resetAskBuxContext,
} from '@/lib/rag/ask-bux-engine';
import { storageService } from '@/lib/storage';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import { formatCurrency, cn } from '@/lib/utils';
import { ExpenseForm } from '@/components/expense-form';
import { VehicleLogForm } from '@/components/vehicle-log-form';

interface ChatMessage {
  id: string;
  role: 'user' | 'bux';
  text: string;
  displayedText?: string;
  isStreaming?: boolean;
  pose?: BuxPose;
  stats?: { label: string; value: string }[];
  citations?: AskBuxCitation[];
  actionDraft?: AskBuxActionDraft;
  draftSaved?: boolean;
  meta?: string;
}

interface AskBuxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectExpense?: (expense: Expense) => void;
}

const SUGGESTED_PROMPTS = [
  'Safe to spend today',
  'Log ₹450 Uber today',
  'Fill ₹1500 petrol at Shell',
  'Unpaid claims',
  'Who owes me',
];

const WELCOME_MSG: ChatMessage = {
  id: 'welcome',
  role: 'bux',
  pose: 'idle',
  text: 'Ask about your expenses, unpaid claims, splits, dining, garage, gym, or watchlist. Everything stays on your device.',
  displayedText:
    'Ask about your expenses, unpaid claims, splits, dining, garage, gym, or watchlist. Everything stays on your device.',
  isStreaming: false,
};

function renderBoldText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-foreground tabular-nums">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function AskBuxSheet({
  open,
  onOpenChange,
  onSelectExpense,
}: AskBuxSheetProps) {
  const [input, setInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(false);
  const [buxPose, setBuxPose] = useState<BuxPose>('idle');
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [editingExpenseDraft, setEditingExpenseDraft] = useState<{ msgId: string; expense: Expense } | null>(null);
  const [editingFuelDraft, setEditingFuelDraft] = useState<{ msgId: string; draft: AskBuxFuelDraft } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<any>(null);
  const voiceTranscriptRef = useRef('');

  const stopStream = () => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  };

  const stopSpeech = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const speakText = (raw: string) => {
    if (!voiceReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const clean = raw.replace(/\*\*/g, '');
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'en-IN';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore TTS errors
    }
  };

  useEffect(() => {
    if (open) {
      invalidateAskBuxIndex();
      if (!isSearching && !isStreaming && !isListening) setBuxPose('idle');
    } else {
      stopStream();
      stopSpeech();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
    return () => {
      stopStream();
      stopSpeech();
    };
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, isSearching]);

  const handleReset = () => {
    stopStream();
    resetAskBuxContext();
    setIsSearching(false);
    setIsStreaming(false);
    setBuxPose('idle');
    setMessages([WELCOME_MSG]);
    haptics.light();
  };

  const handleSend = (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || isSearching || isStreaming) return;

    haptics.selection();
    setInput('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSearching(true);
    setBuxPose('loading');

    setTimeout(() => {
      const res = askBux(query);
      setIsSearching(false);
      setIsStreaming(true);
      setBuxPose(res.pose);

      const msgId = `b-${Date.now()}`;
      const tokens = res.answer.split(/(\s+)/);
      let cursor = 0;

      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: 'bux',
          text: res.answer,
          displayedText: '',
          isStreaming: true,
          pose: res.pose,
          stats: res.stats,
          citations: res.citations,
          actionDraft: res.actionDraft,
          meta: res.retrievalMeta,
        },
      ]);

      streamTimerRef.current = setInterval(() => {
        cursor = Math.min(tokens.length, cursor + 3);
        const partial = tokens.slice(0, cursor).join('');
        const done = cursor >= tokens.length;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...m, displayedText: partial, isStreaming: !done }
              : m
          )
        );

        if (done) {
          stopStream();
          setIsStreaming(false);
          speakText(res.answer);
          if (res.pose === 'celebrate' || res.pose === 'success') {
            haptics.success();
          } else {
            haptics.light();
          }
        }
      }, 24);
    }, 180);
  };

  const markDraftSaved = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, draftSaved: true } : m))
    );
    invalidateAskBuxIndex();
    setBuxPose('celebrate');
    haptics.success();
  };

  const buildExpenseFromDraft = (d: AskBuxExpenseDraft): Expense => {
    const now = new Date().toISOString();
    return {
      id: `ASK_${Date.now().toString(36)}`,
      amount: d.amount,
      vendor: d.vendor,
      category: (d.category || 'other') as ExpenseCategory,
      date: d.date,
      description: d.description || '',
      status: 'approved',
      isReimbursement: d.isReimbursement,
      currency: d.currency,
      paidBy: d.paidBy,
      split: d.split,
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSaveDraft = (msgId: string, draft: AskBuxActionDraft) => {
    if (draft.kind === 'expense') {
      const exp = buildExpenseFromDraft(draft);
      storageService.addExpense(exp);
      window.dispatchEvent(new CustomEvent('expenses-updated'));
      markDraftSaved(msgId);
      toast.success(`Logged ${formatCurrency(draft.amount, draft.currency)} at ${draft.vendor}`);
      return;
    }

    // Fuel draft: if vehicle + liters + odometer are all present, save directly; otherwise open prefilled form
    if (draft.vehicleId && draft.liters && draft.odometer) {
      const now = new Date().toISOString();
      const pricePerLiter = Number((draft.totalCost / draft.liters).toFixed(2));
      const expId = `FUEL_${Date.now().toString(36)}`;
      fuelService.addLog({
        id: crypto.randomUUID(),
        vehicleId: draft.vehicleId,
        date: draft.date,
        odometer: draft.odometer,
        liters: draft.liters,
        pricePerLiter,
        totalCost: draft.totalCost,
        isFullTank: true,
        station: draft.station,
        expenseId: expId,
        isExpenseAdded: true,
        createdAt: now,
      });
      storageService.addExpense({
        id: expId,
        date: draft.date,
        vendor: `Fuel (${draft.station})`,
        category: 'transportation',
        amount: draft.totalCost,
        currency: draft.currency,
        description: `Fuel refill: ${draft.liters}L @ ${formatCurrency(pricePerLiter, draft.currency)}/L (${draft.vehicleName})`,
        status: 'approved',
        isReimbursement: false,
        tags: ['Fuel', draft.vehicleName, draft.station],
        createdAt: now,
        updatedAt: now,
      });
      window.dispatchEvent(new CustomEvent('expenses-updated'));
      markDraftSaved(msgId);
      toast.success(`Logged ${formatCurrency(draft.totalCost, draft.currency)} fuel refill`);
    } else {
      haptics.selection();
      setEditingFuelDraft({ msgId, draft });
    }
  };

  const handleVoiceToggle = async () => {
    if (isListening) {
      stopSpeech();
      const finalSpoken = voiceTranscriptRef.current.trim();
      if (finalSpoken) {
        handleSend(finalSpoken);
      } else {
        setBuxPose('idle');
      }
      return;
    }

    if (isSearching || isStreaming) return;

    // 1. Native Android/iOS offline speech recognition
    if (Capacitor.isNativePlatform()) {
      try {
        setIsListening(true);
        setBuxPose('listening');
        haptics.medium();
        const res = await FinancialNotification.recognizeSpeech({
          prompt: 'Ask Bux or log an expense',
          language: 'en-IN',
          preferOffline: true,
        });
        setIsListening(false);
        const text = (res?.text || '').trim();
        if (text) {
          handleSend(text);
        } else {
          setBuxPose('idle');
        }
        return;
      } catch (err: any) {
        setIsListening(false);
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel')) {
          setBuxPose('idle');
          return;
        }
        // Fallback to Web Speech API
      }
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice input is not supported on this browser');
      return;
    }

    const hasPerm = await permissions.checkMicrophonePermission();
    if (!hasPerm) {
      await permissions.requestMicrophonePermission();
      const granted = await permissions.checkMicrophonePermission();
      if (!granted) {
        toast.error('Microphone permission is required for voice');
        return;
      }
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    voiceTranscriptRef.current = '';

    recognition.onstart = () => {
      setIsListening(true);
      setBuxPose('listening');
      haptics.medium();
    };

    recognition.onresult = (event: any) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
      }
      voiceTranscriptRef.current = combined;
      setInput(combined);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setBuxPose('idle');
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      const text = voiceTranscriptRef.current.trim();
      voiceTranscriptRef.current = '';
      if (text) {
        handleSend(text);
      } else {
        setBuxPose('idle');
      }
    };

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setBuxPose('idle');
    }
  };

  const statusText = isListening
    ? 'Listening'
    : isSearching
    ? 'Searching local ledger'
    : isStreaming
    ? 'Writing summary'
    : 'Offline assistant';

  return (
    <>
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Ask Bux"
      subtitle="On-device search across your money and life logs"
      snap="85%"
      footer={
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (!isSearching && !isStreaming && !isListening) {
                setBuxPose(e.target.value.trim().length > 0 ? 'listening' : 'idle');
              }
            }}
            placeholder={isListening ? 'Listening… speak now' : 'Ask or say "Log 450 Uber"'}
            className="flex-1 h-12 px-4 rounded-xl bg-surface-2 border border-border/50 text-foreground placeholder:text-muted-foreground type-body focus:outline-none focus:border-primary/60 transition-colors"
          />
          <button
            type="button"
            disabled={isSearching || isStreaming}
            onClick={handleVoiceToggle}
            aria-label={isListening ? 'Stop listening' : 'Talk to Bux'}
            className={cn(
              'h-12 w-12 shrink-0 rounded-xl border flex items-center justify-center active:scale-95 transition-all disabled:opacity-35',
              isListening
                ? 'bg-destructive/15 border-destructive/40 text-destructive'
                : 'bg-surface-2 border-border/50 text-foreground hover:bg-surface-3'
            )}
          >
            {isListening ? (
              <MicOff className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Mic className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="submit"
            disabled={!input.trim() || isSearching || isStreaming}
            aria-label="Send"
            className="h-12 w-12 shrink-0 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-35 active:scale-95 transition-transform"
          >
            <ArrowUp className="h-4 w-4" strokeWidth={2} />
          </button>
        </form>
      }
    >
      <div className="flex flex-col space-y-4">
        {/* Quiet Mascot Bar — Bux is the single expressive element */}
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-surface-2/60 border border-border/50">
          <div className="flex items-center gap-3 min-w-0">
            <Bux
              pose={buxPose}
              size={40}
              surface="surface"
              interactive
              decorative
              className="shrink-0"
            />
            <div className="min-w-0">
              <p className="type-label font-medium text-foreground truncate">
                {statusText}
              </p>
              <p className="type-micro text-muted-foreground truncate">
                Local hybrid index · Zero cloud sync
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                const next = !voiceReplies;
                setVoiceReplies(next);
                if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
              }}
              aria-label={voiceReplies ? 'Mute spoken replies' : 'Speak replies aloud'}
              className={cn(
                'h-8 w-8 rounded-lg flex items-center justify-center transition-colors',
                voiceReplies
                  ? 'bg-primary/15 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-surface-3/60'
              )}
            >
              {voiceReplies ? (
                <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
            </button>
            {messages.length > 1 && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset conversation"
                className="h-8 px-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-3/60 type-micro font-medium flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Suggested Prompts */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={isSearching || isStreaming}
              onClick={() => handleSend(p)}
              className="h-8 px-3 rounded-lg bg-surface-1 border border-border/60 hover:bg-surface-2 text-foreground type-micro font-medium whitespace-nowrap shrink-0 disabled:opacity-50 active:scale-[0.98] transition-all"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Message Stream */}
        <div
          ref={scrollRef}
          className="space-y-4 overflow-y-auto pr-1 pb-2 max-h-[46vh]"
        >
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const content =
                msg.role === 'bux' ? msg.displayedText ?? msg.text : msg.text;
              const showAttachments = msg.role === 'bux' && !msg.isStreaming;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className={cn(
                    'flex flex-col gap-2.5',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[88%] rounded-2xl px-4 py-3 type-body leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-sm'
                        : 'bg-surface-2/80 border border-border/50 text-muted-foreground rounded-bl-sm'
                    )}
                  >
                    {renderBoldText(content)}
                    {msg.isStreaming && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-primary/80 animate-pulse rounded-xs"
                      />
                    )}
                  </div>

                  {showAttachments && msg.stats && msg.stats.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex flex-wrap gap-2 max-w-[92%]"
                    >
                      {msg.stats.map((st) => (
                        <div
                          key={st.label}
                          className="px-3 py-2 rounded-xl bg-surface-1 border border-border/60"
                        >
                          <p className="type-micro text-muted-foreground">{st.label}</p>
                          <p className="type-label font-mono tabular-nums font-medium text-foreground mt-0.5">
                            {st.value}
                          </p>
                        </div>
                      ))}
                    </motion.div>
                  )}

                  {showAttachments && msg.citations && msg.citations.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: 0.04 }}
                      className="w-full space-y-1.5 max-w-[94%]"
                    >
                      {msg.citations.map((cit, idx) => (
                        <button
                          key={`${cit.id}-${idx}`}
                          type="button"
                          disabled={!cit.expenseRef}
                          onClick={() => {
                            if (cit.expenseRef && onSelectExpense) {
                              haptics.selection();
                              onSelectExpense(cit.expenseRef);
                              onOpenChange(false);
                            }
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-xl bg-surface-1 border border-border/60 hover:bg-surface-2/70 flex items-center justify-between gap-3 transition-colors disabled:opacity-90"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-8 w-8 rounded-lg bg-surface-2 text-muted-foreground flex items-center justify-center shrink-0">
                              <Receipt className="h-4 w-4" strokeWidth={1.5} />
                            </div>
                            <div className="min-w-0">
                              <p className="type-label font-medium text-foreground truncate">
                                {cit.title}
                              </p>
                              <p className="type-micro text-muted-foreground truncate">
                                {cit.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {cit.amount !== undefined && (
                              <span className="type-label font-mono tabular-nums font-medium text-foreground">
                                {formatCurrency(cit.amount, cit.currency || 'INR')}
                              </span>
                            )}
                            {cit.expenseRef && (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                            )}
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}

                  {showAttachments && msg.actionDraft && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="w-full max-w-[94%] rounded-xl bg-surface-1 border border-border/60 p-3 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-9 rounded-lg bg-surface-2 text-foreground flex items-center justify-center shrink-0">
                            {msg.actionDraft.kind === 'fuel' ? (
                              <Fuel className="h-4 w-4" strokeWidth={1.5} />
                            ) : (
                              <Receipt className="h-4 w-4" strokeWidth={1.5} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="type-label font-medium text-foreground truncate">
                              {msg.actionDraft.kind === 'fuel'
                                ? `Fuel · ${msg.actionDraft.station}`
                                : msg.actionDraft.vendor}
                            </p>
                            <p className="type-micro text-muted-foreground truncate">
                              {msg.actionDraft.kind === 'fuel'
                                ? `${msg.actionDraft.vehicleName} · ${msg.actionDraft.date}${msg.actionDraft.liters ? ` · ${msg.actionDraft.liters}L` : ''}`
                                : `${msg.actionDraft.category} · ${msg.actionDraft.date}${msg.actionDraft.isReimbursement ? ' · Claim' : ''}`}
                            </p>
                          </div>
                        </div>
                        <span className="type-title-s font-mono tabular-nums font-medium text-foreground shrink-0">
                          {formatCurrency(
                            msg.actionDraft.kind === 'fuel'
                              ? msg.actionDraft.totalCost
                              : msg.actionDraft.amount,
                            msg.actionDraft.currency
                          )}
                        </span>
                      </div>

                      {msg.draftSaved ? (
                        <div className="flex items-center gap-1.5 type-micro font-medium text-success">
                          <Check className="h-3.5 w-3.5" strokeWidth={2} />
                          <span>Saved to ledger</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveDraft(msg.id, msg.actionDraft!)}
                            className="flex-1 h-9 rounded-lg bg-primary text-primary-foreground type-micro font-medium flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>
                              {msg.actionDraft.kind === 'fuel' &&
                              (!msg.actionDraft.vehicleId || !msg.actionDraft.liters || !msg.actionDraft.odometer)
                                ? 'Complete & save'
                                : 'Save now'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              haptics.selection();
                              if (msg.actionDraft!.kind === 'expense') {
                                setEditingExpenseDraft({
                                  msgId: msg.id,
                                  expense: buildExpenseFromDraft(msg.actionDraft as AskBuxExpenseDraft),
                                });
                              } else {
                                setEditingFuelDraft({
                                  msgId: msg.id,
                                  draft: msg.actionDraft as AskBuxFuelDraft,
                                });
                              }
                            }}
                            className="h-9 px-3 rounded-lg bg-surface-2 border border-border/50 text-foreground type-micro font-medium flex items-center gap-1.5 active:scale-[0.98] transition-transform"
                          >
                            <Pencil className="h-3 w-3" strokeWidth={1.5} />
                            <span>Edit</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {showAttachments && msg.meta && (
                    <p className="type-micro font-mono text-subtle-foreground px-1">
                      {msg.meta}
                    </p>
                  )}
                </motion.div>
              );
            })}

            {isSearching && (
              <motion.div
                key="searching"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-surface-2/80 border border-border/50 w-fit"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:240ms]" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Sheet>

    {editingExpenseDraft && (
      <ExpenseForm
        open={!!editingExpenseDraft}
        onOpenChange={(o) => !o && setEditingExpenseDraft(null)}
        initialData={editingExpenseDraft.expense}
        onSubmit={(exp) => {
          storageService.addExpense(exp);
          window.dispatchEvent(new CustomEvent('expenses-updated'));
          markDraftSaved(editingExpenseDraft.msgId);
          setEditingExpenseDraft(null);
          toast.success('Expense saved');
        }}
        trigger={null}
      />
    )}

    {editingFuelDraft && (
      <VehicleLogForm
        open={!!editingFuelDraft}
        onOpenChange={(o) => !o && setEditingFuelDraft(null)}
        defaultVehicleId={editingFuelDraft.draft.vehicleId || mileageService.getVehicles()[0]?.id}
        prefill={{
          totalCost: editingFuelDraft.draft.totalCost,
          date: editingFuelDraft.draft.date,
          station: editingFuelDraft.draft.station,
          disableExpenseSync: false,
        }}
        onAddExpense={(exp) => {
          storageService.addExpense(exp);
        }}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent('expenses-updated'));
          markDraftSaved(editingFuelDraft.msgId);
          setEditingFuelDraft(null);
        }}
      />
    )}
    </>
  );
}
