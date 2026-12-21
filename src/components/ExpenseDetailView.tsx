import { useState } from 'react';
import { format } from 'date-fns';
import {
  Calendar,
  Tag,
  FileText,
  ZoomIn,
  Trash2,
  Edit,
  Users,
  Briefcase,
  Clock,
  Radio,
  MoreHorizontal,
  Copy,
  Receipt,
  Utensils,
  Fuel,
  ChevronRight,
} from 'lucide-react';
import { Expense, ExpenseStatus } from '@/types/expense';
import { categoryService, iconMap } from '@/lib/category-service';
import { cn, formatCurrency } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { storageService } from '@/lib/storage';
import { contactService } from '@/lib/contact-service';
import { scheduleSplitReminders } from '@/lib/split-reminders';
import {
  isDiningNudgeCandidate,
  isGarageFuelNudgeCandidate,
  getDiningPrefillFromExpense,
  getGaragePrefillFromExpense,
} from '@/lib/cross-module-nudges';
import { ImageViewer } from '@/components/image-viewer';
import { ContactlessExchangeModal } from '@/components/nfc/ContactlessExchangeModal';
import { DiningEntryForm } from '@/components/food/DiningEntryForm';
import { VehicleLogForm } from '@/components/vehicle-log-form';
import {
  FullScreenSheet,
  Sheet,
  Card,
  Chip,
  ListRow,
  MediaImage,
  getCurrencySymbol,
} from '@/components/ui/m';

interface ExpenseDetailViewProps {
  expense: Expense | null;
  onClose: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onUpdateExpense?: (expense: Expense) => void;
}

const STATUS_META: Record<
  ExpenseStatus,
  { label: string; color: string }
> = {
  pending: { label: 'Pending', color: '#E3A440' },
  approved: { label: 'Approved', color: '#36A66B' },
  reimbursed: { label: 'Reimbursed', color: '#5659E8' },
  rejected: { label: 'Rejected', color: '#DC6666' },
};

export function ExpenseDetailView({
  expense,
  onClose,
  onEdit,
  onDelete,
  onUpdateExpense,
}: ExpenseDetailViewProps) {
  const [isNfcOpen, setIsNfcOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [diningNudgeOpen, setDiningNudgeOpen] = useState(false);
  const [garageNudgeOpen, setGarageNudgeOpen] = useState(false);

  if (!expense) return null;

  const contacts = contactService.getContacts();
  const cfg = categoryService.getById(expense.category);
  const CategoryIcon = iconMap[cfg.iconName] || Receipt;
  const statusMeta = STATUS_META[expense.status];
  const symbol = getCurrencySymbol(expense.currency);

  const handleDuplicate = () => {
    const now = new Date().toISOString();
    storageService.addExpense({
      ...expense,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    });
    haptics.success();
    toast.success('Expense duplicated');
    setMoreOpen(false);
    onClose();
  };

  return (
    <>
      <FullScreenSheet
        open={!!expense}
        onOpenChange={(open) => !open && onClose()}
        navigationStyle="back"
        title="Expense"
        footer={
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                onEdit(expense);
              }}
              className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Edit className="h-4 w-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              aria-label="More actions"
              onClick={() => {
                haptics.light();
                setMoreOpen(true);
              }}
              className="h-12 w-12 shrink-0 rounded-tile bg-surface-2 text-foreground flex items-center justify-center active:scale-95 transition-transform"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
        }
      >
        <div className="space-y-6 pt-2">
          {/* Hero Summary */}
          <div className="flex flex-col items-center text-center py-4">
            <div
              className="h-16 w-16 rounded-card flex items-center justify-center mb-4"
              style={{
                backgroundColor: `${cfg.gradientFrom}1F`,
                color: cfg.gradientFrom,
              }}
            >
              <CategoryIcon className="h-8 w-8" strokeWidth={1.8} />
            </div>

            <div className="flex items-baseline gap-1">
              <span className="type-title-m font-mono text-muted-foreground font-normal">
                {symbol}
              </span>
              <span className="type-display font-mono tabular-nums text-foreground">
                {expense.amount.toLocaleString('en-IN', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            <h2 className="type-title-m text-foreground mt-1">{expense.vendor}</h2>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
              <Chip
                label={cfg.label}
                icon={CategoryIcon}
                tintColor={cfg.gradientFrom}
                selected
              />
              {expense.isReimbursement ? (
                <Chip
                  label={statusMeta.label}
                  tintColor={statusMeta.color}
                  selected
                />
              ) : (
                <Chip label="Personal" tintColor="#36A66B" selected />
              )}
              {expense.projectCode && (
                <Chip label={expense.projectCode} icon={Briefcase} />
              )}
            </div>
          </div>

          {/* Metadata Card */}
          <Card className="grid grid-cols-2 gap-4">
            <div>
              <p className="type-micro text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Date
              </p>
              <p className="type-title-s text-foreground mt-1">
                {format(new Date(expense.date), 'EEE, MMM d')}
              </p>
              <p className="type-micro text-subtle-foreground">
                {format(new Date(expense.date), 'yyyy · h:mm a')}
              </p>
            </div>
            <div>
              <p className="type-micro text-muted-foreground flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5" /> Type
              </p>
              <p className="type-title-s text-foreground mt-1 capitalize">
                {expense.type || 'Debit'}
              </p>
              <p className="type-micro text-subtle-foreground">
                {expense.isReimbursement ? 'Reimbursable claim' : 'Personal spend'}
              </p>
            </div>
          </Card>

          {/* Split Participants */}
          {(expense.split || expense.paidBy) && (
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="type-title-s text-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" /> Split breakdown
                </h3>
                {expense.paidBy && (
                  <span className="type-micro px-2.5 py-1 rounded-full bg-primary-container text-primary-on-container font-medium">
                    Paid by{' '}
                    {expense.paidBy === 'user'
                      ? 'You'
                      : contacts.find((c) => c.id === expense.paidBy)?.name || 'Friend'}
                  </span>
                )}
              </div>

              {expense.split && (
                <div className="space-y-2">
                  {(() => {
                    const sumOthers = expense.split.members.reduce(
                      (acc, m) => acc + m.amount,
                      0
                    );
                    const userShare = expense.amount - sumOthers;
                    if (userShare <= 0) return null;
                    const isLender = expense.paidBy === 'user' || !expense.paidBy;
                    return (
                      <div className="flex items-center justify-between p-3 rounded-tile bg-surface-2">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-primary-container text-primary-on-container flex items-center justify-center type-label font-semibold">
                            Me
                          </div>
                          <div className="min-w-0">
                            <p className="type-label font-semibold text-foreground">You</p>
                            {isLender ? (
                              <span className="type-micro text-primary">Lender</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!onUpdateExpense || !expense.split) return;
                                  haptics.light();
                                  const updated: Expense = {
                                    ...expense,
                                    split: {
                                      ...expense.split,
                                      userPaid: !expense.split.userPaid,
                                    },
                                    updatedAt: new Date().toISOString(),
                                  };
                                  onUpdateExpense(updated);
                                  scheduleSplitReminders(updated);
                                }}
                                className={cn(
                                  'min-h-[36px] px-3 py-1 rounded-full type-micro font-semibold mt-1 inline-flex items-center active:scale-95 transition-transform',
                                  expense.split.userPaid
                                    ? 'bg-success/15 text-success'
                                    : 'bg-warning/15 text-warning'
                                )}
                              >
                                {expense.split.userPaid ? 'Paid' : 'Tap to settle'}
                              </button>
                            )}
                          </div>
                        </div>
                        <span className="type-title-s font-mono tabular-nums">
                          {formatCurrency(userShare, expense.currency)}
                        </span>
                      </div>
                    );
                  })()}

                  {expense.split.members.map((member) => {
                    const contact =
                      member.contactId === 'user'
                        ? { name: 'You' }
                        : contacts.find((c) => c.id === member.contactId);
                    const name = contact?.name || 'Friend';
                    const isLender = expense.paidBy === member.contactId;

                    return (
                      <div
                        key={member.contactId}
                        className="flex items-center justify-between p-3 rounded-tile bg-surface-2"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="h-9 w-9 shrink-0 rounded-full bg-surface-3 text-muted-foreground flex items-center justify-center type-label font-semibold uppercase">
                            {name.slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <p className="type-label font-semibold text-foreground truncate">{name}</p>
                            {isLender ? (
                              <span className="type-micro text-primary">Lender</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!onUpdateExpense || !expense.split) return;
                                  haptics.light();
                                  const updatedMembers = expense.split.members.map((m) =>
                                    m.contactId === member.contactId
                                      ? { ...m, paid: !m.paid }
                                      : m
                                  );
                                  const updated: Expense = {
                                    ...expense,
                                    split: { ...expense.split, members: updatedMembers },
                                    updatedAt: new Date().toISOString(),
                                  };
                                  onUpdateExpense(updated);
                                  scheduleSplitReminders(updated);
                                }}
                                className={cn(
                                  'min-h-[36px] px-3 py-1 rounded-full type-micro font-semibold mt-1 inline-flex items-center active:scale-95 transition-transform',
                                  member.paid
                                    ? 'bg-success/15 text-success'
                                    : 'bg-warning/15 text-warning'
                                )}
                              >
                                {member.paid ? 'Paid' : 'Tap to settle'}
                              </button>
                            )}
                          </div>
                        </div>
                        <span className="type-title-s font-mono tabular-nums">
                          {formatCurrency(member.amount, expense.currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Cross-Module Personal OS Nudges */}
          {(isDiningNudgeCandidate(expense) || isGarageFuelNudgeCandidate(expense)) && (
            <div className="space-y-2">
              {isDiningNudgeCandidate(expense) && (
                <Card
                  interactive
                  padding="sm"
                  onClick={() => {
                    haptics.selection();
                    setDiningNudgeOpen(true);
                  }}
                  className="flex items-center justify-between gap-3 border border-warning/25 bg-warning/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 rounded-tile flex items-center justify-center shrink-0"
                      style={{ backgroundColor: '#E9A13B1F', color: '#E9A13B' }}
                    >
                      <Utensils className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="type-label font-semibold text-foreground truncate">
                        Log dishes &amp; rating in Dining?
                      </p>
                      <p className="type-micro text-muted-foreground truncate">
                        Pre-fills {getDiningPrefillFromExpense(expense).restaurantName} · {format(new Date(expense.date), 'MMM d')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </Card>
              )}

              {isGarageFuelNudgeCandidate(expense) && (
                <Card
                  interactive
                  padding="sm"
                  onClick={() => {
                    haptics.selection();
                    setGarageNudgeOpen(true);
                  }}
                  className="flex items-center justify-between gap-3 border border-primary/25 bg-primary/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 rounded-tile flex items-center justify-center shrink-0"
                      style={{ backgroundColor: '#657FAD1F', color: '#657FAD' }}
                    >
                      <Fuel className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="type-label font-semibold text-foreground truncate">
                        Add to Garage fuel log?
                      </p>
                      <p className="type-micro text-muted-foreground truncate">
                        Auto-fills {formatCurrency(expense.amount, expense.currency)} &amp; {getGaragePrefillFromExpense(expense).station}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </Card>
              )}
            </div>
          )}

          {/* Notes */}
          {expense.description && (
            <Card className="space-y-1.5">
              <p className="type-micro text-muted-foreground flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Notes
              </p>
              <p className="type-body text-foreground">{expense.description}</p>
            </Card>
          )}

          {/* Receipt Thumbnail */}
          {expense.receiptImage && (
            <Card padding="sm" className="space-y-2">
              <p className="type-micro text-muted-foreground px-1">Receipt</p>
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  setIsReceiptOpen(true);
                }}
                className="relative w-full rounded-tile overflow-hidden block"
              >
                <MediaImage
                  src={expense.receiptImage}
                  alt="Receipt"
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="absolute bottom-3 right-3 h-10 w-10 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-md">
                  <ZoomIn className="h-5 w-5" />
                </div>
              </button>
            </Card>
          )}

          {expense.isReimbursement && (
            <Card className="p-4 space-y-3">
              <p className="type-caption font-semibold text-muted-foreground">Status timeline</p>
              <div className="flex items-center justify-between gap-1">
                {(() => {
                  const isRejected = expense.status === 'rejected';
                  const steps = isRejected
                    ? [
                        { key: 'created', label: 'Created', done: true },
                        { key: 'pending', label: 'Submitted', done: true },
                        { key: 'rejected', label: 'Rejected', done: true, isError: true },
                      ]
                    : [
                        { key: 'created', label: 'Created', done: true },
                        { key: 'pending', label: 'Submitted', done: ['pending', 'approved', 'reimbursed'].includes(expense.status) },
                        { key: 'approved', label: 'Approved', done: ['approved', 'reimbursed'].includes(expense.status) },
                        { key: 'reimbursed', label: 'Settled', done: expense.status === 'reimbursed' },
                      ];
                  return steps.map((step, idx) => (
                    <div key={step.key} className="flex-1 flex items-center">
                      <div className="flex flex-col items-center gap-1 min-w-0">
                        <div
                          className={cn(
                            'h-3 w-3 rounded-full border-2 transition-colors',
                            step.isError
                              ? 'bg-destructive border-destructive'
                              : step.done
                              ? 'bg-primary border-primary'
                              : 'bg-surface-2 border-border'
                          )}
                        />
                        <span
                          className={cn(
                            'type-micro truncate',
                            step.isError
                              ? 'text-destructive font-semibold'
                              : step.done
                              ? 'text-foreground font-semibold'
                              : 'text-muted-foreground'
                          )}
                        >
                          {step.label}
                        </span>
                      </div>
                      {idx < steps.length - 1 && (
                        <div
                          className={cn(
                            'h-0.5 flex-1 mx-1 -mt-4 rounded-full',
                            steps[idx + 1].done
                              ? steps[idx + 1].isError
                                ? 'bg-destructive/60'
                                : 'bg-primary'
                              : 'bg-border'
                          )}
                        />
                      )}
                    </div>
                  ));
                })()}
              </div>
              {expense.updatedAt && expense.updatedAt !== expense.createdAt && (
                <p className="type-micro text-muted-foreground text-right">
                  Updated {format(new Date(expense.updatedAt), 'MMM d, h:mm a')}
                </p>
              )}
            </Card>
          )}

          <p className="type-micro text-subtle-foreground text-center flex items-center justify-center gap-1.5 pb-4">
            <Clock className="h-3 w-3" />
            Added {format(new Date(expense.createdAt || expense.date), 'MMM d, h:mm a')}
          </p>
        </div>
      </FullScreenSheet>

      {/* More Actions Sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title="Actions">
        <div className="space-y-2 pb-2">
          <ListRow
            icon={Copy}
            title="Duplicate expense"
            subtitle="Create a copy with today's timestamp"
            onClick={handleDuplicate}
          />
          <ListRow
            icon={Receipt}
            iconColor="#5659E8"
            title="Ask Bux about this vendor"
            subtitle={`Check spend history at ${expense.vendor}`}
            onClick={() => {
              setMoreOpen(false);
              onClose();
              window.dispatchEvent(
                new CustomEvent('open-ask-bux', {
                  detail: { prompt: `How much did I spend at ${expense.vendor}?` },
                })
              );
            }}
          />
          <ListRow
            icon={Radio}
            iconColor="#479BCB"
            title="Beam via NFC / QR"
            subtitle="Share this expense with a friend"
            onClick={() => {
              setMoreOpen(false);
              setIsNfcOpen(true);
            }}
          />
          <ListRow
            icon={Trash2}
            iconColor="#DC6666"
            title="Delete expense"
            subtitle="Remove permanently"
            onClick={() => {
              setMoreOpen(false);
              haptics.heavy();
              onDelete(expense.id);
            }}
          />
        </div>
      </Sheet>

      {expense.receiptImage && (
        <ImageViewer
          src={expense.receiptImage}
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          title={expense.vendor}
        />
      )}

      <ContactlessExchangeModal
        isOpen={isNfcOpen}
        onClose={() => setIsNfcOpen(false)}
        initialPayload={{
          type: 'EXPENSE_IMPORT',
          expense,
        }}
        defaultMode="beam"
      />

      <DiningEntryForm
        open={diningNudgeOpen}
        onOpenChange={setDiningNudgeOpen}
        prefill={getDiningPrefillFromExpense(expense)}
        onSubmit={() => {
          toast.success('Added to Dining journal');
        }}
      />

      <VehicleLogForm
        open={garageNudgeOpen}
        onOpenChange={setGarageNudgeOpen}
        prefill={getGaragePrefillFromExpense(expense)}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent('expenses-updated'));
        }}
      />
    </>
  );
}
