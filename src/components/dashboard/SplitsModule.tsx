import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, Info, Check, Send, Share2, ChevronDown, ChevronUp, 
  AlertCircle, Wallet, ArrowUpRight, ArrowDownLeft, Calendar, 
  Receipt, CheckCircle2, User, RefreshCw, QrCode, Copy, Plus,
  Pencil, Trash2, Search, X, Zap
} from 'lucide-react';
import { Expense } from '@/types/expense';
import { Trip, Contact } from '@/types/split';
import { contactService } from '@/lib/contact-service';
import { storageService } from '@/lib/storage';
import { tripService } from '@/lib/trip-service';
import { scheduleSplitReminders } from '@/lib/split-reminders';
import { settingsService } from '@/lib/settings';
import { cn, formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { haptics } from '@/lib/haptics';
import { toast } from 'sonner';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import { audio } from '@/lib/audio';
import { FriendSearchSelector } from '@/components/split/FriendSearchSelector';
import { PaymentAppChooserModal } from '@/components/split/PaymentAppChooserModal';
import { ExpenseForm } from '@/components/expense-form';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  netBalance: number; // positive if they owe you, negative if you owe them
  unpaidExpenses: UnpaidSplit[];
}

export function SplitsModule() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>('all');
  const [expandedPersonId, setExpandedPersonId] = useState<string | null>(null);
  const [friendFilter, setFriendFilter] = useState('');
  
  // Settle Up Dialog State
  const [settlePerson, setSettlePerson] = useState<PersonBalance | null>(null);
  const [isSettling, setIsSettling] = useState(false);
  const [settings, setSettings] = useState(() => settingsService.get());
  const [tempUpiId, setTempUpiId] = useState('');
  const [settleAmount, setSettleAmount] = useState<number>(0);

  // 1-Tap Pay Back Modal State
  const [payModal, setPayModal] = useState<{
    isOpen: boolean;
    contact: Contact;
    amount: number;
    transactionNote?: string;
    onPaid: () => void;
  } | null>(null);

  // Quick QR Generator State
  const [isQuickQrOpen, setIsQuickQrOpen] = useState(false);
  const [quickUpiId, setQuickUpiId] = useState(settings.upiId || '');
  const [quickAmount, setQuickAmount] = useState<number>(0);
  
  // Interactive Copy State
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Direct IOU States
  const [isIouOpen, setIsIouOpen] = useState(false);
  const [iouType, setIouType] = useState<'you_owe' | 'owes_you'>('you_owe');
  const [iouContactId, setIouContactId] = useState<string>('');
  const [iouAmount, setIouAmount] = useState<number>(0);
  const [iouDescription, setIouDescription] = useState<string>('');
  const [iouDate, setIouDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [isSavingIou, setIsSavingIou] = useState(false);

  // Edit Direct IOU States
  const [editingUnpaid, setEditingUnpaid] = useState<UnpaidSplit | null>(null);
  const [isEditIouOpen, setIsEditIouOpen] = useState(false);
  const [editIouType, setEditIouType] = useState<'you_owe' | 'owes_you'>('you_owe');
  const [editIouContactId, setEditIouContactId] = useState<string>('');
  const [editIouAmount, setEditIouAmount] = useState<number>(0);
  const [editIouDescription, setEditIouDescription] = useState<string>('');
  const [editIouDate, setEditIouDate] = useState<string>('');
  const [isSavingEditIou, setIsSavingEditIou] = useState(false);

  // Edit Full Split Expense State
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isEditExpenseOpen, setIsEditExpenseOpen] = useState(false);

  // Delete Confirmation State
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

  const handleSaveIou = async () => {
    if (iouAmount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    
    if (!iouContactId) {
      toast.error('Please select a friend');
      return;
    }

    setIsSavingIou(true);
    haptics.medium();

    try {
      const contactObj = contactService.getContacts().find(c => c.id === iouContactId);
      const contactName = contactObj?.name || 'Friend';
      
      let expenseObj: Expense;
      if (iouType === 'you_owe') {
        expenseObj = {
          id: crypto.randomUUID(),
          vendor: iouDescription.trim() || `Direct Debt (You Owe ${contactName})`,
          amount: iouAmount,
          date: iouDate,
          category: 'Others',
          description: `Direct IOU logged: You owe ${contactName}`,
          status: 'approved',
          currency: 'INR',
          isReimbursement: false,
          paidBy: iouContactId,
          split: {
            totalAmount: iouAmount,
            splitType: 'exact',
            members: [],
            userPaid: false,
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      } else {
        expenseObj = {
          id: crypto.randomUUID(),
          vendor: iouDescription.trim() || `Direct Debt (${contactName} Owes You)`,
          amount: iouAmount,
          date: iouDate,
          category: 'Others',
          description: `Direct IOU logged: ${contactName} owes you`,
          status: 'approved',
          currency: 'INR',
          isReimbursement: false,
          paidBy: 'user',
          split: {
            totalAmount: iouAmount,
            splitType: 'exact',
            members: [
              {
                contactId: iouContactId,
                amount: iouAmount,
                paid: false,
              }
            ],
            userPaid: true,
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }

      storageService.addExpense(expenseObj);
      toast.success('IOU debt logged successfully');
      
      setIsIouOpen(false);
      setIouContactId('');
      setIouAmount(0);
      setIouDescription('');
      setIouDate(new Date().toISOString().split('T')[0]);
      
      audio.success();
      haptics.success();
    } catch (e) {
      toast.error('Failed to log IOU');
    } finally {
      setIsSavingIou(false);
    }
  };

  const handleEditUnpaid = (unpaid: UnpaidSplit, contactId: string) => {
    haptics.light();
    const exp = unpaid.expense;
    const isDirectIou = exp.vendor.includes('Direct Debt') || exp.description?.includes('Direct IOU logged:');

    if (isDirectIou) {
      setEditingUnpaid(unpaid);
      setEditIouType(unpaid.type === 'you_lent' ? 'owes_you' : 'you_owe');
      setEditIouContactId(contactId);
      setEditIouAmount(unpaid.shareAmount || exp.amount);
      setEditIouDescription(exp.vendor.replace(/^Direct Debt \([^)]+\)/, '').trim() || exp.description || '');
      setEditIouDate(exp.date);
      setIsEditIouOpen(true);
    } else {
      setEditingExpense(exp);
      setIsEditExpenseOpen(true);
    }
  };

  const handleSaveEditIou = () => {
    if (!editingUnpaid || editIouAmount <= 0 || !editIouContactId) {
      toast.error('Please enter valid IOU details');
      return;
    }

    setIsSavingEditIou(true);
    try {
      const contactObj = contacts.find(c => c.id === editIouContactId);
      const contactName = contactObj?.name || 'Friend';

      const updatedExpense: Expense = {
        ...editingUnpaid.expense,
        amount: editIouAmount,
        date: editIouDate,
        vendor: editIouDescription.trim() || (editIouType === 'you_owe' ? `Direct Debt (You Owe ${contactName})` : `Direct Debt (${contactName} Owes You)`),
        description: `Direct IOU logged: ${editIouType === 'you_owe' ? `You owe ${contactName}` : `${contactName} owes you`}`,
        paidBy: editIouType === 'you_owe' ? editIouContactId : 'user',
        split: editIouType === 'you_owe'
          ? {
              totalAmount: editIouAmount,
              splitType: 'exact',
              members: [],
              userPaid: false,
            }
          : {
              totalAmount: editIouAmount,
              splitType: 'exact',
              members: [
                {
                  contactId: editIouContactId,
                  amount: editIouAmount,
                  paid: false,
                }
              ],
              userPaid: true,
            },
        updatedAt: new Date().toISOString(),
      };

      storageService.updateExpense(updatedExpense);
      toast.success('IOU updated successfully');
      setIsEditIouOpen(false);
      setEditingUnpaid(null);
      audio.success();
      haptics.success();
    } catch (e) {
      toast.error('Failed to update IOU');
    } finally {
      setIsSavingEditIou(false);
    }
  };

  const handleDeleteExpense = (expenseId: string) => {
    haptics.warning();
    storageService.deleteExpense(expenseId);
    toast.success('IOU / Split Expense deleted');
    setDeletingExpenseId(null);
    if (editingUnpaid?.expenseId === expenseId) {
      setIsEditIouOpen(false);
      setEditingUnpaid(null);
    }
    if (editingExpense?.id === expenseId) {
      setIsEditExpenseOpen(false);
      setEditingExpense(null);
    }
  };

  const handleCopyLink = (upiUrl: string) => {
    navigator.clipboard.writeText(upiUrl);
    setCopiedUpi(true);
    audio.success();
    haptics.success();
    toast.success('Payment link copied');
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const contacts = useMemo(() => contactService.getContacts(), [expenses]);

  useEffect(() => {
    if (isQuickQrOpen) {
      setQuickUpiId(settings.upiId || '');
    }
  }, [isQuickQrOpen, settings.upiId]);

  useEffect(() => {
    if (!isQuickQrOpen || !quickUpiId.trim()) return;

    const name = settings.billedFrom.name || 'User';
    const upiUrl = `upi://pay?pa=${quickUpiId.trim()}&pn=${encodeURIComponent(name)}&am=${quickAmount.toFixed(2)}&cu=INR`;

    const timer = setTimeout(() => {
      const canvas = document.getElementById('quick-upi-canvas') as HTMLCanvasElement;
      if (canvas) {
        QRCode.toCanvas(canvas, upiUrl, {
          width: 128,
          margin: 1,
          errorCorrectionLevel: 'H',
          color: {
            dark: settings.accentColor || '#6366f1',
            light: '#ffffff'
          }
        }, (err) => {
          if (err) console.error('Quick QR code generation error:', err);
        });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [isQuickQrOpen, quickUpiId, quickAmount, settings]);

  useEffect(() => {
    if (!isSettling || !settlePerson) return;
    
    const isOwed = settlePerson.netBalance > 0;
    let upi = '';
    
    if (isOwed) {
      upi = settings.upiId || '';
    } else {
      const contactObj = contacts.find(c => c.id === settlePerson.contactId);
      upi = contactObj?.upiId || '';
    }
    
    setTempUpiId(upi);
  }, [isSettling, settlePerson, settings, contacts]);

  useEffect(() => {
    if (!isSettling || !settlePerson || !tempUpiId) return;

    const isOwed = settlePerson.netBalance > 0;
    const name = isOwed ? (settings.billedFrom.name || 'User') : settlePerson.contactName;
    const upiUrl = `upi://pay?pa=${tempUpiId.trim()}&pn=${encodeURIComponent(name)}&am=${settleAmount.toFixed(2)}&cu=INR`;

    const timer = setTimeout(() => {
      const canvas = document.getElementById('upi-qrcode-canvas') as HTMLCanvasElement;
      if (canvas) {
        QRCode.toCanvas(canvas, upiUrl, {
          width: 128,
          margin: 1,
          errorCorrectionLevel: 'H',
          color: {
            dark: settings.accentColor || '#6366f1',
            light: '#ffffff'
          }
        }, (err) => {
          if (err) console.error('QR code generation error:', err);
        });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [isSettling, settlePerson, tempUpiId, settings, settleAmount]);

  // Load initial data
  const loadData = () => {
    setExpenses(storageService.getExpenses());
    setTrips(tripService.getTrips());
  };

  useEffect(() => {
    loadData();
    
    const handleExpensesUpdate = () => {
      loadData();
    };
    window.addEventListener('expenses-updated', handleExpensesUpdate);
    return () => {
      window.removeEventListener('expenses-updated', handleExpensesUpdate);
    };
  }, []);

  // Compute balances per contact
  const peopleBalances = useMemo(() => {
    const balances: Record<string, PersonBalance> = {};

    contacts.forEach(c => {
      balances[c.id] = {
        contactId: c.id,
        contactName: c.name,
        contactAvatar: c.avatar,
        netBalance: 0,
        unpaidExpenses: []
      };
    });

    expenses.forEach(expense => {
      if (!expense.split) return;
      
      if (selectedTripId !== 'all' && expense.tripId !== selectedTripId) return;

      const payerId = expense.paidBy || 'user';
      
      if (payerId === 'user') {
        expense.split.members.forEach(member => {
          if (!member.paid) {
            if (!balances[member.contactId]) {
              const contactObj = contacts.find(c => c.id === member.contactId);
              balances[member.contactId] = {
                contactId: member.contactId,
                contactName: contactObj?.name || 'Unknown Contact',
                contactAvatar: contactObj?.avatar,
                netBalance: 0,
                unpaidExpenses: []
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
              expense
            });
          }
        });
      } else {
        const sumOthers = expense.split.members.reduce((acc, m) => acc + m.amount, 0);
        const userShare = expense.amount - sumOthers;
        
        if (userShare > 0 && !expense.split.userPaid) {
          if (!balances[payerId]) {
            const contactObj = contacts.find(c => c.id === payerId);
            balances[payerId] = {
              contactId: payerId,
              contactName: contactObj?.name || 'Unknown Contact',
              contactAvatar: contactObj?.avatar,
              netBalance: 0,
              unpaidExpenses: []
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
            expense
          });
        }
      }
    });

    return Object.values(balances)
      .filter(p => p.unpaidExpenses.length > 0)
      .sort((a, b) => Math.abs(b.netBalance) - Math.abs(a.netBalance));
  }, [expenses, contacts, selectedTripId]);

  // Filter balances by search query
  const filteredPeopleBalances = useMemo(() => {
    if (!friendFilter.trim()) return peopleBalances;
    const q = friendFilter.toLowerCase().trim();
    return peopleBalances.filter(p =>
      p.contactName.toLowerCase().includes(q) ||
      p.unpaidExpenses.some(u => u.expenseVendor.toLowerCase().includes(q))
    );
  }, [peopleBalances, friendFilter]);

  // Overall totals
  const totalYouAreOwed = useMemo(() => {
    return peopleBalances
      .filter(p => p.netBalance > 0)
      .reduce((sum, p) => sum + p.netBalance, 0);
  }, [peopleBalances]);

  const totalYouOwe = useMemo(() => {
    return Math.abs(
      peopleBalances
        .filter(p => p.netBalance < 0)
        .reduce((sum, p) => sum + p.netBalance, 0)
    );
  }, [peopleBalances]);

  // Actions
  const handleMarkSplitPaid = (unpaid: UnpaidSplit, contactId: string) => {
    haptics.light();
    const updatedExpense = { ...unpaid.expense };
    if (!updatedExpense.split) return;

    if (unpaid.type === 'you_lent') {
      const members = updatedExpense.split.members.map(m => {
        if (m.contactId === contactId) {
          return { ...m, paid: true };
        }
        return m;
      });
      updatedExpense.split = {
        ...updatedExpense.split,
        members
      };
    } else {
      updatedExpense.split = {
        ...updatedExpense.split,
        userPaid: true
      };
    }

    storageService.updateExpense(updatedExpense);
    toast.success('Split marked as paid');
    haptics.success();
  };

  const handleWhatsAppReminder = (unpaid: UnpaidSplit, contactId: string) => {
    haptics.medium();
    const contact = contacts.find(c => c.id === contactId);
    if (!contact) return;

    let message = '';
    const dateStr = new Date(unpaid.expenseDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short'
    });

    if (unpaid.type === 'you_lent') {
      message = `Hi ${contact.name}! Just a friendly reminder for the split expense of *${formatCurrency(unpaid.shareAmount)}* for *${unpaid.expenseVendor}* (${dateStr}). You can settle it whenever you get a chance! Thanks.`;
    } else {
      message = `Hi ${contact.name}! Regarding the expense *${unpaid.expenseVendor}* (${dateStr}) that you paid for, I owe you *${formatCurrency(unpaid.shareAmount)}*. Please send me your payment details so I can settle it up!`;
    }

    const url = `https://wa.me/${contact.phone ? contact.phone.replace(/[^0-9]/g, '') : ''}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const handleSettlePerson = (person: PersonBalance) => {
    haptics.medium();
    setSettlePerson(person);
    setSettleAmount(Math.abs(person.netBalance));
    setIsSettling(true);
  };

  const settleAllBalancesForPerson = (person: PersonBalance) => {
    haptics.medium();

    person.unpaidExpenses.forEach(unpaid => {
      const updatedExpense = { ...unpaid.expense };
      if (!updatedExpense.split) return;

      if (unpaid.type === 'you_lent') {
        const members = updatedExpense.split.members.map(m => {
          if (m.contactId === person.contactId) {
            return { ...m, paid: true };
          }
          return m;
        });
        updatedExpense.split = {
          ...updatedExpense.split,
          members
        };
      } else {
        updatedExpense.split = {
          ...updatedExpense.split,
          userPaid: true
        };
      }

      storageService.updateExpense(updatedExpense);
    });

    toast.success(`Settled all balances with ${person.contactName}`);
    setIsSettling(false);
    setSettlePerson(null);
    setExpandedPersonId(null);
    
    audio.shimmer();
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.6 },
      colors: [settings.accentColor || '#6366f1', '#10b981', '#3b82f6', '#f59e0b']
    });
    haptics.success();
  };

  const confirmSettlePerson = () => {
    if (!settlePerson) return;
    settleAllBalancesForPerson(settlePerson);
  };

  const handlePayPerson = (person: PersonBalance) => {
    haptics.selection();
    const contactObj = contacts.find(c => c.id === person.contactId) || {
      id: person.contactId,
      name: person.contactName,
      avatar: person.contactAvatar,
      createdAt: new Date().toISOString(),
    };
    setPayModal({
      isOpen: true,
      contact: contactObj,
      amount: Math.abs(person.netBalance),
      transactionNote: `Settlement with ${person.contactName}`,
      onPaid: () => settleAllBalancesForPerson(person),
    });
  };

  const handlePayUnpaidSplit = (unpaid: UnpaidSplit, contactId: string, contactName: string, contactAvatar?: string) => {
    haptics.selection();
    const contactObj = contacts.find(c => c.id === contactId) || {
      id: contactId,
      name: contactName,
      avatar: contactAvatar,
      createdAt: new Date().toISOString(),
    };
    setPayModal({
      isOpen: true,
      contact: contactObj,
      amount: unpaid.shareAmount,
      transactionNote: `Split: ${unpaid.expenseVendor}`,
      onPaid: () => handleMarkSplitPaid(unpaid, contactId),
    });
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      <style>{`
        @keyframes scan {
          0% { top: 0%; opacity: 0.2; }
          50% { opacity: 0.8; }
          100% { top: 100%; opacity: 0.2; }
        }
        .scanner-line {
          position: absolute;
          left: 0;
          width: 100%;
          height: 3px;
          background: linear-gradient(90deg, transparent, ${settings.accentColor || '#6366f1'}, transparent);
          animation: scan 2.5s linear infinite;
          box-shadow: 0 0 10px ${settings.accentColor || '#6366f1'};
          pointer-events: none;
        }
      `}</style>
      
      {/* ── Title Header ───────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground">Splits</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Balances, direct IOUs, and shared bills</p>
        </div>
        
        {/* Trip Filter & Quick QR & Log IOU */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              haptics.selection();
              setIsIouOpen(true);
            }}
            size="sm"
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" strokeWidth={1.6} />
            <span>Log IOU</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              haptics.selection();
              setIsQuickQrOpen(true);
            }}
            className="gap-1.5"
          >
            <QrCode className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
            <span>Quick QR</span>
          </Button>

          <select 
            value={selectedTripId} 
            onChange={(e) => {
              setSelectedTripId(e.target.value);
              setExpandedPersonId(null);
              haptics.selection();
            }}
            className="h-8 bg-card border border-border hover:bg-surface-2 transition-colors text-xs font-medium rounded-lg px-2.5 outline-none cursor-pointer text-foreground min-w-[130px]"
          >
            <option value="all">All trips</option>
            {trips.map(trip => (
              <option key={trip.id} value={trip.id}>{trip.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Summary Cards ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">You get back</span>
          <h3 className="text-xl font-medium text-success tabular-nums truncate">
            {formatCurrency(totalYouAreOwed)}
          </h3>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">You owe</span>
          <h3 className="text-xl font-medium text-destructive tabular-nums truncate">
            {formatCurrency(totalYouOwe)}
          </h3>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Net balance</span>
            <span className={cn(
              "text-xs font-medium",
              (totalYouAreOwed - totalYouOwe) >= 0 ? "text-success" : "text-destructive"
            )}>
              {(totalYouAreOwed - totalYouOwe) >= 0 ? 'Clear' : 'Owed'}
            </span>
          </div>
          <h3 className={cn(
            "text-xl font-medium tabular-nums truncate",
            (totalYouAreOwed - totalYouOwe) >= 0 ? "text-success" : "text-destructive"
          )}>
            {(totalYouAreOwed - totalYouOwe) >= 0 ? '+' : ''}{formatCurrency(totalYouAreOwed - totalYouOwe)}
          </h3>
        </div>
      </div>

      {/* ── People & Balances List ─────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-medium flex items-center gap-2 text-foreground">
            <span>Balances by friend</span>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {filteredPeopleBalances.length}
            </span>
          </h2>

          {/* Quick Friend Search Bar */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" strokeWidth={1.6} />
            <Input
              value={friendFilter}
              onChange={e => setFriendFilter(e.target.value)}
              placeholder="Search"
              className="pl-8 pr-7 h-8 text-xs rounded-lg"
            />
            {friendFilter && (
              <button
                onClick={() => setFriendFilter('')}
                className="absolute right-2.5 top-2.5 h-3.5 w-3.5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {filteredPeopleBalances.length === 0 ? (
          <div className="py-14 flex flex-col items-center justify-center text-center space-y-3 bg-card rounded-xl border border-border">
            <div className="h-11 w-11 rounded-xl bg-surface-2 border border-border flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5 text-success" strokeWidth={1.6} />
            </div>
            <div>
              <p className="font-medium text-sm text-foreground">
                {friendFilter ? `No balances matching "${friendFilter}"` : 'All settled'}
              </p>
              <p className="text-xs text-muted-foreground max-w-xs mt-1">
                {friendFilter ? 'Try searching for another friend or bill name.' : 'No unpaid split bills right now.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-2.5">
            {filteredPeopleBalances.map(person => {
              const isExpanded = expandedPersonId === person.contactId;
              const isOwed = person.netBalance > 0;

              return (
                <div 
                  key={person.contactId}
                  className={cn(
                    "bg-card rounded-xl border transition-colors overflow-hidden",
                    isExpanded ? "border-primary/40" : "border-border hover:border-border/80"
                  )}
                >
                  {/* Person Summary Row */}
                  <div 
                    onClick={() => {
                      haptics.light();
                      setExpandedPersonId(isExpanded ? null : person.contactId);
                    }}
                    className="p-4 flex items-center justify-between cursor-pointer select-none gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Avatar */}
                      <div className={cn(
                        "h-10 w-10 rounded-lg flex items-center justify-center shrink-0 border border-border",
                        isOwed ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                      )}>
                        {person.contactAvatar ? (
                          <img src={person.contactAvatar} alt={person.contactName} className="h-full w-full object-cover rounded-lg" />
                        ) : (
                          <User className="h-4.5 w-4.5" strokeWidth={1.6} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-medium text-sm truncate text-foreground">{person.contactName}</h4>
                        <p className={cn(
                          "text-xs font-medium mt-0.5 tabular-nums",
                          isOwed ? "text-success" : "text-destructive"
                        )}>
                          {isOwed ? 'owes you' : 'you owe'} {formatCurrency(Math.abs(person.netBalance))}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      {!isOwed && (
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePayPerson(person);
                          }}
                          className="h-9 px-3.5 rounded-xl text-xs font-bold transition-all bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 flex items-center gap-1.5 active:scale-95"
                          title="1-Tap Pay Back via UPI App"
                        >
                          <Zap className="h-3.5 w-3.5 fill-current" />
                          <span>Pay</span>
                        </Button>
                      )}

                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSettlePerson(person);
                        }}
                        className={cn(
                          "h-9 px-3.5 sm:px-4 rounded-xl text-xs font-bold transition-all border border-transparent shadow-sm",
                          isOwed
                            ? "bg-emerald-500 hover:bg-emerald-600 text-white"
                            : "bg-muted/40 hover:bg-muted/70 text-foreground border border-border/30"
                        )}
                      >
                        {isOwed ? 'Settle' : 'Details'}
                      </Button>
                      
                      <div className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground/50 hover:bg-white/5">
                        {isExpanded ? <ChevronUp className="h-4.5 w-4.5" /> : <ChevronDown className="h-4.5 w-4.5" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Breakdown */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-border/20 bg-black/10 space-y-3">
                          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-2">Unpaid splits & IOUs</p>
                          
                          <div className="space-y-2.5">
                            {person.unpaidExpenses.map(unpaid => {
                              const dateString = new Date(unpaid.expenseDate).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              });

                              return (
                                <div 
                                  key={unpaid.expenseId}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl bg-muted/20 border border-border/10 gap-3 hover:bg-muted/30 transition-colors"
                                >
                                  <div className="flex items-start gap-3 min-w-0">
                                    <div className="h-9 w-9 rounded-xl bg-muted/40 flex items-center justify-center text-muted-foreground shrink-0 mt-0.5">
                                      <Receipt className="h-4.5 w-4.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <h5 className="font-bold text-sm truncate">{unpaid.expenseVendor}</h5>
                                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                                        <span className="flex items-center gap-1 font-mono">
                                          <Calendar className="h-2.5 w-2.5" />
                                          {dateString}
                                        </span>
                                        <span>•</span>
                                        <span>Total bill: {formatCurrency(unpaid.totalAmount)}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                                    <div className="text-left sm:text-right mr-1">
                                      <p className={cn(
                                        "font-mono font-bold text-sm",
                                        unpaid.type === 'you_lent' ? "text-emerald-400" : "text-rose-400"
                                      )}>
                                        {unpaid.type === 'you_lent' ? '+' : '-'}{formatCurrency(unpaid.shareAmount)}
                                      </p>
                                      <span className={cn(
                                        "text-[9px] font-bold uppercase tracking-tighter",
                                        unpaid.type === 'you_lent' ? "text-emerald-400" : "text-rose-400"
                                      )}>
                                        {unpaid.type === 'you_lent' ? 'they owe you' : 'you owe them'}
                                      </span>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-1.5">
                                      {/* 1-Tap Pay Back Button (When you owe them) */}
                                      {unpaid.type === 'you_borrowed' && (
                                        <Button
                                          onClick={() => handlePayUnpaidSplit(unpaid, person.contactId, person.contactName, person.contactAvatar)}
                                          className="h-8 px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-700 text-white text-[10px] font-bold gap-1 transition-all shadow-sm shadow-emerald-500/20 active:scale-95"
                                          title="1-Tap Pay Back via UPI App"
                                        >
                                          <Zap className="h-3 w-3 fill-current" />
                                          <span>Pay</span>
                                        </Button>
                                      )}

                                      {/* Edit Button */}
                                      <Button
                                        onClick={() => handleEditUnpaid(unpaid, person.contactId)}
                                        className="h-8 px-2.5 rounded-xl bg-muted/40 hover:bg-muted/70 text-foreground text-[10px] font-bold gap-1 transition-all border border-border/30"
                                        title="Edit IOU or Split Bill"
                                      >
                                        <Pencil className="h-3 w-3 text-primary" />
                                        <span className="hidden xs:inline">Edit</span>
                                      </Button>

                                      {/* WhatsApp Reminder */}
                                      <Button
                                        onClick={() => handleWhatsAppReminder(unpaid, person.contactId)}
                                        className="h-8 px-2.5 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 text-[10px] font-bold gap-1 transition-all border border-primary/20"
                                        title="Send WhatsApp Reminder"
                                      >
                                        <Share2 className="h-3 w-3" />
                                        <span className="hidden sm:inline">Remind</span>
                                      </Button>

                                      {/* Mark Settled */}
                                      <Button
                                        onClick={() => handleMarkSplitPaid(unpaid, person.contactId)}
                                        className="h-8 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold gap-1 transition-all border-none"
                                        title="Mark as paid"
                                      >
                                        <Check className="h-3 w-3" strokeWidth={3} />
                                        <span>Paid</span>
                                      </Button>

                                      {/* Delete Button */}
                                      <Button
                                        onClick={() => setDeletingExpenseId(unpaid.expenseId)}
                                        className="h-8 w-8 p-0 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-all border border-rose-500/20 flex items-center justify-center shrink-0"
                                        title="Delete IOU or Expense"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Info Card */}
      <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-primary/5 text-xs text-muted-foreground leading-relaxed border border-primary/10">
        <Info className="h-4.5 w-4.5 shrink-0 text-primary mt-0.5" />
        <p>
          Search for friends, edit any direct IOU or split bill expense, mark bills as Paid when settled, or tap Settle to clear all balances at once.
        </p>
      </div>

      {/* ── Settle Up Confirmation Dialog ─────────────────────────── */}
      <AlertDialog open={isSettling} onOpenChange={(open) => {
        setIsSettling(open);
        if (!open) setSettlePerson(null);
      }}>
        <AlertDialogContent className="rounded-3xl border-border/40 glass max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">
              Clear balances with {settlePerson?.contactName}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs leading-relaxed">
              This will mark all {settlePerson?.unpaidExpenses.length} unpaid bills with {settlePerson?.contactName} as paid.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {settlePerson && (
            <div className="py-2 space-y-4">
              <div className={cn(
                "p-4 rounded-2xl border text-center space-y-1 bg-black/10",
                settlePerson.netBalance > 0 ? "border-emerald-500/20" : "border-rose-500/20"
              )}>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  {settlePerson.netBalance > 0 ? "They owe you" : "You owe them"}
                </p>
                <h4 className={cn(
                  "text-2xl font-display font-black",
                  settlePerson.netBalance > 0 ? "text-emerald-400" : "text-rose-400"
                )}>
                  {formatCurrency(Math.abs(settlePerson.netBalance))}
                </h4>
              </div>

              <div className="space-y-2 text-left px-1">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  Settle Amount (INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2 text-xs font-mono text-muted-foreground">₹</span>
                  <Input
                    type="number"
                    value={settleAmount || ''}
                    onChange={e => {
                      const val = parseFloat(e.target.value);
                      setSettleAmount(isNaN(val) ? 0 : val);
                    }}
                    placeholder="0.00"
                    className="pl-7 h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono"
                  />
                </div>
              </div>

              {(() => {
                const isOwed = settlePerson.netBalance > 0;
                const contactObj = contacts.find(c => c.id === settlePerson.contactId);
                const currentUpi = isOwed ? settings.upiId : contactObj?.upiId;

                if (!currentUpi) {
                  return (
                    <div className="space-y-3 p-4 rounded-2xl bg-muted/20 border border-border/20 text-left">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-bold">UPI Payments Offline</p>
                          <p className="text-[10px] text-muted-foreground">
                            {isOwed 
                              ? "Set your UPI ID to show a settlement QR Code for them to scan." 
                              : `Add ${settlePerson.contactName}'s UPI ID to generate a payment link & QR Code.`}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <Input
                          value={tempUpiId}
                          onChange={e => setTempUpiId(e.target.value)}
                          placeholder="e.g. name@upi"
                          className="h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono"
                        />
                        <Button
                          onClick={() => {
                            if (!tempUpiId.trim()) return;
                            if (isOwed) {
                              const updated = { ...settings, upiId: tempUpiId.trim() };
                              settingsService.save(updated);
                              setSettings(updated);
                              toast.success('Your UPI ID saved');
                            } else {
                              if (contactObj) {
                                contactService.updateContact({
                                  ...contactObj,
                                  upiId: tempUpiId.trim()
                                });
                                toast.success(`${settlePerson.contactName}'s UPI ID saved`);
                                loadData();
                              }
                            }
                            haptics.success();
                          }}
                          className="h-9 px-3 rounded-xl bg-primary text-primary-foreground font-bold text-xs"
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  );
                }

                const upiUrl = `upi://pay?pa=${currentUpi}&pn=${encodeURIComponent(isOwed ? (settings.billedFrom.name || 'User') : settlePerson.contactName)}&am=${settleAmount.toFixed(2)}&cu=INR`;

                return (
                  <div className="p-4 rounded-2xl bg-muted/20 border border-border/20 flex flex-col items-center gap-3">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      {isOwed ? "Ask them to scan this QR" : "Scan to pay or tap pay button"}
                    </p>

                    <div className="relative p-[3px] bg-gradient-to-tr from-primary via-violet-500 to-cyan-400 rounded-[22px] shadow-glow-sm shrink-0">
                      <div className="relative p-2 bg-white rounded-[19px] flex items-center justify-center overflow-hidden">
                        <canvas id="upi-qrcode-canvas" className="rounded-lg h-32 w-32" />
                        <div className="absolute inset-0 m-auto w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center shadow-md border-2 border-white overflow-hidden z-10">
                          <img src="/logo.png" alt="Logo" className="h-4.5 w-4.5 object-contain" />
                        </div>
                        <div className="scanner-line" />
                      </div>
                    </div>

                    <div className="text-center w-full space-y-2">
                      <p className="text-xs font-mono font-bold select-all text-primary">{currentUpi}</p>
                      
                      <div className="flex justify-center gap-4">
                        <button 
                          onClick={() => {
                            if (isOwed) {
                              const updated = { ...settings, upiId: '' };
                              settingsService.save(updated);
                              setSettings(updated);
                            } else {
                              if (contactObj) {
                                contactService.updateContact({ ...contactObj, upiId: undefined });
                                loadData();
                              }
                            }
                            setTempUpiId('');
                            toast.info('UPI ID cleared. You can enter a new one.');
                            haptics.selection();
                          }}
                          className="text-[9px] text-muted-foreground hover:underline uppercase tracking-wider font-bold"
                        >
                          Change UPI ID
                        </button>
                        
                        <button 
                          onClick={() => handleCopyLink(upiUrl)}
                          className="text-[9px] text-muted-foreground hover:underline uppercase tracking-wider font-bold flex items-center gap-1"
                        >
                          {copiedUpi ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedUpi ? 'Copied' : 'Copy Link'}</span>
                        </button>
                      </div>
                    </div>

                    {!isOwed && (
                      <Button
                        onClick={() => {
                          setIsSettling(false);
                          handlePayPerson(settlePerson);
                        }}
                        className="flex items-center justify-center gap-2 w-full h-11 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md mt-1"
                      >
                        <Zap className="h-4 w-4 fill-current" />
                        <span>Pay via UPI App Chooser</span>
                      </Button>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl border-white/10 hover:bg-white/5">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmSettlePerson}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white border-none"
            >
              Clear Balances (Mark Paid)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Quick UPI QR Code Modal ─────────────────────────── */}
      <AlertDialog open={isQuickQrOpen} onOpenChange={setIsQuickQrOpen}>
        <AlertDialogContent className="rounded-3xl border-border/40 glass max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold flex items-center gap-2">
              <QrCode className="h-6 w-6 text-primary animate-pulse" />
              <span>Quick UPI QR Code</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs">
              Generate a scan-to-pay QR code for any amount using your UPI ID.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="py-2 space-y-4 text-left">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Your UPI ID
              </label>
              <Input
                value={quickUpiId}
                onChange={e => setQuickUpiId(e.target.value)}
                placeholder="yourname@upi"
                className="h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Request Amount (INR)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-mono text-muted-foreground">₹</span>
                <Input
                  type="number"
                  value={quickAmount || ''}
                  onChange={e => {
                    const val = parseFloat(e.target.value);
                    setQuickAmount(isNaN(val) ? 0 : val);
                  }}
                  placeholder="0.00"
                  className="pl-7 h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono"
                />
              </div>
            </div>

            {quickUpiId.trim() ? (
              <div className="p-4 rounded-2xl bg-muted/20 border border-border/20 flex flex-col items-center gap-3">
                <div className="relative p-[3px] bg-gradient-to-tr from-primary via-violet-500 to-cyan-400 rounded-[22px] shadow-glow-sm shrink-0">
                  <div className="relative p-2 bg-white rounded-[19px] flex items-center justify-center overflow-hidden">
                    <canvas id="quick-upi-canvas" className="rounded-lg h-32 w-32" />
                    <div className="absolute inset-0 m-auto w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center shadow-md border-2 border-white overflow-hidden z-10">
                      <img src="/logo.png" alt="Logo" className="h-4.5 w-4.5 object-contain" />
                    </div>
                    <div className="scanner-line" />
                  </div>
                </div>
                
                <div className="text-center w-full space-y-1.5">
                  <p className="text-xs font-mono font-bold text-primary select-all">
                    {quickUpiId}
                  </p>
                  
                  {(() => {
                    const name = settings.billedFrom.name || 'User';
                    const upiUrl = `upi://pay?pa=${quickUpiId.trim()}&pn=${encodeURIComponent(name)}&am=${quickAmount.toFixed(2)}&cu=INR`;
                    return (
                      <button 
                        onClick={() => handleCopyLink(upiUrl)}
                        className="text-[9px] text-muted-foreground hover:underline uppercase tracking-wider font-bold mx-auto flex items-center gap-1"
                      >
                        {copiedUpi ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    );
                  })()}
                </div>
                {quickAmount > 0 && (
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                    Requesting: {formatCurrency(quickAmount)}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-muted-foreground rounded-2xl bg-muted/20 border border-border/20">
                Please enter your UPI ID to generate the QR Code.
              </div>
            )}
          </div>

          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl border-white/10 hover:bg-white/5">Close</AlertDialogCancel>
            {quickUpiId.trim() && (
              <Button
                onClick={() => {
                  const updated = { ...settings, upiId: quickUpiId.trim() };
                  settingsService.save(updated);
                  setSettings(updated);
                  toast.success('Your UPI ID saved to Settings');
                  setIsQuickQrOpen(false);
                }}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white border-none text-xs font-bold"
              >
                Save UPI & Close
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Log Direct IOU / Debt Modal ─────────────────────────── */}
      <AlertDialog open={isIouOpen} onOpenChange={setIsIouOpen}>
        <AlertDialogContent className="rounded-3xl border-border/40 glass max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-primary" />
              <span>Log Direct IOU / Debt</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs">
              Search for a friend and log a direct balance without splitting a bill.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="py-2 space-y-4 text-left">
            {/* Direction selector */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Transaction Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIouType('you_owe')}
                  className={cn(
                    "h-10 rounded-xl text-xs font-bold transition-all border border-transparent shadow-sm flex items-center justify-center gap-1.5",
                    iouType === 'you_owe' 
                      ? "bg-rose-500 hover:bg-rose-600 text-white font-black" 
                      : "bg-muted/40 hover:bg-muted/60 text-muted-foreground"
                  )}
                >
                  <ArrowDownLeft className="h-4 w-4" />
                  You Owe Them
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIouType('owes_you')}
                  className={cn(
                    "h-10 rounded-xl text-xs font-bold transition-all border border-transparent shadow-sm flex items-center justify-center gap-1.5",
                    iouType === 'owes_you' 
                      ? "bg-emerald-500 hover:bg-emerald-600 text-white font-black" 
                      : "bg-muted/40 hover:bg-muted/60 text-muted-foreground"
                  )}
                >
                  <ArrowUpRight className="h-4 w-4" />
                  They Owe You
                </Button>
              </div>
            </div>

            {/* Friend Search Selector */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Select Friend
              </label>
              <FriendSearchSelector
                value={iouContactId}
                onChange={(id) => setIouContactId(id as string)}
                placeholder="Search friend by name, phone or UPI..."
              />
            </div>

            {/* Amount Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Amount (INR)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-mono text-muted-foreground">₹</span>
                <Input
                  type="number"
                  value={iouAmount || ''}
                  onChange={e => {
                    const val = parseFloat(e.target.value);
                    setIouAmount(isNaN(val) ? 0 : val);
                  }}
                  placeholder="0.00"
                  className="pl-7 h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono font-bold text-foreground"
                />
              </div>
            </div>

            {/* Description Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                For / Description
              </label>
              <Input
                value={iouDescription}
                onChange={e => setIouDescription(e.target.value)}
                placeholder="e.g. Uber ride, dinner, cash loan"
                className="h-9 text-xs rounded-xl bg-background/50 border-border/40 font-bold"
              />
            </div>

            {/* Date Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Date
              </label>
              <Input
                type="date"
                value={iouDate}
                onChange={e => setIouDate(e.target.value)}
                className="h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono text-foreground font-bold"
              />
            </div>
          </div>

          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl border-white/10 hover:bg-white/5">Cancel</AlertDialogCancel>
            <Button
              onClick={handleSaveIou}
              disabled={isSavingIou || !iouContactId || iouAmount <= 0}
              className="rounded-xl bg-primary hover:bg-primary/90 text-white border-none text-xs font-bold px-4"
            >
              {isSavingIou ? 'Saving...' : 'Log IOU'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Edit Direct IOU Modal ─────────────────────────── */}
      <AlertDialog open={isEditIouOpen} onOpenChange={setIsEditIouOpen}>
        <AlertDialogContent className="rounded-3xl border-border/40 glass max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Pencil className="h-5 w-5 text-primary" />
                <span>Edit Direct IOU</span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (editingUnpaid) {
                    setDeletingExpenseId(editingUnpaid.expenseId);
                  }
                }}
                className="h-8 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-xl"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
              </Button>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs">
              Update the friend, amount, or details for this direct debt.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="py-2 space-y-4 text-left">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Transaction Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditIouType('you_owe')}
                  className={cn(
                    "h-10 rounded-xl text-xs font-bold transition-all border border-transparent shadow-sm flex items-center justify-center gap-1.5",
                    editIouType === 'you_owe' 
                      ? "bg-rose-500 hover:bg-rose-600 text-white font-black" 
                      : "bg-muted/40 hover:bg-muted/60 text-muted-foreground"
                  )}
                >
                  <ArrowDownLeft className="h-4 w-4" />
                  You Owe Them
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditIouType('owes_you')}
                  className={cn(
                    "h-10 rounded-xl text-xs font-bold transition-all border border-transparent shadow-sm flex items-center justify-center gap-1.5",
                    editIouType === 'owes_you' 
                      ? "bg-emerald-500 hover:bg-emerald-600 text-white font-black" 
                      : "bg-muted/40 hover:bg-muted/60 text-muted-foreground"
                  )}
                >
                  <ArrowUpRight className="h-4 w-4" />
                  They Owe You
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Friend
              </label>
              <FriendSearchSelector
                value={editIouContactId}
                onChange={(id) => setEditIouContactId(id as string)}
                placeholder="Search friend..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Amount (INR)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-mono text-muted-foreground">₹</span>
                <Input
                  type="number"
                  value={editIouAmount || ''}
                  onChange={e => {
                    const val = parseFloat(e.target.value);
                    setEditIouAmount(isNaN(val) ? 0 : val);
                  }}
                  placeholder="0.00"
                  className="pl-7 h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono font-bold text-foreground"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Description / Note
              </label>
              <Input
                value={editIouDescription}
                onChange={e => setEditIouDescription(e.target.value)}
                placeholder="Description"
                className="h-9 text-xs rounded-xl bg-background/50 border-border/40 font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Date
              </label>
              <Input
                type="date"
                value={editIouDate}
                onChange={e => setEditIouDate(e.target.value)}
                className="h-9 text-xs rounded-xl bg-background/50 border-border/40 font-mono text-foreground font-bold"
              />
            </div>
          </div>

          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl border-white/10 hover:bg-white/5">Cancel</AlertDialogCancel>
            <Button
              onClick={handleSaveEditIou}
              disabled={isSavingEditIou || !editIouContactId || editIouAmount <= 0}
              className="rounded-xl bg-primary hover:bg-primary/90 text-white border-none text-xs font-bold px-4"
            >
              {isSavingEditIou ? 'Saving...' : 'Save Changes'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Edit Split Bill Expense Form ─────────────────────────── */}
      {isEditExpenseOpen && editingExpense && (
        <ExpenseForm
          open={isEditExpenseOpen}
          onOpenChange={setIsEditExpenseOpen}
          initialData={editingExpense}
          isEdit={true}
          onSubmit={(updated) => {
            storageService.updateExpense(updated);
            toast.success('Split bill expense updated successfully');
            setIsEditExpenseOpen(false);
            setEditingExpense(null);
            haptics.success();
          }}
        />
      )}

      {/* ── Delete Confirmation Dialog ─────────────────────────── */}
      <AlertDialog open={!!deletingExpenseId} onOpenChange={(open) => {
        if (!open) setDeletingExpenseId(null);
      }}>
        <AlertDialogContent className="rounded-3xl border-border/40 glass max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-rose-500 flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              <span>Delete IOU / Expense?</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs leading-relaxed">
              Are you sure you want to delete this IOU or split bill expense? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl border-white/10 hover:bg-white/5">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                if (deletingExpenseId) {
                  handleDeleteExpense(deletingExpenseId);
                }
              }}
              className="rounded-xl bg-rose-500 hover:bg-rose-600 text-white border-none font-bold text-xs"
            >
              Delete Expense
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── 1-Tap Pay Back with Payment App Chooser Modal ────────── */}
      {payModal && (
        <PaymentAppChooserModal
          isOpen={payModal.isOpen}
          onClose={() => setPayModal(null)}
          contact={payModal.contact}
          amount={payModal.amount}
          transactionNote={payModal.transactionNote}
          onMarkAsPaid={() => {
            payModal.onPaid();
            setPayModal(null);
          }}
          onContactUpdated={() => {
            loadData();
          }}
        />
      )}
    </div>
  );
}
