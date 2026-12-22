import { useState, useEffect, useMemo } from 'react';
import { format, isToday, isYesterday, isSameMonth } from 'date-fns';
import {
  Search,
  X,
  Trash2,
  Edit,
  Check,
  Download,
  Receipt,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { Expense, ExpenseStatus } from '@/types/expense';
import { categoryService, iconMap } from '@/lib/category-service';
import { tripService } from '@/lib/trip-service';
import { generateTransactionsPDF } from '@/lib/pdf-generator';
import { exportCSV } from '@/lib/csv-exporter';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { cn, calculateUserShare, formatCurrency, rewardBurst } from '@/lib/utils';
import { ExpenseForm } from './expense-form';
import { ExpenseDetailView } from './ExpenseDetailView';
import { ExportDialog } from './export-dialog';
import {
  ListRow,
  Chip,
  ChipRow,
  Sheet,
  EmptyState,
} from '@/components/ui/m';

interface ExpenseListProps {
  expenses: Expense[];
  initialFilterType?: 'all' | 'personal' | 'reimbursable';
  initialCategoryFilter?: string;
  flowFilter?: 'all' | 'debit' | 'credit';
  showTypeTabs?: boolean;
  title?: string;
  onUpdateExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete?: (ids: string[]) => void;
  onBatchStatus?: (ids: string[], status: ExpenseStatus) => void;
  /** Optional external search control */
  searchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

const STATUS_DOT: Record<ExpenseStatus, { color: string; label: string }> = {
  pending: { color: '#E3A440', label: 'Pending' },
  approved: { color: '#36A66B', label: 'Approved' },
  reimbursed: { color: '#5659E8', label: 'Reimbursed' },
  rejected: { color: '#DC6666', label: 'Rejected' },
};

export function ExpenseList({
  expenses,
  initialFilterType = 'all',
  initialCategoryFilter,
  flowFilter = 'all',
  onUpdateExpense,
  onDeleteExpense,
  onBatchDelete,
  onBatchStatus,
  searchOpen: externalSearchOpen,
  onSearchOpenChange,
  emptyActionLabel,
  onEmptyAction,
}: ExpenseListProps) {
  const [internalSearchOpen, setInternalSearchOpen] = useState(false);
  const searchOpen = externalSearchOpen !== undefined ? externalSearchOpen : internalSearchOpen;
  const setSearchOpen = (v: boolean) => {
    if (onSearchOpenChange) onSearchOpenChange(v);
    else setInternalSearchOpen(v);
  };

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>(initialCategoryFilter || 'all');

  useEffect(() => {
    if (initialCategoryFilter) {
      setFilterCategory(initialCategoryFilter);
    }
  }, [initialCategoryFilter]);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDateRange, setFilterDateRange] = useState<'all' | '7d' | '30d'>('all');
  const [filterTripId, setFilterTripId] = useState<string>('all');
  const [filterSheetMode, setFilterSheetMode] = useState<'category' | 'status' | 'date' | 'trip' | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportMode, setExportMode] = useState<'pdf' | 'csv'>('pdf');

  const categories = useMemo(() => categoryService.getAll(), []);
  const trips = useMemo(() => {
    try {
      return tripService.getTrips();
    } catch {
      return [];
    }
  }, []);

  const filtered = useMemo(() => {
    const now = Date.now();
    return expenses
      .filter((e) => {
        if (flowFilter === 'debit' && e.type === 'credit') return false;
        if (flowFilter === 'credit' && e.type !== 'credit') return false;
        if (initialFilterType === 'personal' && e.isReimbursement) return false;
        if (initialFilterType === 'reimbursable' && !e.isReimbursement) return false;
        if (filterCategory !== 'all' && e.category !== filterCategory) return false;
        if (filterStatus !== 'all' && e.status !== filterStatus) return false;
        if (filterTripId !== 'all' && e.tripId !== filterTripId) return false;
        if (filterDateRange === '7d' && now - new Date(e.date).getTime() > 7 * 86400000) return false;
        if (filterDateRange === '30d' && now - new Date(e.date).getTime() > 30 * 86400000) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const matchVendor = e.vendor.toLowerCase().includes(q);
          const matchDesc = (e.description || '').toLowerCase().includes(q);
          const matchCat = categoryService.getById(e.category).label.toLowerCase().includes(q);
          if (!matchVendor && !matchDesc && !matchCat) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [expenses, flowFilter, initialFilterType, filterCategory, filterStatus, filterTripId, filterDateRange, search]);

  const [visibleGroupCount, setVisibleGroupCount] = useState(12);

  // Group current month by day, and past months by month, with subtotals
  const dayGroups = useMemo(() => {
    const now = new Date();
    const map = new Map<string, { key: string; label: string; total: number; items: Expense[] }>();
    for (const exp of filtered) {
      const d = new Date(exp.date);
      let key: string;
      let label: string;
      if (isSameMonth(d, now)) {
        key = format(d, 'yyyy-MM-dd');
        if (isToday(d)) {
          label = 'Today';
        } else if (isYesterday(d)) {
          label = 'Yesterday';
        } else {
          label = format(d, 'EEE, MMM d');
        }
      } else {
        key = format(d, 'yyyy-MM');
        label = format(d, 'MMMM yyyy');
      }
      const share = calculateUserShare(exp);
      const signed =
        flowFilter === 'credit'
          ? share
          : exp.type === 'credit'
          ? -share
          : share;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(exp);
        existing.total += signed;
      } else {
        map.set(key, { key, label, total: signed, items: [exp] });
      }
    }
    return Array.from(map.values());
  }, [filtered, flowFilter]);

  const toggleSelect = (id: string) => {
    haptics.selection();
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedList = useMemo(
    () => filtered.filter((e) => selected.has(e.id)),
    [filtered, selected]
  );

  const handleExportPDF = async (shareMessage = '', overrideList?: Expense[]) => {
    const list = overrideList ?? (selected.size > 0 ? selectedList : filtered);
    await generateTransactionsPDF(list, {
      title: 'Buxman Transaction Statement',
      shareMessage,
    });
    rewardBurst();
    toast.success('Transaction PDF exported');
    setSelected(new Set());
  };

  const handleExportConfirm = async (message: string, range?: { fromDate: string; toDate: string }) => {
    let list = selected.size > 0 ? selectedList : filtered;
    if (range?.fromDate) {
      const fromTs = new Date(range.fromDate).setHours(0, 0, 0, 0);
      list = list.filter((e) => new Date(e.date).getTime() >= fromTs);
    }
    if (range?.toDate) {
      const toTs = new Date(range.toDate).setHours(23, 59, 59, 999);
      list = list.filter((e) => new Date(e.date).getTime() <= toTs);
    }
    if (exportMode === 'csv') {
      exportCSV(list);
      toast.success('CSV exported');
      setSelected(new Set());
      return;
    }
    await handleExportPDF(message, list);
  };

  const activeFilterCount =
    (filterCategory !== 'all' ? 1 : 0) +
    (filterStatus !== 'all' ? 1 : 0) +
    (filterDateRange !== 'all' ? 1 : 0) +
    (filterTripId !== 'all' ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Search Bar & Filter Chips */}
      <div className="space-y-2.5">
        {searchOpen ? (
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant, notes, category…"
                className="w-full min-h-[48px] pl-10 pr-12 rounded-input bg-surface-2 text-foreground text-[16px] leading-[22px] placeholder:text-subtle-foreground outline-none border border-primary/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full flex items-center justify-center text-muted-foreground active:bg-surface-3"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSearchOpen(false);
              }}
              className="min-h-[48px] px-3 type-label font-medium text-primary"
            >
              Done
            </button>
          </div>
        ) : null}

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
          {!searchOpen && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                setSearchOpen(true);
              }}
              aria-label="Search expenses"
              className="h-11 w-11 shrink-0 rounded-full bg-surface-2 flex items-center justify-center text-muted-foreground active:scale-95 transition-transform"
            >
              <Search className="h-4 w-4" />
            </button>
          )}

          <Chip
            label={
              filterCategory === 'all'
                ? 'Category'
                : categoryService.getById(filterCategory).label
            }
            selected={filterCategory !== 'all'}
            onClick={() => setFilterSheetMode('category')}
          />
          <Chip
            label={filterStatus === 'all' ? 'Status' : STATUS_DOT[filterStatus as ExpenseStatus]?.label || filterStatus}
            selected={filterStatus !== 'all'}
            onClick={() => setFilterSheetMode('status')}
          />
          <Chip
            label={
              filterDateRange === 'all'
                ? 'Date'
                : filterDateRange === '7d'
                ? 'Last 7d'
                : 'Last 30d'
            }
            selected={filterDateRange !== 'all'}
            onClick={() => setFilterSheetMode('date')}
          />
          {trips.length > 0 && (
            <Chip
              label={
                filterTripId === 'all'
                  ? 'Trip'
                  : trips.find((t) => t.id === filterTripId)?.name || 'Trip'
              }
              selected={filterTripId !== 'all'}
              onClick={() => setFilterSheetMode('trip')}
            />
          )}
          {activeFilterCount > 0 && (
            <Chip
              label="Clear"
              icon={X}
              onClick={() => {
                setFilterCategory('all');
                setFilterStatus('all');
                setFilterDateRange('all');
                setFilterTripId('all');
              }}
            />
          )}
        </div>
      </div>

      {/* Grouped Ledger */}
      {dayGroups.length === 0 ? (
        <EmptyState
          icon={Receipt}
          mascot={!search && activeFilterCount === 0}
          message={
            search || activeFilterCount > 0
              ? 'No transactions match your current filters.'
              : flowFilter === 'credit'
                ? 'No income or credits yet. Import a super.money PDF or log a credit.'
                : initialFilterType === 'reimbursable'
                  ? 'No claims yet. Mark an expense as reimbursable to track claims.'
                  : 'No expenses yet. Add your first expense and Bux will start keeping count.'
          }
          ctaLabel={
            search || activeFilterCount > 0
              ? 'Reset filters'
              : emptyActionLabel ||
                (flowFilter === 'credit'
                  ? 'Add income'
                  : initialFilterType === 'reimbursable'
                    ? 'Add claim'
                    : 'Add first expense')
          }
          onCta={() => {
            if (search || activeFilterCount > 0) {
              setSearch('');
              setFilterCategory('all');
              setFilterStatus('all');
              setFilterDateRange('all');
              setFilterTripId('all');
            } else if (onEmptyAction) {
              onEmptyAction();
            } else {
              window.dispatchEvent(
                new CustomEvent('app-deep-link', { detail: { url: 'add-expense' } })
              );
            }
          }}
        />
      ) : (
        <div className="space-y-5">
          {dayGroups.slice(0, visibleGroupCount).map((group) => (
            <section key={group.key} className="space-y-2">
              <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm py-2 px-1 flex items-center justify-between">
                <span className="type-label font-semibold text-muted-foreground">
                  {group.label}
                </span>
                <span
                  className={cn(
                    'type-label font-mono tabular-nums',
                    flowFilter === 'credit' ? 'text-success font-semibold' : 'text-foreground'
                  )}
                >
                  {flowFilter === 'credit' ? '+' : ''}
                  {formatCurrency(group.total)}
                </span>
              </div>

              <div className="space-y-2">
                {group.items.map((exp) => {
                  const cfg = categoryService.getById(exp.category);
                  const Icon = iconMap[cfg.iconName] || Receipt;
                  const share = calculateUserShare(exp);
                  const dot = exp.isReimbursement ? STATUS_DOT[exp.status] : undefined;
                  const isSel = selected.has(exp.id);

                  return (
                    <ListRow
                      key={exp.id}
                      icon={isSel ? Check : Icon}
                      iconColor={isSel ? '#5659E8' : cfg.gradientFrom}
                      title={exp.vendor}
                      subtitle={`${cfg.label} · ${format(new Date(exp.date), 'h:mm a')}`}
                      amount={`${exp.type === 'credit' ? '+' : ''}${formatCurrency(share, exp.currency)}`}
                      amountTone={exp.type === 'credit' ? 'positive' : 'default'}
                      statusDotColor={dot?.color}
                      statusLabel={dot?.label}
                      selected={isSel}
                      onClick={() => {
                        if (selected.size > 0) toggleSelect(exp.id);
                        else setSelectedExpense(exp);
                      }}
                      onLongPress={() => toggleSelect(exp.id)}
                      swipeLeft={{
                        label: 'Delete',
                        icon: Trash2,
                        onTrigger: () => onDeleteExpense(exp.id),
                      }}
                      swipeRight={{
                        label: 'Edit',
                        icon: Edit,
                        onTrigger: () => setEditingExpense(exp),
                      }}
                    />
                  );
                })}
              </div>
            </section>
          ))}
          {dayGroups.length > visibleGroupCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleGroupCount((c) => c + 12)}
                className="min-h-[44px] px-5 rounded-full border border-border bg-surface text-sm font-medium text-foreground hover:bg-muted/40 transition-colors"
              >
                Load more ({dayGroups.length - visibleGroupCount} more)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Multi-select Bottom Action Bar */}
      {selected.size > 0 && (
        <div
          className="fixed inset-x-4 z-50 flex justify-center"
          style={{ bottom: 'calc(max(14px, var(--safe-area-bottom, 0px) + 10px) + 74px)' }}
        >
          <div className="w-full max-w-[410px] rounded-dock bg-surface-1 shadow-xl border border-border p-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="min-h-[44px] px-3 rounded-full bg-surface-2 type-label font-semibold text-foreground"
            >
              {selected.size} selected · Clear
            </button>

            <div className="flex items-center gap-1.5">
              {onBatchStatus && (
                <button
                  type="button"
                  aria-label="Mark approved"
                  onClick={() => {
                    onBatchStatus(Array.from(selected), 'approved');
                    setSelected(new Set());
                  }}
                  className="h-11 w-11 rounded-full bg-success/15 text-success flex items-center justify-center"
                >
                  <CheckCircle2 className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Export selected"
                onClick={() => setExportDialogOpen(true)}
                className="h-11 w-11 rounded-full bg-primary-container text-primary-on-container flex items-center justify-center"
              >
                <Download className="h-5 w-5" />
              </button>
              {onBatchDelete && (
                <button
                  type="button"
                  aria-label="Delete selected"
                  onClick={() => {
                    onBatchDelete(Array.from(selected));
                    setSelected(new Set());
                  }}
                  className="h-11 w-11 rounded-full bg-destructive/15 text-destructive flex items-center justify-center"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filter Sheet */}
      <Sheet
        open={!!filterSheetMode}
        onOpenChange={(open) => !open && setFilterSheetMode(null)}
        title={
          filterSheetMode === 'category'
            ? 'Filter by category'
            : filterSheetMode === 'status'
            ? 'Filter by status'
            : filterSheetMode === 'trip'
            ? 'Filter by trip'
            : 'Filter by date'
        }
      >
        <div className="pb-2">
          {filterSheetMode === 'category' && (
            <div className="flex flex-wrap gap-2">
              <Chip
                label="All categories"
                selected={filterCategory === 'all'}
                onClick={() => {
                  setFilterCategory('all');
                  setFilterSheetMode(null);
                }}
              />
              {categories.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label}
                  icon={iconMap[c.iconName] || SlidersHorizontal}
                  tintColor={c.gradientFrom}
                  selected={filterCategory === c.id}
                  onClick={() => {
                    setFilterCategory(c.id);
                    setFilterSheetMode(null);
                  }}
                />
              ))}
            </div>
          )}

          {filterSheetMode === 'status' && (
            <ChipRow
              value={filterStatus}
              onChange={(val) => {
                setFilterStatus(val);
                setFilterSheetMode(null);
              }}
              options={[
                { value: 'all', label: 'All' },
                { value: 'pending', label: 'Pending', tintColor: '#E3A440' },
                { value: 'approved', label: 'Approved', tintColor: '#36A66B' },
                { value: 'reimbursed', label: 'Reimbursed', tintColor: '#5659E8' },
                { value: 'rejected', label: 'Rejected', tintColor: '#DC6666' },
              ]}
            />
          )}

          {filterSheetMode === 'date' && (
            <ChipRow
              value={filterDateRange}
              onChange={(val) => {
                setFilterDateRange(val as 'all' | '7d' | '30d');
                setFilterSheetMode(null);
              }}
              options={[
                { value: 'all', label: 'All time' },
                { value: '7d', label: 'Last 7 days' },
                { value: '30d', label: 'Last 30 days' },
              ]}
            />
          )}

          {filterSheetMode === 'trip' && (
            <div className="flex flex-wrap gap-2">
              <Chip
                label="All trips"
                selected={filterTripId === 'all'}
                onClick={() => {
                  setFilterTripId('all');
                  setFilterSheetMode(null);
                }}
              />
              {trips.map((t) => (
                <Chip
                  key={t.id}
                  label={t.name}
                  selected={filterTripId === t.id}
                  onClick={() => {
                    setFilterTripId(t.id);
                    setFilterSheetMode(null);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </Sheet>

      {/* Detail & Edit */}
      <ExpenseDetailView
        expense={selectedExpense}
        onClose={() => setSelectedExpense(null)}
        onEdit={(exp) => {
          setEditingExpense(exp);
          setSelectedExpense(null);
        }}
        onDelete={(id) => {
          setSelectedExpense(null);
          onDeleteExpense(id);
        }}
        onUpdateExpense={(updated) => {
          onUpdateExpense(updated);
          if (selectedExpense?.id === updated.id) setSelectedExpense(updated);
        }}
      />

      {editingExpense && (
        <ExpenseForm
          open={!!editingExpense}
          onOpenChange={(open) => !open && setEditingExpense(null)}
          onSubmit={(exp) => {
            onUpdateExpense(exp);
            setEditingExpense(null);
          }}
          initialData={editingExpense}
          isEdit
          trigger={null}
        />
      )}

      <ExportDialog
        isOpen={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        onConfirm={handleExportConfirm}
        title={exportMode === 'csv' ? 'Export CSV' : 'Export Expenses'}
        count={selected.size > 0 ? selected.size : filtered.length}
      />

      {/* Quick CSV/PDF buttons when not in multi-select */}
      {filtered.length > 0 && selected.size === 0 && (
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              setExportMode('csv');
              setExportDialogOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-full bg-surface-2 type-label font-semibold text-muted-foreground flex items-center gap-1.5 active:scale-95 transition-transform"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setExportMode('pdf');
              setExportDialogOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-full bg-primary-container text-primary-on-container type-label font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
          >
            <FileText className="h-4 w-4" />
            <span>PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
