import { useState, useMemo, useEffect, useRef } from 'react';
import { format } from 'date-fns';
import {
  Edit, Trash2, Eye, Filter, Download, Search,
  Receipt, ChevronDown, CheckSquare, Square, X,
  SlidersHorizontal, FileText, FileSpreadsheet, Briefcase,
  MoreVertical, ArrowUpDown, Tag, Share2, ZoomIn, RefreshCw,
  Camera, Calendar, Users, Radio
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { ContactlessExchangeModal } from '@/components/nfc/ContactlessExchangeModal';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Checkbox } from '@/components/ui/checkbox';

import { Expense, ExpenseStatus, ExpenseSummary } from '@/types/expense';
import { getCategoryConfig } from '@/lib/categories';
import { categoryService } from '@/lib/category-service';
import { contactService } from '@/lib/contact-service';
import { generateExpensesPDF } from '@/lib/pdf-generator';
import { exportCSV } from '@/lib/csv-exporter';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { ExpenseForm } from './expense-form';
import { formatCurrency, cn, rewardBurst } from '@/lib/utils';
import { ExportDialog } from './export-dialog';
import { ImageViewer } from './image-viewer';
import { ExpenseItem } from './expense-item';
import { PullToRefresh } from './pull-to-refresh';
import { ExpenseDetailView } from './ExpenseDetailView';

interface ExpenseListProps {
  expenses: Expense[];
  initialFilterType?: 'all' | 'personal' | 'reimbursable';
  showTypeTabs?: boolean;
  title?: string;
  onUpdateExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete?: (ids: string[]) => void;
  onBatchStatus?: (ids: string[], status: ExpenseStatus) => void;
}

type SortKey = 'date' | 'amount' | 'vendor' | 'status';
type SortDir = 'asc' | 'desc';

const STATUS_COLORS: Record<ExpenseStatus, string> = {
  pending: 'status-pending',
  approved: 'status-approved',
  reimbursed: 'status-reimbursed',
  rejected: 'status-rejected',
};

export function ExpenseList({
  expenses, initialFilterType = 'all', showTypeTabs = true, title, onUpdateExpense, 
  onDeleteExpense, onDeleteAll, onBatchDelete, onBatchStatus
}: ExpenseListProps) {
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState<'all' | 'personal' | 'reimbursable'>(initialFilterType);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() => 
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'cards' : 'table'
  );
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);
  const [nfcReceiveOpen, setNfcReceiveOpen] = useState(false);

  // Slide-to-select variables
  const isSlidingRef = useRef(false);
  const slideActionRef = useRef<'select' | 'deselect' | null>(null);
  const lastSlidIdRef = useRef<string | null>(null);

  const handleMouseDown = (e: React.MouseEvent, id: string) => {
    // Only start slide selection if selection is already active
    if (selected.size === 0) return;
    if (e.button !== 0) return; // Only left click

    isSlidingRef.current = true;
    const isSelected = selected.has(id);
    slideActionRef.current = isSelected ? 'deselect' : 'select';
    lastSlidIdRef.current = id;

    toggleSelect(id);
  };

  const handleMouseEnter = (id: string) => {
    if (!isSlidingRef.current || !slideActionRef.current) return;
    if (lastSlidIdRef.current === id) return;

    lastSlidIdRef.current = id;
    haptics.selection();

    setSelected(prev => {
      const next = new Set(prev);
      if (slideActionRef.current === 'select') {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleTouchStart = (e: React.TouchEvent, id: string) => {
    if (selected.size === 0) return;

    isSlidingRef.current = true;
    const isSelected = selected.has(id);
    slideActionRef.current = isSelected ? 'deselect' : 'select';
    lastSlidIdRef.current = id;

    toggleSelect(id);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isSlidingRef.current || !slideActionRef.current) return;

    const touch = e.touches[0];
    const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
    const itemEl = targetEl?.closest('[data-expense-id]');
    const id = itemEl?.getAttribute('data-expense-id');

    if (id && lastSlidIdRef.current !== id) {
      lastSlidIdRef.current = id;
      haptics.selection();

      setSelected(prev => {
        const next = new Set(prev);
        if (slideActionRef.current === 'select') {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
    }
  };

  const handleTouchEnd = () => {
    isSlidingRef.current = false;
    slideActionRef.current = null;
    lastSlidIdRef.current = null;
  };

  const handleMouseUp = () => {
    isSlidingRef.current = false;
    slideActionRef.current = null;
    lastSlidIdRef.current = null;
  };

  useEffect(() => {
    const onMouseUp = () => handleMouseUp();
    const onTouchMove = (e: TouchEvent) => {
      if (isSlidingRef.current) {
        if (e.cancelable) e.preventDefault();
        handleTouchMove(e);
      }
    };
    const onTouchEnd = () => handleTouchEnd();

    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);

    return () => {
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  useEffect(() => {
    setFilterType(initialFilterType);
  }, [initialFilterType]);

  const filteredExpenses = useMemo(() => {
    let list = expenses.filter(e => {
      const catOk = filterCategory === 'all' || e.category === filterCategory;
      const statusOk = filterStatus === 'all' || e.status === filterStatus;
      const q = search.toLowerCase();
      const searchOk = !q || e.vendor.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q);
      const typeOk = filterType === 'all' || 
        (filterType === 'personal' && !e.isReimbursement) || 
        (filterType === 'reimbursable' && e.isReimbursement);
      return catOk && statusOk && searchOk && typeOk;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
      else if (sortKey === 'amount') cmp = a.amount - b.amount;
      else if (sortKey === 'vendor') cmp = a.vendor.localeCompare(b.vendor);
      else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [expenses, filterCategory, filterStatus, search, sortKey, sortDir, filterType]);

  const summary: ExpenseSummary = useMemo(() => ({
    total: filteredExpenses.reduce((s, e) => s + e.amount, 0),
    pending: filteredExpenses.filter(e => e.status === 'pending').reduce((s, e) => s + e.amount, 0),
    approved: filteredExpenses.filter(e => e.status === 'approved').reduce((s, e) => s + e.amount, 0),
    reimbursed: filteredExpenses.filter(e => e.status === 'reimbursed').reduce((s, e) => s + e.amount, 0),
    rejected: filteredExpenses.filter(e => e.status === 'rejected').reduce((s, e) => s + e.amount, 0),
    count: filteredExpenses.length,
  }), [filteredExpenses]);

  const handleRefresh = async () => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    toast.success('Updated');
  };

  const handleStatusChange = (id: string, status: ExpenseStatus) => {
    const exp = expenses.find(e => e.id === id);
    if (exp) onUpdateExpense({ ...exp, status });
  };

  const contacts = contactService.getContacts();

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
    haptics.light();
  };

  const toggleSelect = (id: string) => {
    haptics.selection();
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const reimbursableExpenses = filteredExpenses.filter(e => e.status !== 'reimbursed');
  const isAllReimbursableSelected = reimbursableExpenses.length > 0 && reimbursableExpenses.every(e => selected.has(e.id));

  const toggleSelectAll = () => {
    haptics.selection();
    if (reimbursableExpenses.length === 0) return;
    if (isAllReimbursableSelected) {
      setSelected(prev => {
        const next = new Set(prev);
        reimbursableExpenses.forEach(e => next.delete(e.id));
        return next;
      });
    } else {
      setSelected(prev => {
        const next = new Set(prev);
        reimbursableExpenses.forEach(e => next.add(e.id));
        return next;
      });
    }
  };

  const clearSelection = () => setSelected(new Set());

  const handleExportPDF = async (shareMessage?: string) => {
    const settings = settingsService.get();
    const dataToExport = selected.size > 0 
      ? filteredExpenses.filter(e => selected.has(e.id))
      : filteredExpenses;
    
    if (dataToExport.length === 0) {
      toast.error('No expenses to export');
      return;
    }

    const toastId = toast.loading('Generating PDF report...');
    try {
      const exportSummary = selected.size > 0 ? {
        total: dataToExport.reduce((s, e) => s + e.amount, 0),
        pending: dataToExport.filter(e => e.status === 'pending').reduce((s, e) => s + e.amount, 0),
        approved: dataToExport.filter(e => e.status === 'approved').reduce((s, e) => s + e.amount, 0),
        reimbursed: dataToExport.filter(e => e.status === 'reimbursed').reduce((s, e) => s + e.amount, 0),
        rejected: dataToExport.filter(e => e.status === 'rejected').reduce((s, e) => s + e.amount, 0),
        count: dataToExport.length,
      } : summary;

      const { invoiceNo } = await generateExpensesPDF(dataToExport, exportSummary, {
        title: 'Expense Reimbursement Invoice',
        billedTo: settings.billedTo,
        billedFrom: settings.billedFrom,
        shareMessage,
      });

      try {
        const { reimbursementService } = await import('@/lib/reimbursement-service');
        reimbursementService.addReport({
          invoiceNo,
          title: 'Reimbursement Claim',
          expenseIds: dataToExport.map(e => e.id),
          totalAmount: exportSummary.total,
          count: dataToExport.length,
        });
      } catch (err) {
        console.error('Failed to save reimbursement report:', err);
      }

      toast.success('Report generated successfully', { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate PDF', { id: toastId });
    }
  };

  const FilterPanel = () => (
    <div className="space-y-4 p-1">
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Category</p>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="bg-muted/50 h-9">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categoryService.getAll().map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>{cat.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Status</p>
        <div className="grid grid-cols-2 gap-2">
          {['all', 'pending', 'approved', 'reimbursed', 'rejected'].map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-medium border capitalize transition-all",
                filterStatus === s
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:border-border/80"
              )}
            >
              {s === 'all' ? 'All' : s}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Sort By</p>
        <div className="grid grid-cols-2 gap-2">
          {(['date', 'amount', 'vendor', 'status'] as SortKey[]).map(k => (
            <button
              key={k}
              onClick={() => toggleSort(k)}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-medium border capitalize transition-all flex items-center justify-between",
                sortKey === k
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:border-border/80"
              )}
            >
              {k}
              {sortKey === k && (
                <span className="text-[10px]">{sortDir === 'desc' ? '↓' : '↑'}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const groupedExpenses = useMemo(() => {
    const groups: Record<string, { expenses: Expense[], total: number }> = {};
    filteredExpenses.forEach(e => {
      const date = e.date;
      if (!groups[date]) groups[date] = { expenses: [], total: 0 };
      groups[date].expenses.push(e);
      groups[date].total += e.amount;
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredExpenses]);

  return (
    <div className="space-y-4">
      {selected.size > 0 && (
        <div className="bg-card border border-primary/30 rounded-xl p-3 flex flex-col gap-3 animate-slide-right shadow-md">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-primary uppercase tracking-wider">{selected.size} Selected</span>
            <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={clearSelection}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex flex-wrap gap-1.5 flex-1">
              {(['approved', 'reimbursed', 'rejected'] as ExpenseStatus[]).map(s => (
                <Button key={s} size="sm" variant="outline" className="h-8 text-[10px] px-2.5 capitalize font-bold" onClick={() => { 
                  onBatchStatus?.(Array.from(selected), s); 
                  if (s === 'reimbursed' || s === 'approved') rewardBurst();
                  clearSelection(); 
                }}>
                  {s}
                </Button>
              ))}
              <Button size="sm" variant="outline" className="h-8 text-[10px] px-2.5 text-destructive border-destructive/20 font-bold" onClick={() => { onBatchDelete?.(Array.from(selected)); clearSelection(); }}>
                Delete
              </Button>
            </div>
            <Button size="sm" className="h-8 text-[10px] px-3 bg-primary text-white font-bold" onClick={() => setExportDialogOpen(true)}>
              Share PDF
            </Button>
          </div>
        </div>
      )}

      {title && (
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-medium tracking-tight text-foreground">{title}</h2>
          <span className="text-xs font-mono text-muted-foreground tabular-nums">
            {filteredExpenses.length} {filteredExpenses.length === 1 ? 'item' : 'items'}
          </span>
        </div>
      )}

      {showTypeTabs && (
        <div className="flex bg-surface-2 p-1 rounded-xl w-full border border-border/50">
        {(['all', 'personal', 'reimbursable'] as const).map(t => {
          const active = filterType === t;
          const count = expenses.filter(e => {
            if (t === 'all') return true;
            if (t === 'personal') return !e.isReimbursement;
            return e.isReimbursement;
          }).length;
          
          return (
            <button
              key={t}
              onClick={() => {
                haptics.selection();
                setFilterType(t);
              }}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-1 py-3 rounded-xl transition-all duration-300",
                active 
                  ? "bg-card text-primary shadow-sm border border-border" 
                  : "text-muted-foreground hover:text-foreground hover:bg-surface-3"
              )}
            >
              <div className="flex items-center gap-1.5">
                {t === 'personal' ? <Tag className="h-3 w-3" /> : t === 'reimbursable' ? <Briefcase className="h-3 w-3" /> : <SlidersHorizontal className="h-3 w-3" />}
                <span className="capitalize text-[10px] font-black uppercase tracking-widest">{t}</span>
              </div>
              <span className={cn(
                "text-[9px] font-medium opacity-60",
                active ? "text-primary" : "text-muted-foreground"
              )}>
                {count} items
              </span>
            </button>
          );
        })}
      </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
          <Input placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-card border-border h-9 rounded-lg" />
        </div>
        <div className="flex bg-surface-2 p-0.5 rounded-lg border border-border">
          <button onClick={() => { setViewMode('cards'); haptics.selection(); }} className={cn("h-8 w-8 flex items-center justify-center rounded-md transition-colors", viewMode === 'cards' ? "bg-card text-foreground border border-border" : "text-muted-foreground hover:text-foreground")} aria-label="Card view"><MoreVertical className="h-3.5 w-3.5 rotate-90" strokeWidth={1.6} /></button>
          <button onClick={() => { setViewMode('table'); haptics.selection(); }} className={cn("h-8 w-8 flex items-center justify-center rounded-md transition-colors", viewMode === 'table' ? "bg-card text-foreground border border-border" : "text-muted-foreground hover:text-foreground")} aria-label="Table view"><ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.6} /></button>
        </div>
        <Button 
          variant="outline" 
          size="icon" 
          onClick={toggleSelectAll} 
          className={cn(
            "h-9 w-9 shrink-0 rounded-lg bg-card border-border text-muted-foreground hover:text-foreground",
            isAllReimbursableSelected && "text-primary border-primary/40 bg-primary/10"
          )}
          title={isAllReimbursableSelected ? "Deselect all" : "Select all"}
        >
          {isAllReimbursableSelected ? (
            <CheckSquare className="h-4 w-4 text-primary" strokeWidth={1.6} />
          ) : (
            <Square className="h-4 w-4" strokeWidth={1.6} />
          )}
        </Button>

        <Button 
          variant="outline" 
          size="icon" 
          onClick={() => {
            haptics.selection();
            setNfcReceiveOpen(true);
          }} 
          className="h-9 w-9 shrink-0 rounded-lg bg-card border-border text-muted-foreground hover:text-foreground"
          title="Receive contactless expense (NFC)"
        >
          <Radio className="h-4 w-4" strokeWidth={1.6} />
        </Button>
        <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 rounded-lg bg-card border-border"><SlidersHorizontal className="h-4 w-4" strokeWidth={1.6} /></Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="bg-card rounded-t-2xl border-t border-border pb-12"><FilterPanel /></SheetContent>
        </Sheet>

        <ContactlessExchangeModal
          isOpen={nfcReceiveOpen}
          onClose={() => setNfcReceiveOpen(false)}
          defaultMode="receive"
        />
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
        {viewMode === 'cards' ? (
          <PullToRefresh onRefresh={handleRefresh}>
            <div className="space-y-8 py-2">
              {groupedExpenses.length === 0 ? (
                 <div className="py-20 text-center">
                    <div className="h-16 w-16 rounded-full bg-muted/20 flex items-center justify-center mx-auto mb-4 border border-dashed border-border">
                      <Receipt className="h-8 w-8 text-muted-foreground/30" />
                    </div>
                    <p className="font-bold text-muted-foreground">No matches found</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">Try adjusting your filters or search terms</p>
                 </div>
              ) : groupedExpenses.map(([date, { expenses: groupExpenses, total }]) => (
                <div key={date} className="space-y-2.5">
                   <div className="flex items-center justify-between px-1">
                      <h4 className="text-xs font-medium text-muted-foreground">
                        {format(new Date(date), 'EEEE, MMM d')}
                      </h4>
                      <p className="text-xs font-medium text-muted-foreground tabular-nums">
                        <span className="text-foreground">{formatCurrency(total)}</span>
                      </p>
                   </div>
                    <div className="space-y-3">
                     {groupExpenses.map(expense => (
                       <div
                         key={expense.id}
                         data-expense-id={expense.id}
                         onMouseDown={(e) => handleMouseDown(e, expense.id)}
                         onMouseEnter={() => handleMouseEnter(expense.id)}
                         onTouchStart={(e) => handleTouchStart(e, expense.id)}
                         className="select-none"
                       >
                         <ExpenseItem
                           expense={expense}
                           isSelected={selected.has(expense.id)}
                           onToggleSelect={toggleSelect}
                           onView={setSelectedExpense}
                           onEdit={setEditingExpense}
                           onDelete={onDeleteExpense}
                           onStatusChange={handleStatusChange}
                         />
                       </div>
                     ))}
                    </div>
                </div>
              ))}
            </div>
          </PullToRefresh>
        ) : (
          <div className="rounded-xl border border-border bg-card overflow-hidden overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-2/60 border-b border-border">
                  <th className="px-4 py-3 w-10"><Checkbox checked={isAllReimbursableSelected} onCheckedChange={toggleSelectAll} /></th>
                  <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Vendor</th>
                  <th className="px-4 py-3 text-xs font-medium text-muted-foreground text-right">Amount</th>
                  <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredExpenses.map(expense => (
                  <tr key={expense.id} className={cn("hover:bg-surface-2/50 transition-colors cursor-pointer", selected.has(expense.id) ? "bg-primary/5" : "")} onClick={() => toggleSelect(expense.id)}>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}><Checkbox checked={selected.has(expense.id)} onCheckedChange={() => toggleSelect(expense.id)} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-foreground">{expense.vendor}</p>
                        {expense.isReimbursement && <Briefcase className="h-3 w-3 text-primary" strokeWidth={1.6} />}
                      </div>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">{format(new Date(expense.date), 'dd/MM/yy')}</p>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-mono font-medium tabular-nums text-foreground">{formatCurrency(expense.amount)}</td>
                    <td className="px-4 py-3">
                      {expense.isReimbursement && (
                        <Badge className={cn("text-xs font-medium capitalize", STATUS_COLORS[expense.status])}>{expense.status}</Badge>
                      )}
                    </td>
                    <td className="p-4" onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-card border-border rounded-lg min-w-[120px] shadow-lg">
                          <DropdownMenuItem onClick={() => setSelectedExpense(expense)} className="gap-2 text-xs font-medium"><Eye className="h-3.5 w-3.5" /> View</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditingExpense(expense)} className="gap-2 text-xs font-medium"><Edit className="h-3.5 w-3.5" /> Edit</DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-border/50" />
                          <DropdownMenuItem className="text-destructive gap-2 text-xs font-medium" onClick={() => onDeleteExpense(expense.id)}><Trash2 className="h-3.5 w-3.5" /> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ExpenseDetailView 
        expense={selectedExpense} 
        onClose={() => setSelectedExpense(null)} 
        onEdit={(exp) => {
          setEditingExpense(exp);
          setSelectedExpense(null);
        }}
        onDelete={(id) => {
          onDeleteExpense(id);
          setSelectedExpense(null);
        }}
        onUpdateExpense={(updated) => {
          onUpdateExpense(updated);
          if (selectedExpense && selectedExpense.id === updated.id) {
            setSelectedExpense(updated);
          }
        }}
      />

      <ImageViewer src={viewingReceipt || ''} isOpen={!!viewingReceipt} onClose={() => setViewingReceipt(null)} title="Receipt" />
      <Dialog open={!!editingExpense} onOpenChange={open => !open && setEditingExpense(null)}>
        <DialogContent className="bg-card w-[95vw] sm:max-w-xl max-h-[92vh] overflow-y-auto overflow-x-hidden p-0 sm:p-6 rounded-2xl border-border shadow-xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Edit Expense</DialogTitle>
          </DialogHeader>
          {editingExpense && <ExpenseForm onSubmit={exp => { onUpdateExpense(exp); setEditingExpense(null); }} initialData={editingExpense} isEdit onClose={() => setEditingExpense(null)} />}
        </DialogContent>
      </Dialog>
      <ExportDialog isOpen={exportDialogOpen} onClose={() => setExportDialogOpen(false)} onConfirm={handleExportPDF} title="Export PDF" count={filteredExpenses.length} />
    </div>
  );
}
