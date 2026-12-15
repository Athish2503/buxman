import { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import QRCode from 'qrcode';
import {
  Users,
  Check,
  Send,
  QrCode,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Copy,
  Plane,
} from 'lucide-react';
import { Expense } from '@/types/expense';
import { Trip, Contact } from '@/types/split';
import { contactService } from '@/lib/contact-service';
import { storageService } from '@/lib/storage';
import { tripService } from '@/lib/trip-service';
import { settingsService } from '@/lib/settings';
import { cn, formatCurrency } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { triggerBuxMilestone } from '@/lib/bux-milestone';
import { toast } from '@/lib/toast';
import { audio } from '@/lib/audio';
import { FriendSearchSelector } from '@/components/split/FriendSearchSelector';
import { PaymentAppChooserModal } from '@/components/split/PaymentAppChooserModal';
import { ExpenseForm } from '@/components/expense-form';
import {
  Card,
  ChipRow,
  Sheet,
  SegmentedControl,
  FormField,
  MobileInput,
  EmptyState,
} from '@/components/ui/m';

interface UnpaidSplit {
  expenseId: string;
  expenseVendor: string;
  expenseDate: string;
  totalAmount: number;
  shareAmount: number;
  type: 'you_lent' | 'you_borrowed';
  expense: Expense;
}

interface PersonBalance {
  contactId: string;
  contactName: string;
  contactAvatar?: string;
  netBalance: number;
  unpaidExpenses: UnpaidSplit[];
}

export function SplitsModule() {
  const [expenses, setExpenses] = useState<Expense[]>(() => storageService.getExpenses());
  const [trips, setTrips] = useState<Trip[]>(() => {
    try {
      return tripService.getTrips();
    } catch {
      return [];
    }
  });
  const [selectedTripId, setSelectedTripId] = useState<string>('all');
  const [friendFilter, setFriendFilter] = useState('');
  const [settings] = useState(() => settingsService.get());

  // Selected person detail sheet
  const [activePersonId, setActivePersonId] = useState<string | null>(null);

  // Settle Up Sheet
  const [settlePerson, setSettlePerson] = useState<PersonBalance | null>(null);
  const [tempUpiId, setTempUpiId] = useState('');
  const [settleAmount, setSettleAmount] = useState<number>(0);

  // 1-Tap Pay Back Modal
  const [payModal, setPayModal] = useState<{
    isOpen: boolean;
    contact: Contact;
    amount: number;
    transactionNote?: string;
    onPaid: () => void;
  } | null>(null);

  // Quick QR Sheet
  const [isQuickQrOpen, setIsQuickQrOpen] = useState(false);
  const [quickUpiId, setQuickUpiId] = useState(settings.upiId || '');
  const [quickAmount, setQuickAmount] = useState<number>(0);

  // Add / Edit Direct IOU Sheet
  const [isIouOpen, setIsIouOpen] = useState(false);
  const [iouType, setIouType] = useState<'you_owe' | 'owes_you'>('you_owe');
  const [iouContactId, setIouContactId] = useState('');
  const [iouAmount, setIouAmount] = useState('');
  const [iouDescription, setIouDescription] = useState('');
  const [iouDate, setIouDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [editingUnpaid, setEditingUnpaid] = useState<UnpaidSplit | null>(null);

  // Edit Full Split Expense
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [splitToDelete, setSplitToDelete] = useState<UnpaidSplit | null>(null);

  useEffect(() => {
    const loadData = () => {
      setExpenses(storageService.getExpenses());
      try {
        setTrips(tripService.getTrips());
      } catch {
        setTrips([]);
      }
    };
    window.addEventListener('expenses-updated', loadData);
    return () => window.removeEventListener('expenses-updated', loadData);
  }, []);

  const contacts = useMemo(() => contactService.getContacts(), [expenses]);

  const peopleBalances = useMemo(() => {
    const balances: Record<string, PersonBalance> = {};

    expenses.forEach((expense) => {
      if (!expense.split) return;
      if (selectedTripId !== 'all' && expense.tripId !== selectedTripId) return;

      const payerId = expense.paidBy || 'user';
      if (payerId === 'user') {
        expense.split.members.forEach((member) => {
          if (!member.paid) {
            if (!balances[member.contactId]) {
              const contactObj = contacts.find((c) => c.id === member.contactId);
              balances[member.contactId] = {
                contactId: member.contactId,
                contactName: contactObj?.name || 'Unknown Contact',
                contactAvatar: contactObj?.avatar,
                netBalance: 0,
                unpaidExpenses: [],
              };
            }
            balances[member.contactId].netBalance += member.amount;
            balances[member.contactId].unpaidExpenses.push({
              expenseId: expense.id,
              expenseVendor: expense.vendor,
              expenseDate: expense.date,
              totalAmount: expense.amount,
              shareAmount: member.amount,
              type: 'you_lent',
              expense,
            });
          }
        });
      } else {
        const sumOthers = expense.split.members.reduce((acc, m) => acc + m.amount, 0);
        const userShare = expense.amount - sumOthers;
        if (userShare > 0 && !expense.split.userPaid) {
          if (!balances[payerId]) {
            const contactObj = contacts.find((c) => c.id === payerId);
            balances[payerId] = {
              contactId: payerId,
              contactName: contactObj?.name || 'Unknown Contact',
              contactAvatar: contactObj?.avatar,
              netBalance: 0,
              unpaidExpenses: [],
            };
          }
          balances[payerId].netBalance -= userShare;
          balances[payerId].unpaidExpenses.push({
            expenseId: expense.id,
            expenseVendor: expense.vendor,
            expenseDate: expense.date,
            totalAmount: expense.amount,
            shareAmount: userShare,
            type: 'you_borrowed',
            expense,
          });
        }
      }
    });

    return Object.values(balances)
      .filter((p) => p.unpaidExpenses.length > 0)
      .sort((a, b) => Math.abs(b.netBalance) - Math.abs(a.netBalance));
  }, [expenses, contacts, selectedTripId]);

  const filteredPeople = useMemo(() => {
    if (!friendFilter.trim()) return peopleBalances;
    const q = friendFilter.toLowerCase().trim();
    return peopleBalances.filter(
      (p) =>
        p.contactName.toLowerCase().includes(q) ||
        p.unpaidExpenses.some((u) => u.expenseVendor.toLowerCase().includes(q))
    );
  }, [peopleBalances, friendFilter]);

  const activePerson = useMemo(
    () => peopleBalances.find((p) => p.contactId === activePersonId) || null,
    [peopleBalances, activePersonId]
  );

  const totalYouAreOwed = useMemo(
    () => peopleBalances.filter((p) => p.netBalance > 0).reduce((s, p) => s + p.netBalance, 0),
    [peopleBalances]
  );
  const totalYouOwe = useMemo(
    () =>
      Math.abs(
        peopleBalances.filter((p) => p.netBalance < 0).reduce((s, p) => s + p.netBalance, 0)
      ),
    [peopleBalances]
  );
  const netBalance = totalYouAreOwed - totalYouOwe;

  // Quick QR canvas render
  useEffect(() => {
    if (!isQuickQrOpen || !quickUpiId.trim()) return;
    const name = settings.billedFrom.name || 'User';
    const upiUrl = `upi://pay?pa=${quickUpiId.trim()}&pn=${encodeURIComponent(name)}&am=${quickAmount.toFixed(2)}&cu=INR`;
    const t = setTimeout(() => {
      const canvas = document.getElementById('quick-upi-canvas') as HTMLCanvasElement;
      if (canvas) {
        QRCode.toCanvas(canvas, upiUrl, { width: 160, margin: 1 }, () => {});
      }
    }, 80);
    return () => clearTimeout(t);
  }, [isQuickQrOpen, quickUpiId, quickAmount, settings]);

  // Settle QR canvas render
  useEffect(() => {
    if (!settlePerson || !tempUpiId.trim()) return;
    const isOwed = settlePerson.netBalance > 0;
    const name = isOwed ? settings.billedFrom.name || 'User' : settlePerson.contactName;
    const upiUrl = `upi://pay?pa=${tempUpiId.trim()}&pn=${encodeURIComponent(name)}&am=${settleAmount.toFixed(2)}&cu=INR`;
    const t = setTimeout(() => {
      const canvas = document.getElementById('upi-qrcode-canvas') as HTMLCanvasElement;
      if (canvas) {
        QRCode.toCanvas(canvas, upiUrl, { width: 160, margin: 1 }, () => {});
      }
    }, 80);
    return () => clearTimeout(t);
  }, [settlePerson, tempUpiId, settleAmount, settings]);

  const handleMarkSplitPaid = (unpaid: UnpaidSplit, contactId: string, silent = false) => {
    haptics.light();
    const prevSnapshot = structuredClone(unpaid.expense);
    const updated = { ...unpaid.expense };
    if (!updated.split) return;
    if (unpaid.type === 'you_lent') {
      updated.split = {
        ...updated.split,
        members: updated.split.members.map((m) =>
          m.contactId === contactId ? { ...m, paid: true } : m
        ),
      };
    } else {
      updated.split = { ...updated.split, userPaid: true };
    }
    storageService.updateExpense(updated);
    if (!silent) {
      haptics.success();
      toast.success('Marked as settled', {
        action: {
          label: 'Undo',
          onClick: () => {
            haptics.light();
            storageService.updateExpense(prevSnapshot);
            toast.info('Settlement undone');
          },
        },
      });
      triggerBuxMilestone({
        type: 'split-settled',
        title: 'Split settled!',
        subtitle: 'Balance marked as paid.',
        confetti: true,
      });
    }
  };

  const handleSettleAllForPerson = (person: PersonBalance) => {
    const snapshots = person.unpaidExpenses.map((u) => structuredClone(u.expense));
    haptics.success();
    toast.success(`Settled all with ${person.contactName}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          haptics.light();
          snapshots.forEach((snap) => storageService.updateExpense(snap));
          toast.info(`Restored balances with ${person.contactName}`);
        },
      },
    });
    triggerBuxMilestone({
      type: 'split-settled',
      title: 'Split settled!',
      subtitle: `All squared up with ${person.contactName}.`,
      confetti: true,
    });
    person.unpaidExpenses.forEach((u) => handleMarkSplitPaid(u, person.contactId, true));
    setSettlePerson(null);
    setActivePersonId(null);
  };

  const openSettle = (person: PersonBalance) => {
    haptics.selection();
    const contactObj = contacts.find((c) => c.id === person.contactId);
    if (person.netBalance < 0 && contactObj) {
      // You owe them -> open PaymentAppChooserModal directly
      setPayModal({
        isOpen: true,
        contact: contactObj,
        amount: Math.abs(person.netBalance),
        transactionNote: `Settling up with ${person.contactName}`,
        onPaid: () => handleSettleAllForPerson(person),
      });
      return;
    }
    setSettlePerson(person);
    setSettleAmount(Math.abs(person.netBalance));
    setTempUpiId(settings.upiId || '');
  };

  const handleWhatsAppReminder = (unpaid: UnpaidSplit, contactId: string) => {
    haptics.medium();
    const contact = contacts.find((c) => c.id === contactId);
    if (!contact) return;
    const dateStr = format(new Date(unpaid.expenseDate), 'MMM d');
    const msg =
      unpaid.type === 'you_lent'
        ? `Hi ${contact.name}! Reminder for *${formatCurrency(unpaid.shareAmount)}* (${unpaid.expenseVendor}, ${dateStr}).`
        : `Hi ${contact.name}! Paying you *${formatCurrency(unpaid.shareAmount)}* for ${unpaid.expenseVendor} (${dateStr}).`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSaveIou = () => {
    const num = parseFloat(iouAmount);
    if (!num || num <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    if (!iouContactId) {
      toast.error('Select a friend');
      return;
    }
    const contactObj = contacts.find((c) => c.id === iouContactId);
    const contactName = contactObj?.name || 'Friend';

    const base: Expense = editingUnpaid
      ? editingUnpaid.expense
      : {
          id: crypto.randomUUID(),
          vendor: '',
          amount: num,
          date: iouDate,
          category: 'Others',
          description: '',
          status: 'approved',
          currency: settings.currency || 'INR',
          isReimbursement: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    const updated: Expense = {
      ...base,
      amount: num,
      date: iouDate,
      vendor:
        iouDescription.trim() ||
        (iouType === 'you_owe'
          ? `Direct Debt (You Owe ${contactName})`
          : `Direct Debt (${contactName} Owes You)`),
      description: `Direct IOU logged: ${
        iouType === 'you_owe' ? `You owe ${contactName}` : `${contactName} owes you`
      }`,
      paidBy: iouType === 'you_owe' ? iouContactId : 'user',
      split:
        iouType === 'you_owe'
          ? { totalAmount: num, splitType: 'exact', members: [], userPaid: false }
          : {
              totalAmount: num,
              splitType: 'exact',
              members: [{ contactId: iouContactId, amount: num, paid: false }],
              userPaid: true,
            },
      updatedAt: new Date().toISOString(),
    };

    if (editingUnpaid) storageService.updateExpense(updated);
    else storageService.addExpense(updated);

    audio.success();
    haptics.success();
    toast.success(editingUnpaid ? 'IOU updated' : 'IOU logged');
    setIsIouOpen(false);
    setEditingUnpaid(null);
    setIouAmount('');
    setIouDescription('');
  };

  return (
    <div className="space-y-5">
      {/* Net Balance Card */}
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="type-label text-muted-foreground">
              {netBalance >= 0 ? "Overall you're owed" : 'Overall you owe'}
            </p>
            <p
              className={cn(
                'type-title-l font-mono tabular-nums mt-0.5',
                netBalance > 0
                  ? 'text-success'
                  : netBalance < 0
                  ? 'text-destructive'
                  : 'text-foreground'
              )}
            >
              {formatCurrency(Math.abs(netBalance), settings.currency)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setIsQuickQrOpen(true);
              }}
              aria-label="Quick UPI QR"
              className="h-11 w-11 rounded-full bg-surface-2 flex items-center justify-center text-foreground"
            >
              <QrCode className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setEditingUnpaid(null);
                setIouAmount('');
                setIouDescription('');
                setIsIouOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground type-label font-semibold flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Add IOU</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-tile bg-surface-2">
            <p className="type-micro text-muted-foreground">You&apos;re owed</p>
            <p className="type-title-s font-mono tabular-nums text-success mt-0.5">
              {formatCurrency(totalYouAreOwed, settings.currency)}
            </p>
          </div>
          <div className="p-3 rounded-tile bg-surface-2">
            <p className="type-micro text-muted-foreground">You owe</p>
            <p className="type-title-s font-mono tabular-nums text-destructive mt-0.5">
              {formatCurrency(totalYouOwe, settings.currency)}
            </p>
          </div>
        </div>
      </Card>

      {/* Search + Trip Filter */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={friendFilter}
            onChange={(e) => setFriendFilter(e.target.value)}
            placeholder="Filter friends or expenses…"
            className="w-full min-h-[48px] pl-10 pr-12 rounded-input bg-surface-2 text-foreground text-[16px] leading-[22px] placeholder:text-subtle-foreground outline-none"
          />
          {friendFilter && (
            <button
              type="button"
              onClick={() => setFriendFilter('')}
              aria-label="Clear filter"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full flex items-center justify-center text-muted-foreground active:bg-surface-3"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {trips.length > 0 && (
          <ChipRow
            value={selectedTripId}
            onChange={setSelectedTripId}
            options={[
              { value: 'all', label: 'All splits' },
              ...trips.map((t) => ({
                value: t.id,
                label: t.name,
                icon: Plane,
                tintColor: '#479BCB',
              })),
            ]}
          />
        )}
      </div>

      {/* People Balances List */}
      {filteredPeople.length === 0 ? (
        <EmptyState
          icon={Users}
          mascot={peopleBalances.length === 0}
          message={
            peopleBalances.length === 0
              ? 'All settled up! No pending split balances.'
              : 'No split balances match your filter.'
          }
          ctaLabel={peopleBalances.length === 0 ? 'Log an IOU' : undefined}
          onCta={peopleBalances.length === 0 ? () => setIsIouOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-2">
          {filteredPeople.map((person) => {
            const isOwed = person.netBalance > 0;
            const initials = person.contactName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <Card
                key={person.contactId}
                padding="sm"
                className="flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setActivePersonId(person.contactId);
                  }}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <div className="h-11 w-11 rounded-full bg-primary-container text-primary-on-container flex items-center justify-center type-label font-semibold shrink-0">
                    {initials || '??'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="type-title-s text-foreground truncate">
                      {person.contactName}
                    </p>
                    <p className="type-micro text-muted-foreground">
                      {person.unpaidExpenses.length} unsettled ·{' '}
                      <span className={isOwed ? 'text-success' : 'text-destructive'}>
                        {isOwed ? 'owes you' : 'you owe'}
                      </span>
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={cn(
                      'type-title-s font-mono tabular-nums',
                      isOwed ? 'text-success' : 'text-destructive'
                    )}
                  >
                    {formatCurrency(Math.abs(person.netBalance), settings.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openSettle(person)}
                    className="min-h-[44px] px-4 rounded-full bg-primary-container text-primary-on-container type-label font-semibold active:scale-95 transition-transform"
                  >
                    Settle
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Person Shared Expense History Sheet */}
      <Sheet
        open={!!activePerson}
        onOpenChange={(open) => !open && setActivePersonId(null)}
        title={activePerson?.contactName}
        subtitle={
          activePerson
            ? `${activePerson.netBalance > 0 ? 'Owes you' : 'You owe'} ${formatCurrency(
                Math.abs(activePerson.netBalance),
                settings.currency
              )}`
            : undefined
        }
        snap="75%"
        footer={
          activePerson && (
            <button
              type="button"
              onClick={() => openSettle(activePerson)}
              className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
            >
              Settle all ({formatCurrency(Math.abs(activePerson.netBalance), settings.currency)})
            </button>
          )
        }
      >
        {activePerson && (
          <div className="space-y-2.5 pb-2">
            {activePerson.unpaidExpenses.map((u) => {
              const isDirectIou =
                u.expense.vendor.includes('Direct Debt') ||
                u.expense.description?.includes('Direct IOU logged:');
              return (
                <div
                  key={u.expenseId}
                  className="p-3.5 rounded-tile bg-surface-2 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="type-title-s text-foreground truncate">
                        {u.expenseVendor}
                      </p>
                      <p className="type-micro text-muted-foreground">
                        {format(new Date(u.expenseDate), 'MMM d, yyyy')} ·{' '}
                        {u.type === 'you_lent' ? 'You lent' : 'You borrowed'}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'type-title-s font-mono tabular-nums shrink-0',
                        u.type === 'you_lent' ? 'text-success' : 'text-destructive'
                      )}
                    >
                      {formatCurrency(u.shareAmount, settings.currency)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMarkSplitPaid(u, activePerson.contactId)}
                      className="flex-1 min-h-[44px] rounded-full bg-success/15 text-success type-label font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <Check className="h-4 w-4" /> Mark paid
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWhatsAppReminder(u, activePerson.contactId)}
                      aria-label="Send reminder"
                      className="h-11 w-11 rounded-full bg-surface-1 flex items-center justify-center text-foreground active:scale-95 transition-transform"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isDirectIou) {
                          setEditingUnpaid(u);
                          setIouType(u.type === 'you_lent' ? 'owes_you' : 'you_owe');
                          setIouContactId(activePerson.contactId);
                          setIouAmount(String(u.shareAmount));
                          setIouDescription(
                            u.expense.vendor.replace(/^Direct Debt \([^)]+\)/, '').trim()
                          );
                          setIouDate(u.expense.date);
                          setIsIouOpen(true);
                        } else {
                          setEditingExpense(u.expense);
                        }
                      }}
                      aria-label="Edit"
                      className="h-11 w-11 rounded-full bg-surface-1 flex items-center justify-center text-foreground active:scale-95 transition-transform"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitToDelete(u)}
                      aria-label="Delete"
                      className="h-11 w-11 rounded-full bg-destructive/15 text-destructive flex items-center justify-center active:scale-95 transition-transform"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Sheet>

      {/* Settle Up Sheet (when they owe you) */}
      <Sheet
        open={!!settlePerson}
        onOpenChange={(open) => !open && setSettlePerson(null)}
        title={`Settle with ${settlePerson?.contactName || ''}`}
        footer={
          settlePerson && (
            <button
              type="button"
              onClick={() => handleSettleAllForPerson(settlePerson)}
              className="w-full min-h-[48px] rounded-tile bg-success text-white type-label font-semibold"
            >
              Confirm settled ({formatCurrency(settleAmount, settings.currency)})
            </button>
          )
        }
      >
        {settlePerson && (
          <div className="space-y-4 pb-2">
            <FormField label="Your UPI ID (optional QR)" htmlFor="settle-upi">
              <MobileInput
                id="settle-upi"
                value={tempUpiId}
                onChange={(e) => setTempUpiId(e.target.value)}
                placeholder="yourname@upi"
              />
            </FormField>

            {tempUpiId.trim() && (
              <div className="flex flex-col items-center gap-2 p-4 rounded-tile bg-white">
                <canvas id="upi-qrcode-canvas" />
                <button
                  type="button"
                  onClick={() => {
                    const url = `upi://pay?pa=${tempUpiId.trim()}&am=${settleAmount.toFixed(2)}&cu=INR`;
                    navigator.clipboard.writeText(url);
                    toast.success('UPI link copied');
                  }}
                  className="min-h-[44px] px-4 rounded-full type-label text-primary font-semibold flex items-center gap-1.5 active:bg-primary/10 transition-colors"
                >
                  <Copy className="h-4 w-4" /> Copy UPI link
                </button>
              </div>
            )}
          </div>
        )}
      </Sheet>

      {/* Quick QR Sheet */}
      <Sheet
        open={isQuickQrOpen}
        onOpenChange={setIsQuickQrOpen}
        title="Quick UPI QR"
        subtitle="Let friends scan & pay you"
      >
        <div className="space-y-4 pb-2">
          <FormField label="Your UPI ID" htmlFor="quick-upi">
            <MobileInput
              id="quick-upi"
              value={quickUpiId}
              onChange={(e) => setQuickUpiId(e.target.value)}
              placeholder="yourname@upi"
            />
          </FormField>
          <FormField label="Amount (0 for any)" htmlFor="quick-amt">
            <MobileInput
              id="quick-amt"
              type="number"
              inputMode="decimal"
              value={quickAmount || ''}
              onChange={(e) => setQuickAmount(parseFloat(e.target.value) || 0)}
              placeholder="0"
            />
          </FormField>
          {quickUpiId.trim() && (
            <div className="flex justify-center p-4 rounded-tile bg-white">
              <canvas id="quick-upi-canvas" />
            </div>
          )}
        </div>
      </Sheet>

      {/* Add / Edit IOU Sheet */}
      <Sheet
        open={isIouOpen}
        onOpenChange={(open) => {
          setIsIouOpen(open);
          if (!open) setEditingUnpaid(null);
        }}
        title={editingUnpaid ? 'Edit IOU' : 'Log IOU'}
        footer={
          <button
            type="button"
            onClick={handleSaveIou}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            {editingUnpaid ? 'Save changes' : 'Save IOU'}
          </button>
        }
      >
        <div className="space-y-4 pb-2">
          <SegmentedControl<'you_owe' | 'owes_you'>
            size="sm"
            value={iouType}
            onChange={setIouType}
            options={[
              { value: 'you_owe', label: 'You owe' },
              { value: 'owes_you', label: 'Owes you' },
            ]}
          />
          <FriendSearchSelector
            value={iouContactId}
            onChange={setIouContactId}
          />
          <FormField label="Amount" htmlFor="iou-amt">
            <MobileInput
              id="iou-amt"
              type="number"
              inputMode="decimal"
              value={iouAmount}
              onChange={(e) => setIouAmount(e.target.value)}
              placeholder="0.00"
            />
          </FormField>
          <FormField label="Note" htmlFor="iou-note">
            <MobileInput
              id="iou-note"
              value={iouDescription}
              onChange={(e) => setIouDescription(e.target.value)}
              placeholder="e.g. Movie tickets"
            />
          </FormField>
          <FormField label="Date" htmlFor="iou-date">
            <MobileInput
              id="iou-date"
              type="date"
              value={iouDate}
              onChange={(e) => setIouDate(e.target.value)}
            />
          </FormField>
        </div>
      </Sheet>

      {/* Delete Split Confirmation Sheet */}
      <Sheet
        open={!!splitToDelete}
        onOpenChange={(open) => !open && setSplitToDelete(null)}
        title="Delete this entry?"
        subtitle={splitToDelete?.expense.vendor}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setSplitToDelete(null)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!splitToDelete) return;
                haptics.heavy();
                storageService.deleteExpense(splitToDelete.expenseId);
                setSplitToDelete(null);
                toast.success('Deleted');
              }}
              className="flex-1 min-h-[48px] rounded-tile bg-destructive text-destructive-foreground type-label font-semibold"
            >
              Delete
            </button>
          </div>
        }
      >
        <div className="py-2 flex items-center gap-3 text-muted-foreground type-body">
          <Trash2 className="h-5 w-5 text-destructive shrink-0" />
          <span>This will permanently remove the shared expense and all its splits.</span>
        </div>
      </Sheet>

      {/* Payment App Chooser Modal */}
      {payModal && (
        <PaymentAppChooserModal
          isOpen={payModal.isOpen}
          onClose={() => setPayModal(null)}
          contact={payModal.contact}
          amount={payModal.amount}
          transactionNote={payModal.transactionNote}
          onMarkAsPaid={payModal.onPaid}
        />
      )}

      {/* Edit Full Split Expense */}
      {editingExpense && (
        <ExpenseForm
          open={!!editingExpense}
          onOpenChange={(open) => !open && setEditingExpense(null)}
          onSubmit={(exp) => {
            storageService.updateExpense(exp);
            setEditingExpense(null);
            toast.success('Updated');
          }}
          initialData={editingExpense}
          isEdit
          trigger={null}
        />
      )}
    </div>
  );
}
