import { useState } from 'react';
import { AlertTriangle, Check, Fuel, Pencil, Receipt, Undo2 } from 'lucide-react';
import {
  AskBuxActionDraft,
  AskBuxExpenseDraft,
  AskBuxFuelDraft,
} from '@/lib/rag/ask-bux-engine';
import { formatCurrency, cn } from '@/lib/utils';

interface DraftCardProps {
  draft: AskBuxActionDraft;
  savedRecordIds?: { expenseId?: string; fuelLogId?: string };
  onSave: (updatedDraft: AskBuxActionDraft) => void;
  onEditFull: (updatedDraft: AskBuxActionDraft) => void;
  onUndo: (ids: { expenseId?: string; fuelLogId?: string }) => void;
}

export function DraftCard({
  draft,
  savedRecordIds,
  onSave,
  onEditFull,
  onUndo,
}: DraftCardProps) {
  const [localDraft, setLocalDraft] = useState<AskBuxActionDraft>(draft);
  const [editingField, setEditingField] = useState<string | null>(null);

  if (savedRecordIds) {
    const title =
      localDraft.kind === 'fuel'
        ? `Fuel · ${localDraft.station}`
        : localDraft.vendor;
    const amt =
      localDraft.kind === 'fuel' ? localDraft.totalCost : localDraft.amount;

    return (
      <div className="w-full rounded-2xl bg-success/10 border border-success/25 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Check className="h-4 w-4 text-success shrink-0" />
          <span className="type-label font-medium text-foreground truncate">
            Saved {formatCurrency(amt, localDraft.currency)} · {title}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onUndo(savedRecordIds)}
          className="min-h-[36px] px-2.5 rounded-xl bg-surface-1 border border-border/60 text-foreground type-micro font-medium inline-flex items-center gap-1 shrink-0"
        >
          <Undo2 className="h-3.5 w-3.5" />
          <span>Undo</span>
        </button>
      </div>
    );
  }

  const isFuel = localDraft.kind === 'fuel';
  const expDraft = !isFuel ? (localDraft as AskBuxExpenseDraft) : null;
  const fuelDraft = isFuel ? (localDraft as AskBuxFuelDraft) : null;

  const isValid = isFuel
    ? Boolean(
        fuelDraft &&
          fuelDraft.totalCost > 0 &&
          fuelDraft.liters &&
          fuelDraft.liters > 0 &&
          fuelDraft.odometer &&
          fuelDraft.odometer > 0 &&
          fuelDraft.vehicleId
      )
    : Boolean(expDraft && expDraft.amount > 0 && expDraft.vendor.trim().length > 0);

  return (
    <div className="w-full rounded-2xl bg-surface-1 border border-border/70 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            {isFuel ? <Fuel className="h-4 w-4" /> : <Receipt className="h-4 w-4" />}
          </span>
          <p className="type-label font-semibold text-foreground truncate">
            {isFuel ? 'Log this fuel refill?' : 'Log this expense?'}
          </p>
        </div>
        <span className="type-title-s font-mono tabular-nums text-foreground shrink-0">
          {formatCurrency(
            isFuel ? fuelDraft!.totalCost : expDraft!.amount,
            localDraft.currency
          )}
        </span>
      </div>

      {/* Editable field chips */}
      <div className="flex flex-wrap gap-1.5">
        {expDraft && (
          <>
            <span className="px-2.5 py-1 rounded-xl bg-surface-2 type-micro text-foreground">
              {expDraft.vendor}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-surface-2 type-micro text-muted-foreground">
              {expDraft.category}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-surface-2 type-micro text-muted-foreground">
              {expDraft.date}
            </span>
            <button
              type="button"
              onClick={() =>
                setLocalDraft({ ...expDraft, isReimbursement: !expDraft.isReimbursement })
              }
              className={cn(
                'px-2.5 py-1 rounded-xl type-micro font-medium border transition-colors',
                expDraft.isReimbursement
                  ? 'bg-primary/15 border-primary/30 text-primary'
                  : 'bg-surface-2 border-transparent text-muted-foreground'
              )}
            >
              {expDraft.isReimbursement ? 'Claim: Yes' : 'Personal'}
            </button>
          </>
        )}

        {fuelDraft && (
          <>
            <span className="px-2.5 py-1 rounded-xl bg-surface-2 type-micro text-foreground">
              {fuelDraft.station}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-surface-2 type-micro text-muted-foreground">
              {fuelDraft.date}
            </span>
            <button
              type="button"
              onClick={() => setEditingField(editingField === 'liters' ? null : 'liters')}
              className={cn(
                'px-2.5 py-1 rounded-xl type-micro font-medium border inline-flex items-center gap-1',
                !fuelDraft.liters
                  ? 'bg-warning/15 border-warning/40 text-warning'
                  : 'bg-surface-2 border-transparent text-foreground'
              )}
            >
              {!fuelDraft.liters && <AlertTriangle className="h-3 w-3" />}
              <span>{fuelDraft.liters ? `${fuelDraft.liters} L` : 'Add liters'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingField(editingField === 'odometer' ? null : 'odometer')}
              className={cn(
                'px-2.5 py-1 rounded-xl type-micro font-medium border inline-flex items-center gap-1',
                !fuelDraft.odometer
                  ? 'bg-warning/15 border-warning/40 text-warning'
                  : 'bg-surface-2 border-transparent text-foreground'
              )}
            >
              {!fuelDraft.odometer && <AlertTriangle className="h-3 w-3" />}
              <span>
                {fuelDraft.odometer ? `${fuelDraft.odometer.toLocaleString()} km` : 'Add odometer'}
              </span>
            </button>
          </>
        )}
      </div>

      {/* Inline input for missing fuel fields */}
      {fuelDraft && editingField && (
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            autoFocus
            placeholder={editingField === 'liters' ? 'Liters (e.g. 14.5)' : 'Odometer km (e.g. 45200)'}
            value={
              editingField === 'liters'
                ? fuelDraft.liters ?? ''
                : fuelDraft.odometer ?? ''
            }
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              setLocalDraft({
                ...fuelDraft,
                [editingField]: Number.isNaN(val) ? undefined : val,
              });
            }}
            className="flex-1 h-11 px-3 rounded-xl bg-surface-2 border border-border/60 text-foreground type-body focus:outline-none focus:border-primary/60"
          />
          <button
            type="button"
            onClick={() => setEditingField(null)}
            className="h-11 px-3 rounded-xl bg-surface-2 text-foreground type-micro font-medium"
          >
            Done
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={!isValid}
          onClick={() => onSave(localDraft)}
          className="w-full min-h-[44px] rounded-xl bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-[0.99] transition-transform"
        >
          <Check className="h-4 w-4" />
          <span>Save</span>
        </button>
        <button
          type="button"
          onClick={() => onEditFull(localDraft)}
          className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border/50 text-foreground type-label font-medium flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>Edit in full form</span>
        </button>
      </div>
    </div>
  );
}
