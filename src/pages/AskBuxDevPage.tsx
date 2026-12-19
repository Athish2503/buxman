import { useState } from 'react';
import { AskBuxHeader } from '@/components/ask-bux/AskBuxHeader';
import { EmptyState } from '@/components/ask-bux/EmptyState';
import { AnswerCard } from '@/components/ask-bux/AnswerCard';
import { DraftCard } from '@/components/ask-bux/DraftCard';
import { FollowUpChips } from '@/components/ask-bux/FollowUpChips';
import { VoiceOverlay, VoiceState } from '@/components/ask-bux/VoiceOverlay';
import { Composer } from '@/components/ask-bux/Composer';
import { AskBuxMessage } from '@/components/ask-bux/types';

const MOCK_SUM_MSG: AskBuxMessage = {
  id: 'm1',
  role: 'bux',
  queryText: 'How much did I spend on food this month?',
  text: '**₹4,850** across **11** expenses entries in Dec 2026 (Meals & Dining).',
  pose: 'success',
  stats: [
    { label: 'Total', value: '₹4,850' },
    { label: 'Entries', value: '11' },
    { label: 'Average', value: '₹441' },
  ],
  plan: {
    module: 'expenses',
    metric: 'sum',
    field: 'amount',
    filters: [{ field: 'category', op: 'eq', value: 'meals' }],
    dateRange: { start: '2026-12-01', end: '2026-12-31', label: 'Dec 2026' },
  },
  scopeChips: [
    {
      id: 'date',
      label: 'Dec 2026',
      removable: true,
      updatedPlan: { module: 'expenses', metric: 'sum', field: 'amount', filters: [] },
    },
    {
      id: 'filter-0',
      label: 'meals',
      removable: true,
      updatedPlan: { module: 'expenses', metric: 'sum', field: 'amount', filters: [] },
    },
    {
      id: 'net-reimb',
      label: 'Net of reimbursements',
      removable: true,
      updatedPlan: { module: 'expenses', metric: 'sum', field: 'amount', filters: [], grossSpend: true },
    },
  ],
  howIGotThis: {
    module: 'expenses',
    dateRange: 'Dec 2026',
    filters: ['category eq meals'],
    assumptions: ['Income credits excluded', 'Net of reimbursements', 'Your share on split bills'],
    matchedCount: 11,
  },
  citations: [
    { id: 'c1', title: 'Truffles', subtitle: 'Meals & Dining · 2026-12-08', amount: 1200, currency: 'INR' },
    { id: 'c2', title: 'Zomato', subtitle: 'Meals & Dining · 2026-12-05', amount: 650, currency: 'INR' },
    { id: 'c3', title: 'Blue Tokai', subtitle: 'Meals & Dining · 2026-12-03', amount: 350, currency: 'INR' },
    { id: 'c4', title: 'Third Wave', subtitle: 'Meals & Dining · 2026-12-01', amount: 290, currency: 'INR' },
  ],
  followUps: ['What about last month?', 'By category', 'Top 5'],
};

const MOCK_COMPARE_MSG: AskBuxMessage = {
  id: 'm2',
  role: 'bux',
  queryText: 'Uber vs Zomato this month',
  text: '**₹1,450** (Uber) vs **₹980** (Zomato) — difference of **₹470**.',
  pose: 'success',
  plan: { module: 'expenses', metric: 'compare', field: 'amount', filters: [] },
  stats: [
    { label: 'Uber', value: '₹1,450' },
    { label: 'Zomato', value: '₹980' },
  ],
};

export default function AskBuxDevPage() {
  const [width, setWidth] = useState<360 | 412>(360);
  const [voiceState, setVoiceState] = useState<VoiceState>('listening');
  const [composerVal, setComposerVal] = useState('');

  return (
    <div className="min-h-screen bg-background p-4 flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setWidth(360)}
          className={`h-9 px-3 rounded-xl text-xs font-medium ${width === 360 ? 'bg-primary text-primary-foreground' : 'bg-surface-2'}`}
        >
          360px
        </button>
        <button
          type="button"
          onClick={() => setWidth(412)}
          className={`h-9 px-3 rounded-xl text-xs font-medium ${width === 412 ? 'bg-primary text-primary-foreground' : 'bg-surface-2'}`}
        >
          412px
        </button>
        {(['listening', 'permission_denied', 'no_speech'] as VoiceState[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setVoiceState(s)}
            className={`h-9 px-3 rounded-xl text-xs font-medium ${voiceState === s ? 'bg-primary text-primary-foreground' : 'bg-surface-2'}`}
          >
            Voice: {s}
          </button>
        ))}
      </div>

      <div
        className="w-full rounded-3xl bg-surface-1 border border-border/60 overflow-hidden shadow-lg flex flex-col"
        style={{ maxWidth: `${width}px` }}
      >
        <AskBuxHeader
          pose="idle"
          voiceReplies={false}
          isSpeaking={false}
          autoSendVoice={false}
          hasMessages
          onToggleVoiceReplies={() => {}}
          onStopSpeaking={() => {}}
          onToggleAutoSendVoice={() => {}}
          onClearChat={() => {}}
          onOpenHelp={() => {}}
        />

        <div className="p-4 space-y-6">
          <section className="space-y-2">
            <p className="type-micro uppercase text-muted-foreground">1. Answer-first + Scope + Citations</p>
            <AnswerCard msg={MOCK_SUM_MSG} onApplyPlan={() => {}} />
            <FollowUpChips followUps={MOCK_SUM_MSG.followUps} onSelectQuery={() => {}} />
          </section>

          <section className="space-y-2">
            <p className="type-micro uppercase text-muted-foreground">2. Compare Delta Pill</p>
            <AnswerCard msg={MOCK_COMPARE_MSG} onApplyPlan={() => {}} />
          </section>

          <section className="space-y-2">
            <p className="type-micro uppercase text-muted-foreground">3. Fuel Draft (Missing Fields)</p>
            <DraftCard
              draft={{
                kind: 'fuel',
                totalCost: 1500,
                station: 'Shell',
                date: '2026-12-19',
                vehicleId: 'v1',
                vehicleName: 'Honda City',
                currency: 'INR',
                missingFields: ['liters', 'odometer'],
              }}
              onSave={() => {}}
              onEditFull={() => {}}
              onUndo={() => {}}
            />
          </section>

          <section className="space-y-2">
            <p className="type-micro uppercase text-muted-foreground">4. Saved + Undo Row</p>
            <DraftCard
              draft={{
                kind: 'expense',
                amount: 450,
                vendor: 'Uber',
                category: 'transportation',
                date: '2026-12-19',
                isReimbursement: false,
                currency: 'INR',
                missingFields: [],
              }}
              savedRecordIds={{ expenseId: 'exp_1' }}
              onSave={() => {}}
              onEditFull={() => {}}
              onUndo={() => {}}
            />
          </section>

          <section className="space-y-2">
            <p className="type-micro uppercase text-muted-foreground">5. Empty State</p>
            <EmptyState onSelectPrompt={() => {}} />
          </section>
        </div>

        <VoiceOverlay
          state={voiceState}
          partialTranscript="How much did I spend on Uber"
          onCancel={() => {}}
          onDone={() => {}}
          onRetry={() => {}}
        />

        <Composer
          value={composerVal}
          onChange={setComposerVal}
          onSend={() => setComposerVal('')}
          onStartVoice={() => {}}
          isListening={voiceState === 'listening'}
          contextualChips={['Compare to last month', 'By category']}
          onSelectChip={() => {}}
        />
      </div>
    </div>
  );
}
