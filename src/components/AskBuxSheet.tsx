import { useState, useRef, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import FinancialNotification from '@/lib/financial-notifications';
import { permissions } from '@/lib/permissions';
import { Expense, ExpenseCategory } from '@/types/expense';
import { BuxPose } from '@/components/brand/Bux';
import { Sheet } from '@/components/ui/m';
import {
  askBux,
  AskBuxActionDraft,
  AskBuxExpenseDraft,
  AskBuxFuelDraft,
  AskBuxResponse,
  executeEditedPlan,
  invalidateAskBuxIndex,
  logWrongAnswer,
  resetAskBuxContext,
} from '@/lib/rag/ask-bux-engine';
import { QueryPlan } from '@/lib/rag/schema';
import { storageService } from '@/lib/storage';
import { fuelService, mileageService } from '@/lib/modules-storage';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import { formatCurrency } from '@/lib/utils';
import { ExpenseForm } from '@/components/expense-form';
import { VehicleLogForm } from '@/components/vehicle-log-form';
import { AskBuxHeader } from './ask-bux/AskBuxHeader';
import { MessageList } from './ask-bux/MessageList';
import { Composer } from './ask-bux/Composer';
import { VoiceOverlay, VoiceState } from './ask-bux/VoiceOverlay';
import {
  AskBuxContextualLaunch,
  AskBuxMessage,
  clearPersistedMessages,
  loadAskBuxPrefs,
  loadPersistedMessages,
  saveAskBuxPrefs,
  savePersistedMessages,
} from './ask-bux/types';

interface AskBuxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectExpense?: (expense: Expense) => void;
  contextualLaunch?: AskBuxContextualLaunch | null;
}

const FEEDBACK_REASONS = [
  'Wrong number',
  'Wrong scope / date range',
  "Didn't understand",
  'Other',
];

function normalizeSpokenNumbers(text: string): string {
  const words: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
    sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  };
  return text
    .replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, n) => String(Math.round(parseFloat(n) * 1000)))
    .replace(/\b([a-z]+)\s+point\s+([a-z]+)\b/gi, (full, a, b) => {
      const va = words[a.toLowerCase()];
      const vb = words[b.toLowerCase()];
      return va !== undefined && vb !== undefined ? `${va}.${vb}` : full;
    })
    .replace(/\b(four|five|six|seven|eight|nine)\s+(fifty|twenty|thirty|forty)\b/gi, (_, a, b) =>
      String(words[a.toLowerCase()] * 100 + words[b.toLowerCase()])
    );
}

export function AskBuxSheet({
  open,
  onOpenChange,
  onSelectExpense,
  contextualLaunch,
}: AskBuxSheetProps) {
  const [prefs, setPrefs] = useState(() => loadAskBuxPrefs());
  const [messages, setMessages] = useState<AskBuxMessage[]>(() => loadPersistedMessages());
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [buxPose, setBuxPose] = useState<BuxPose>('idle');
  const [keyboardInset, setKeyboardInset] = useState(0);

  const [feedbackTarget, setFeedbackTarget] = useState<AskBuxMessage | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [editingExpenseDraft, setEditingExpenseDraft] = useState<{ msgId: string; expense: Expense } | null>(null);
  const [editingFuelDraft, setEditingFuelDraft] = useState<{ msgId: string; draft: AskBuxFuelDraft } | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<any>(null);
  const voiceTranscriptRef = useRef('');

  // Keyboard-aware visualViewport tracking
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onResize = () => {
      const diff = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardInset(diff);
    };
    vv.addEventListener('resize', onResize);
    onResize();
    return () => {
      vv.removeEventListener('resize', onResize);
      setKeyboardInset(0);
    };
  }, [open]);

  // Persist last 20 messages
  useEffect(() => {
    savePersistedMessages(messages);
  }, [messages]);

  // Handle contextual launch prompt ("Ask about this")
  useEffect(() => {
    if (open && contextualLaunch?.prompt) {
      handleSend(contextualLaunch.prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contextualLaunch?.prompt]);

  const stopStream = () => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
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
    setVoiceState('idle');
    setPartialTranscript('');
  };

  const speakSummary = (raw: string) => {
    if (!prefs.voiceReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const firstSentence = raw.replace(/\*\*/g, '').split(/(?<=[.!?])\s+/)[0] || raw;
      const utter = new SpeechSynthesisUtterance(firstSentence);
      utter.lang = 'en-IN';
      utter.rate = 1.05;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeaking(false);
    }
  };

  useEffect(() => {
    if (open) {
      invalidateAskBuxIndex();
      if (!isStreaming && voiceState !== 'listening') setBuxPose('idle');
    } else {
      stopStream();
      stopSpeech();
      stopSpeaking();
    }
    return () => {
      stopStream();
      stopSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleClearChat = () => {
    stopStream();
    stopSpeaking();
    resetAskBuxContext();
    clearPersistedMessages();
    setIsStreaming(false);
    setBuxPose('idle');
    setMessages([]);
    haptics.light();
  };

  const pushResponse = (queryText: string, res: AskBuxResponse) => {
    const msgId = `b-${Date.now()}`;
    const shouldStream = res.answer.length > 180;
    setBuxPose(res.pose);

    const baseMsg: AskBuxMessage = {
      id: msgId,
      role: 'bux',
      queryText,
      text: res.answer,
      displayedText: shouldStream ? '' : res.answer,
      isStreaming: shouldStream,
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
    };

    setMessages((prev) => [...prev, baseMsg]);

    if (!shouldStream) {
      speakSummary(res.answer);
      if (res.pose === 'celebrate' || res.pose === 'success') haptics.success();
      else haptics.light();
      return;
    }

    setIsStreaming(true);
    const tokens = res.answer.split(/(\s+)/);
    let cursor = 0;
    streamTimerRef.current = setInterval(() => {
      cursor = Math.min(tokens.length, cursor + 4);
      const partial = tokens.slice(0, cursor).join('');
      const done = cursor >= tokens.length;
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, displayedText: partial, isStreaming: !done } : m))
      );
      if (done) {
        stopStream();
        setIsStreaming(false);
        speakSummary(res.answer);
      }
    }, 20);
  };

  const handleSkipStream = (msgId: string) => {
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

  const handleApplyPlan = (plan: QueryPlan) => {
    haptics.selection();
    const res = executeEditedPlan(plan);
    pushResponse('Updated filter', res);
  };

  const finishVoiceTranscript = (raw: string) => {
    const normalized = normalizeSpokenNumbers(raw.trim());
    setVoiceState('idle');
    setPartialTranscript('');
    setBuxPose('idle');
    if (!normalized) {
      setVoiceState('no_speech');
      return;
    }
    const containsNumber = /\d/.test(normalized);
    if (prefs.autoSendVoice && !containsNumber) {
      handleSend(normalized);
    } else {
      setInput(normalized);
      inputRef.current?.focus();
    }
  };

  const startVoice = async () => {
    if (isStreaming) return;
    setPartialTranscript('');

    if (Capacitor.isNativePlatform()) {
      try {
        setVoiceState('listening');
        setBuxPose('listening');
        haptics.medium();
        const res = await FinancialNotification.recognizeSpeech({
          prompt: 'Ask Bux or log an expense',
          language: 'en-IN',
          preferOffline: true,
        });
        finishVoiceTranscript(res?.text || '');
        return;
      } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('permission')) {
          setVoiceState('permission_denied');
          setBuxPose('error');
          return;
        }
        if (msg.includes('cancel')) {
          setVoiceState('idle');
          setBuxPose('idle');
          return;
        }
      }
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceState('no_speech');
      return;
    }

    const hasPerm = await permissions.checkMicrophonePermission();
    if (!hasPerm) {
      await permissions.requestMicrophonePermission();
      const granted = await permissions.checkMicrophonePermission();
      if (!granted) {
        setVoiceState('permission_denied');
        setBuxPose('error');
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
      setVoiceState('listening');
      setBuxPose('listening');
      haptics.medium();
    };

    recognition.onresult = (event: any) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
      }
      voiceTranscriptRef.current = combined;
      setPartialTranscript(normalizeSpokenNumbers(combined));
    };

    recognition.onerror = (e: any) => {
      recognitionRef.current = null;
      if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') {
        setVoiceState('permission_denied');
        setBuxPose('error');
      } else {
        setVoiceState('no_speech');
        setBuxPose('idle');
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      const finalTxt = voiceTranscriptRef.current;
      voiceTranscriptRef.current = '';
      if (finalTxt.trim()) {
        finishVoiceTranscript(finalTxt);
      } else {
        setVoiceState('no_speech');
        setBuxPose('idle');
      }
    };

    try {
      recognition.start();
    } catch {
      setVoiceState('no_speech');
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
      toast.success(`Logged ${formatCurrency(draft.amount, draft.currency)} at ${draft.vendor}`, {
        duration: 6000,
        action: { label: 'Undo', onClick: () => handleUndoSavedDraft(msgId, { expenseId: exp.id }) },
      });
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
      toast.success(`Logged ${formatCurrency(draft.totalCost, draft.currency)} fuel refill`, {
        duration: 6000,
        action: { label: 'Undo', onClick: () => handleUndoSavedDraft(msgId, { expenseId: expId, fuelLogId }) },
      });
    } else {
      haptics.selection();
      setEditingFuelDraft({ msgId, draft });
    }
  };

  // Contextual chips above composer from latest Bux message
  const lastBuxMsg = [...messages].reverse().find((m) => m.role === 'bux');
  const composerChips =
    messages.length > 0 && lastBuxMsg?.followUps?.length
      ? lastBuxMsg.followUps
      : messages.length > 0
      ? ['This month spend', 'Unpaid claims', 'Who owes me?']
      : [];

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        snap="full"
        contentClassName="flex flex-col overflow-hidden px-0 pb-0"
      >
        <div
          className="flex flex-col flex-1 min-h-0"
          style={{ paddingBottom: keyboardInset > 0 ? `${keyboardInset}px` : undefined }}
        >
          <AskBuxHeader
            pose={buxPose}
            voiceReplies={prefs.voiceReplies}
            isSpeaking={isSpeaking}
            autoSendVoice={prefs.autoSendVoice}
            hasMessages={messages.length > 0}
            onToggleVoiceReplies={() => {
              const next = { ...prefs, voiceReplies: !prefs.voiceReplies };
              setPrefs(next);
              saveAskBuxPrefs(next);
              if (!next.voiceReplies) stopSpeaking();
            }}
            onStopSpeaking={stopSpeaking}
            onToggleAutoSendVoice={() => {
              const next = { ...prefs, autoSendVoice: !prefs.autoSendVoice };
              setPrefs(next);
              saveAskBuxPrefs(next);
            }}
            onClearChat={handleClearChat}
            onOpenHelp={() => setHelpOpen(true)}
          />

          <MessageList
            messages={messages}
            onSelectPrompt={(q) => handleSend(q)}
            onApplyPlan={handleApplyPlan}
            onSelectExpense={(exp) => {
              onSelectExpense?.(exp);
              onOpenChange(false);
            }}
            onFlagWrong={(msg) => setFeedbackTarget(msg)}
            onSkipStream={handleSkipStream}
            onSaveDraft={handleSaveDraft}
            onEditDraftFull={(msgId, d) => {
              if (d.kind === 'expense') {
                setEditingExpenseDraft({ msgId, expense: buildExpenseFromDraft(d) });
              } else {
                setEditingFuelDraft({ msgId, draft: d });
              }
            }}
            onUndoDraft={handleUndoSavedDraft}
            onOpenHelp={() => setHelpOpen(true)}
          />

          <VoiceOverlay
            state={voiceState}
            partialTranscript={partialTranscript}
            onCancel={stopSpeech}
            onDone={() => {
              const txt = partialTranscript || voiceTranscriptRef.current;
              stopSpeech();
              finishVoiceTranscript(txt);
            }}
            onRetry={startVoice}
          />

          <Composer
            value={input}
            onChange={(val) => {
              setInput(val);
              if (!isStreaming && voiceState !== 'listening') {
                setBuxPose(val.trim().length > 0 ? 'listening' : 'idle');
              }
            }}
            onSend={() => handleSend()}
            onStartVoice={startVoice}
            isListening={voiceState === 'listening'}
            disabled={isStreaming}
            contextualChips={composerChips}
            onSelectChip={(chip) => handleSend(chip)}
            inputRef={inputRef}
          />
        </div>
      </Sheet>

      {/* Feedback Sheet ("Wrong answer?") */}
      <Sheet
        open={!!feedbackTarget}
        onOpenChange={(o) => !o && setFeedbackTarget(null)}
        title="What went wrong?"
        subtitle="Saved locally to improve Ask Bux test cases"
      >
        <div className="space-y-2 pb-2">
          {FEEDBACK_REASONS.map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => {
                if (!feedbackTarget?.queryText || !feedbackTarget?.rawResponse) return;
                logWrongAnswer(feedbackTarget.queryText, feedbackTarget.rawResponse, reason);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === feedbackTarget.id ? { ...m, flaggedWrong: true } : m
                  )
                );
                setFeedbackTarget(null);
                toast.info('Feedback logged locally');
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left type-label font-medium text-foreground"
            >
              {reason}
            </button>
          ))}
        </div>
      </Sheet>

      {/* Help / What can I ask Sheet */}
      <Sheet
        open={helpOpen}
        onOpenChange={setHelpOpen}
        title="What can I ask?"
        subtitle="Everything runs offline on your device"
      >
        <div className="space-y-3 pb-2 type-label text-muted-foreground">
          <p><strong className="text-foreground">Spending:</strong> &ldquo;How much did I spend on food this month?&rdquo;, &ldquo;Uber vs Zomato&rdquo;, &ldquo;Top 5 expenses&rdquo;</p>
          <p><strong className="text-foreground">Claims &amp; Splits:</strong> &ldquo;Which claims are unpaid?&rdquo;, &ldquo;Who owes me money?&rdquo;</p>
          <p><strong className="text-foreground">Garage &amp; Life:</strong> &ldquo;Average Honda City mileage&rdquo;, &ldquo;Best dining spots&rdquo;, &ldquo;Total workout minutes&rdquo;</p>
          <p><strong className="text-foreground">Quick Log:</strong> &ldquo;Log ₹450 Uber today&rdquo;, &ldquo;Fill ₹1500 petrol at Shell&rdquo;</p>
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
