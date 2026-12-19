import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUp,
  Check,
  ChevronRight,
  Flag,
  Fuel,
  Info,
  Mic,
  MicOff,
  Pencil,
  Receipt,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
  AskBuxResponse,
  ClarificationOption,
  executeEditedPlan,
  invalidateAskBuxIndex,
  logWrongAnswer,
  resetAskBuxContext,
  ScopeChip,
} from '@/lib/rag/ask-bux-engine';
import { ComposedAnswer } from '@/lib/rag/composer';
import { QueryPlan } from '@/lib/rag/schema';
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
  queryText?: string;
  text: string;
  displayedText?: string;
  isStreaming?: boolean;
  pose?: BuxPose;
  stats?: { label: string; value: string }[];
  citations?: AskBuxCitation[];
  plan?: QueryPlan;
  scopeChips?: ScopeChip[];
  howIGotThis?: ComposedAnswer['howIGotThis'];
  followUps?: string[];
  clarification?: { question: string; options: ClarificationOption[] };
  actionDraft?: AskBuxActionDraft;
  savedRecordIds?: { expenseId?: string; fuelLogId?: string };
  flaggedWrong?: boolean;
  meta?: string;
  rawResponse?: AskBuxResponse;
}

interface AskBuxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectExpense?: (expense: Expense) => void;
}

const SUGGESTED_PROMPTS = [
  'Safe to spend today',
  'How much did I spend this month?',
  'Log ₹450 Uber today',
  'Unpaid claims',
  'Who owes me',
];

const WELCOME_MSG: ChatMessage = {
  id: 'welcome',
  role: 'bux',
  pose: 'idle',
  text: 'Ask about your spend, claims, splits, fuel, dining, gym, or watchlist — or say "Log 450 Uber" to create an entry.',
  displayedText:
    'Ask about your spend, claims, splits, fuel, dining, gym, or watchlist — or say "Log 450 Uber" to create an entry.',
  isStreaming: false,
};

function normalizeSpokenNumbers(text: string): string {
  const words: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  };
  return text
    .replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, n) => String(Math.round(parseFloat(n) * 1000)))
    .replace(/\b(four|five|six|seven|eight|nine)\s+(fifty|twenty|thirty|forty)\b/gi, (_, a, b) =>
      String(words[a.toLowerCase()] * 100 + words[b.toLowerCase()])
    );
}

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
  const [isStreaming, setIsStreaming] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(false);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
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
      // ignore
    }
  };

  useEffect(() => {
    if (open) {
      invalidateAskBuxIndex();
      if (!isStreaming && !isListening) setBuxPose('idle');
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
  }, [messages]);

  const handleReset = () => {
    stopStream();
    resetAskBuxContext();
    setIsStreaming(false);
    setBuxPose('idle');
    setMessages([WELCOME_MSG]);
    haptics.light();
  };

  const pushResponse = (queryText: string, res: AskBuxResponse) => {
    const msgId = `b-${Date.now()}`;
    const shouldStream = res.answer.length > 180;
    setBuxPose(res.pose);

    if (!shouldStream) {
      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: 'bux',
          queryText,
          text: res.answer,
          displayedText: res.answer,
          isStreaming: false,
          pose: res.pose,
          stats: res.stats,
          citations: res.citations,
          plan: res.plan,
          scopeChips: res.scopeChips,
          howIGotThis: res.howIGotThis,
          followUps: res.followUps,
          clarification: res.clarification,
          actionDraft: res.actionDraft,
          meta: res.retrievalMeta,
          rawResponse: res,
        },
      ]);
      speakText(res.answer);
      if (res.pose === 'celebrate' || res.pose === 'success') haptics.success();
      else haptics.light();
      return;
    }

    setIsStreaming(true);
    const tokens = res.answer.split(/(\s+)/);
    let cursor = 0;

    setMessages((prev) => [
      ...prev,
      {
        id: msgId,
        role: 'bux',
        queryText,
        text: res.answer,
        displayedText: '',
        isStreaming: true,
        pose: res.pose,
        stats: res.stats,
        citations: res.citations,
        plan: res.plan,
        scopeChips: res.scopeChips,
        howIGotThis: res.howIGotThis,
        followUps: res.followUps,
        clarification: res.clarification,
        actionDraft: res.actionDraft,
        meta: res.retrievalMeta,
        rawResponse: res,
      },
    ]);

    streamTimerRef.current = setInterval(() => {
      cursor = Math.min(tokens.length, cursor + 4);
      const partial = tokens.slice(0, cursor).join('');
      const done = cursor >= tokens.length;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, displayedText: partial, isStreaming: !done } : m
        )
      );

      if (done) {
        stopStream();
        setIsStreaming(false);
        speakText(res.answer);
        if (res.pose === 'celebrate' || res.pose === 'success') haptics.success();
        else haptics.light();
      }
    }, 20);
  };

  const skipStreaming = (msgId: string) => {
    stopStream();
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.isStreaming ? { ...m, displayedText: m.text, isStreaming: false } : m
      )
    );
  };

  const handleSend = (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || isStreaming) return;

    haptics.selection();
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: query }]);

    const res = askBux(query);
    pushResponse(query, res);
  };

  const handleScopeChipEdit = (chip: ScopeChip) => {
    haptics.selection();
    const res = executeEditedPlan(chip.updatedPlan);
    pushResponse(`Removed filter: ${chip.label}`, res);
  };

  const handleVoiceToggle = async () => {
    if (isListening) {
      stopSpeech();
      setBuxPose('idle');
      return;
    }
    if (isStreaming) return;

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
        setBuxPose('idle');
        const text = normalizeSpokenNumbers((res?.text || '').trim());
        if (text) {
          setInput(text);
        }
        return;
      } catch (err: any) {
        setIsListening(false);
        setBuxPose('idle');
        if (String(err?.message || '').toLowerCase().includes('cancel')) return;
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
      const normalized = normalizeSpokenNumbers(combined);
      voiceTranscriptRef.current = normalized;
      setInput(normalized);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setBuxPose('idle');
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      setBuxPose('idle');
      recognitionRef.current = null;
    };

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setBuxPose('idle');
    }
  };

  const markDraftSaved = (msgId: string, savedRecordIds: { expenseId?: string; fuelLogId?: string }) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, savedRecordIds } : m))
    );
    invalidateAskBuxIndex();
    setBuxPose('celebrate');
    haptics.success();
  };

  const handleUndoSavedDraft = (msgId: string, ids: { expenseId?: string; fuelLogId?: string }) => {
    if (ids.expenseId) storageService.deleteExpense(ids.expenseId);
    if (ids.fuelLogId) fuelService.deleteLog(ids.fuelLogId);
    window.dispatchEvent(new CustomEvent('expenses-updated'));
    invalidateAskBuxIndex();
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, savedRecordIds: undefined } : m))
    );
    haptics.light();
    toast.info('Entry undone');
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
      markDraftSaved(msgId, { expenseId: exp.id });
      toast.success(`Logged ${formatCurrency(draft.amount, draft.currency)} at ${draft.vendor}`);
      return;
    }

    if (draft.vehicleId && draft.liters && draft.odometer) {
      const now = new Date().toISOString();
      const pricePerLiter = Number((draft.totalCost / draft.liters).toFixed(2));
      const expId = `FUEL_${Date.now().toString(36)}`;
      const fuelLogId = crypto.randomUUID();
      fuelService.addLog({
        id: fuelLogId,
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
      markDraftSaved(msgId, { expenseId: expId, fuelLogId });
      toast.success(`Logged ${formatCurrency(draft.totalCost, draft.currency)} fuel refill`);
    } else {
      haptics.selection();
      setEditingFuelDraft({ msgId, draft });
    }
  };

  const statusText = isListening
    ? 'Listening — edit transcript below'
    : isStreaming
    ? 'Writing summary (tap to skip)'
    : 'Offline assistant';

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title="Ask Bux"
        subtitle="Deterministic queries over your local ledger"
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
                if (!isStreaming && !isListening) {
                  setBuxPose(e.target.value.trim().length > 0 ? 'listening' : 'idle');
                }
              }}
              placeholder={isListening ? 'Listening… edit before sending' : 'Ask or say "Log 450 Uber"'}
              className="flex-1 h-12 px-4 rounded-xl bg-surface-2 border border-border/50 text-foreground placeholder:text-muted-foreground type-body focus:outline-none focus:border-primary/60 transition-colors"
            />
            <button
              type="button"
              disabled={isStreaming}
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
              disabled={!input.trim() || isStreaming}
              aria-label="Send"
              className="h-12 w-12 shrink-0 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-35 active:scale-95 transition-transform"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2} />
            </button>
          </form>
        }
      >
        <div className="flex flex-col h-full min-h-0 space-y-3">
          {/* Mascot Bar */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-surface-2/60 border border-border/50 shrink-0">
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
                <p className="type-label font-medium text-foreground truncate">{statusText}</p>
                <p className="type-micro text-muted-foreground truncate">
                  Zero cloud sync · Verified math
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
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 shrink-0">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={isStreaming}
                onClick={() => handleSend(p)}
                className="h-8 px-3 rounded-lg bg-surface-1 border border-border/60 hover:bg-surface-2 text-foreground type-micro font-medium whitespace-nowrap shrink-0 disabled:opacity-50 active:scale-[0.98] transition-all"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Keyboard-aware Flex Message Stream */}
          <div ref={scrollRef} className="flex-1 min-h-0 space-y-4 overflow-y-auto pr-1 pb-2">
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                const content = msg.role === 'bux' ? msg.displayedText ?? msg.text : msg.text;
                const showAttachments = msg.role === 'bux' && !msg.isStreaming;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14, ease: 'easeOut' }}
                    className={cn(
                      'flex flex-col gap-2',
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    )}
                  >
                    <div
                      onClick={() => msg.isStreaming && skipStreaming(msg.id)}
                      className={cn(
                        'max-w-[90%] rounded-2xl px-4 py-3 type-body leading-relaxed',
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground rounded-br-sm'
                          : 'bg-surface-2/80 border border-border/50 text-muted-foreground rounded-bl-sm',
                        msg.isStreaming && 'cursor-pointer'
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

                    {/* Editable Scope Chips */}
                    {showAttachments && msg.scopeChips && msg.scopeChips.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-w-[94%]">
                        {msg.scopeChips.map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => handleScopeChipEdit(chip)}
                            className="h-7 px-2.5 rounded-lg bg-surface-1 border border-border/60 hover:bg-surface-2 type-micro text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                          >
                            <span>{chip.label}</span>
                            {chip.removable && <X className="h-3 w-3 opacity-60" />}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Clarification Options */}
                    {showAttachments && msg.clarification && (
                      <div className="flex flex-wrap gap-2 max-w-[92%]">
                        {msg.clarification.options.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => handleSend(opt.patchedQuery)}
                            className="h-8 px-3 rounded-lg bg-primary/10 border border-primary/30 text-primary type-micro font-medium active:scale-95 transition-transform"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Stat Tiles */}
                    {showAttachments && msg.stats && msg.stats.length > 0 && (
                      <div className="flex flex-wrap gap-2 max-w-[92%]">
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
                      </div>
                    )}

                    {/* Citations */}
                    {showAttachments && msg.citations && msg.citations.length > 0 && (
                      <div className="w-full space-y-1.5 max-w-[94%]">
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
                      </div>
                    )}

                    {/* Action Draft Card with Missing Fields & Undo */}
                    {showAttachments && msg.actionDraft && (
                      <div className="w-full max-w-[94%] rounded-xl bg-surface-1 border border-border/60 p-3 space-y-3">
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

                        {msg.actionDraft.missingFields.length > 0 && !msg.savedRecordIds && (
                          <p className="type-micro text-warning">
                            Missing: {msg.actionDraft.missingFields.join(', ')}
                          </p>
                        )}

                        {msg.savedRecordIds ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 type-micro font-medium text-success">
                              <Check className="h-3.5 w-3.5" strokeWidth={2} />
                              <span>Saved to ledger</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUndoSavedDraft(msg.id, msg.savedRecordIds!)}
                              className="h-7 px-2.5 rounded-lg bg-surface-2 border border-border/50 text-foreground type-micro font-medium inline-flex items-center gap-1 active:scale-95"
                            >
                              <Undo2 className="h-3 w-3" />
                              <span>Undo</span>
                            </button>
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
                                msg.actionDraft.missingFields.length > 0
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
                      </div>
                    )}

                    {/* How I got this + Wrong Answer? */}
                    {showAttachments && msg.id !== 'welcome' && (
                      <div className="flex flex-col gap-1.5 w-full max-w-[94%]">
                        <div className="flex items-center gap-3 px-1">
                          {msg.howIGotThis && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAuditId((cur) => (cur === msg.id ? null : msg.id))
                              }
                              className="type-micro text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                            >
                              <Info className="h-3 w-3" />
                              <span>How I got this</span>
                            </button>
                          )}
                          {msg.queryText && msg.rawResponse && (
                            <button
                              type="button"
                              disabled={msg.flaggedWrong}
                              onClick={() => {
                                logWrongAnswer(msg.queryText!, msg.rawResponse!);
                                setMessages((prev) =>
                                  prev.map((m) =>
                                    m.id === msg.id ? { ...m, flaggedWrong: true } : m
                                  )
                                );
                                toast.info('Logged for Ask Bux test suite');
                              }}
                              className="type-micro text-muted-foreground hover:text-foreground inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Flag className="h-3 w-3" />
                              <span>{msg.flaggedWrong ? 'Logged' : 'Wrong answer?'}</span>
                            </button>
                          )}
                        </div>

                        {expandedAuditId === msg.id && msg.howIGotThis && (
                          <div className="rounded-xl bg-surface-1 border border-border/60 p-3 space-y-1 type-micro text-muted-foreground">
                            <p>
                              <strong className="text-foreground">Module:</strong> {msg.howIGotThis.module} ·{' '}
                              <strong className="text-foreground">Range:</strong> {msg.howIGotThis.dateRange} ·{' '}
                              <strong className="text-foreground">Rows:</strong> {msg.howIGotThis.matchedCount}
                            </p>
                            {msg.howIGotThis.filters.length > 0 && (
                              <p>
                                <strong className="text-foreground">Filters:</strong>{' '}
                                {msg.howIGotThis.filters.join(', ')}
                              </p>
                            )}
                            {msg.howIGotThis.assumptions.length > 0 && (
                              <p>
                                <strong className="text-foreground">Assumptions:</strong>{' '}
                                {msg.howIGotThis.assumptions.join(' · ')}
                              </p>
                            )}
                          </div>
                        )}

                        {msg.followUps && msg.followUps.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {msg.followUps.map((fu) => (
                              <button
                                key={fu}
                                type="button"
                                onClick={() => handleSend(fu)}
                                className="h-7 px-2.5 rounded-lg bg-surface-1 border border-border/60 hover:bg-surface-2 type-micro text-foreground transition-colors"
                              >
                                {fu}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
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
            markDraftSaved(editingExpenseDraft.msgId, { expenseId: exp.id });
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
          defaultVehicleId={
            editingFuelDraft.draft.vehicleId || mileageService.getVehicles()[0]?.id
          }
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
            markDraftSaved(editingFuelDraft.msgId, {});
            setEditingFuelDraft(null);
          }}
        />
      )}
    </>
  );
}
