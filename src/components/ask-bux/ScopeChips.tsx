import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { ScopeChip } from '@/lib/rag/composer';
import { parseDateRange } from '@/lib/rag/planner';
import { QueryPlan } from '@/lib/rag/schema';
import { Sheet } from '@/components/ui/m';
import { haptics } from '@/lib/haptics';

interface ScopeChipsProps {
  plan?: QueryPlan;
  chips: ScopeChip[];
  onApplyPlan: (updated: QueryPlan) => void;
}

const DATE_PRESETS = [
  { label: 'This month', query: 'this month' },
  { label: 'Last month', query: 'last month' },
  { label: 'Last 7 days', query: 'last 7 days' },
  { label: 'This FY', query: 'this fy' },
  { label: 'This year', query: 'this year' },
  { label: 'All time', query: '' },
];

export function ScopeChips({ plan, chips, onApplyPlan }: ScopeChipsProps) {
  const [pickerChip, setPickerChip] = useState<ScopeChip | null>(null);

  if (chips.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => {
              haptics.selection();
              if (chip.id === 'date' || chip.id === 'net-reimb') {
                setPickerChip(chip);
              } else {
                onApplyPlan(chip.updatedPlan);
              }
            }}
            className="min-h-[32px] px-2.5 py-1 rounded-xl bg-surface-1 border border-border/60 hover:bg-surface-2 type-micro text-foreground inline-flex items-center gap-1 transition-colors"
          >
            <span>{chip.label}</span>
            {chip.id === 'date' || chip.id === 'net-reimb' ? (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            ) : (
              chip.removable && <X className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
        ))}
      </div>

      <Sheet
        open={!!pickerChip}
        onOpenChange={(o) => !o && setPickerChip(null)}
        title={pickerChip?.id === 'date' ? 'Change date range' : 'Change spend basis'}
      >
        {pickerChip?.id === 'date' && plan && (
          <div className="grid grid-cols-2 gap-2 pb-2">
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  haptics.selection();
                  const nextRange = preset.query ? parseDateRange(preset.query) : undefined;
                  onApplyPlan({ ...plan, dateRange: nextRange });
                  setPickerChip(null);
                }}
                className="min-h-[48px] px-3.5 rounded-2xl bg-surface-2 hover:bg-surface-3 text-foreground type-label font-medium text-left"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {pickerChip?.id === 'net-reimb' && plan && (
          <div className="space-y-2 pb-2">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                onApplyPlan({ ...plan, grossSpend: false });
                setPickerChip(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left"
            >
              <p className="type-label font-medium text-foreground">Net of reimbursements</p>
              <p className="type-micro text-muted-foreground">Excludes reimbursable work claims</p>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                onApplyPlan({ ...plan, grossSpend: true });
                setPickerChip(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left"
            >
              <p className="type-label font-medium text-foreground">Gross spend (include claims)</p>
              <p className="type-micro text-muted-foreground">Includes all debits before reimbursement</p>
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}
