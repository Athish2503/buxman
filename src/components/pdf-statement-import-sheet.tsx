import { useMemo, useRef, useState } from 'react';
import {
  FileUp,
  Check,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Sparkles,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Expense } from '@/types/expense';
import {
  parseStatementPdfFile,
  ParsedStatementRow,
  PdfStatementParseResult,
} from '@/lib/pdf-statement-parser';
import { categoryService, iconMap } from '@/lib/category-service';
import { storageService } from '@/lib/storage';
import { settingsService } from '@/lib/settings';
import { formatCurrency, formatCompactCurrency, cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { triggerBuxMilestone } from '@/lib/bux-milestone';
import {
  FullScreenSheet,
  Sheet,
  Card,
  StatTile,
  ChipRow,
  Chip,
  SegmentedControl,
  FormField,
  MobileInput,
  EmptyState,
} from '@/components/ui/m';
import { BuxLoading } from '@/components/brand/BuxLoading';
import { Bux } from '@/components/brand/Bux';
import { merchantRulesService } from '@/lib/merchant-rules';
import { Switch } from '@/components/ui/switch';

interface PdfPickerPlugin {
  pickPdf(): Promise<{ name: string; base64: string }>;
}

const PdfPicker = registerPlugin<PdfPickerPlugin>('PdfPicker');

interface PdfStatementImportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingExpenses: Expense[];
  onImported?: (summary: { debitCount: number; creditCount: number }) => void;
}

type FilterMode = 'all' | 'debit' | 'credit' | 'duplicates';

export function PdfStatementImportSheet({
  open,
  onOpenChange,
  existingExpenses,
  onImported,
}: PdfStatementImportSheetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [fileName, setFileName] = useState<string>('');
  const [parseResult, setParseResult] = useState<PdfStatementParseResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedStatementRow[]>([]);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [editingRowId, setEditingRowId] = useState<string | null>(null);

  const currency = settingsService.get().currency || 'INR';
  const categories = useMemo(() => categoryService.getVisible(), []);

  const editingRow = useMemo(
    () => rows.find((r) => r.id === editingRowId) || null,
    [rows, editingRowId]
  );

  const resetState = () => {
    setIsParsing(false);
    setFileName('');
    setParseResult(null);
    setParseError(null);
    setRows([]);
    setFilter('all');
    setEditingRowId(null);
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetState();
    }
    onOpenChange(nextOpen);
  };

  const processPdfFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      toast.error('Please select a PDF transaction statement');
      return;
    }

    haptics.medium();
    setIsParsing(true);
    setFileName(file.name);
    setParseResult(null);
    setParseError(null);
    setRows([]);

    try {
      const result = await parseStatementPdfFile(file, existingExpenses);
      setParseResult(result);
      setRows(result.transactions);
      setIsParsing(false);

      if (result.transactions.length === 0) {
        haptics.warning();
        toast.info('No UPI transactions found in this PDF');
      } else {
        haptics.success();
      }
    } catch (err) {
      console.error('[PdfImport] Failed to parse PDF:', err);
      const msg = err instanceof Error ? err.message : String(err);
      const isPassword = /password|encrypt/i.test(msg);
      setParseError(
        isPassword
          ? 'This PDF is password-protected. Export or print an unlocked copy without a password, then try again.'
          : 'Could not read transactions from this PDF. Make sure it is an unencrypted PhonePe, GPay, or Paytm UPI statement.'
      );
      setIsParsing(false);
      haptics.error();
      toast.error(isPassword ? 'PDF is password-protected' : 'Could not read PDF');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processPdfFile(file);
  };

  const openPdfPicker = async () => {
    haptics.selection();
    if (Capacitor.isNativePlatform()) {
      try {
        const picked = await PdfPicker.pickPdf();
        const binary = atob(picked.base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const file = new File([bytes], picked.name || 'statement.pdf', {
          type: 'application/pdf',
        });
        await processPdfFile(file);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!/cancel/i.test(msg)) {
          toast.error('Could not open PDF file from device');
        }
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const toggleRowSelected = (id: string) => {
    haptics.selection();
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  };

  const updateRow = (id: string, patch: Partial<ParsedStatementRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);
  const selectedDebits = useMemo(
    () => selectedRows.filter((r) => r.type === 'debit'),
    [selectedRows]
  );
  const selectedCredits = useMemo(
    () => selectedRows.filter((r) => r.type === 'credit'),
    [selectedRows]
  );
  const duplicateCount = useMemo(
    () => rows.filter((r) => r.isDuplicate).length,
    [rows]
  );

  const debitTotal = useMemo(
    () => selectedDebits.reduce((s, r) => s + r.amount, 0),
    [selectedDebits]
  );
  const creditTotal = useMemo(
    () => selectedCredits.reduce((s, r) => s + r.amount, 0),
    [selectedCredits]
  );

  const filteredRows = useMemo(() => {
    switch (filter) {
      case 'debit':
        return rows.filter((r) => r.type === 'debit');
      case 'credit':
        return rows.filter((r) => r.type === 'credit');
      case 'duplicates':
        return rows.filter((r) => r.isDuplicate);
      default:
        return rows;
    }
  }, [rows, filter]);

  const allFilteredSelected =
    filteredRows.length > 0 && filteredRows.every((r) => r.selected);

  const handleToggleAllFiltered = () => {
    haptics.selection();
    const filteredIds = new Set(filteredRows.map((r) => r.id));
    const targetVal = !allFilteredSelected;
    setRows((prev) =>
      prev.map((r) => (filteredIds.has(r.id) ? { ...r, selected: targetVal } : r))
    );
  };

  const handleImport = () => {
    if (selectedRows.length === 0) return;
    haptics.success();

    const hadNoExpensesBefore = existingExpenses.length === 0;
    const nowIso = new Date().toISOString();

    const toInsert: Expense[] = selectedRows.map((row, idx) => ({
      id: `PDF_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      vendor: row.vendor,
      amount: row.amount,
      date: row.date,
      category: row.type === 'credit' ? row.category || 'other' : row.category,
      description: `Imported from ${parseResult?.sourceApp || 'UPI'} PDF · ${row.bankLabel}`,
      status: row.isReimbursement ? 'pending' : 'approved',
      isReimbursement: row.type === 'debit' && row.isReimbursement,
      type: row.type,
      currency,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    storageService.batchAddExpenses(toInsert);

    if (hadNoExpensesBefore && toInsert.length > 0) {
      triggerBuxMilestone({
        type: 'first-expense',
        title: 'Statement imported!',
        subtitle: 'Bux is officially keeping count.',
      });
    }

    const debitCount = selectedDebits.length;
    const creditCount = selectedCredits.length;

    const parts: string[] = [];
    if (debitCount > 0) {
      parts.push(`${debitCount} expense${debitCount === 1 ? '' : 's'}`);
    }
    if (creditCount > 0) {
      parts.push(`${creditCount} income`);
    }
    toast.success(`Imported ${parts.join(' & ')}`);

    onImported?.({ debitCount, creditCount });
    handleClose(false);
  };

  return (
    <>
      <input
        id="pdf-statement-file-input"
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        onChange={handleFileChange}
        className="sr-only"
      />

      <FullScreenSheet
        open={open}
        onOpenChange={handleClose}
        navigationStyle="close"
        title="Import Statement PDF"
        subtitle={parseResult ? `${parseResult.sourceApp} Transaction Statement` : 'UPI Transaction History (super.money, Google Pay, POP UPI)'}
        headerRight={
          rows.length > 0 ? (
            <button
              type="button"
              onClick={openPdfPicker}
              className="h-9 px-3 rounded-full bg-surface-2 text-foreground type-micro font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>Change</span>
            </button>
          ) : undefined
        }
        footer={
          rows.length > 0 ? (
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={handleImport}
              className={cn(
                'w-full min-h-[52px] rounded-tile type-body font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99]',
                selectedRows.length > 0
                  ? 'bg-primary text-primary-foreground shadow-glow'
                  : 'bg-surface-3 text-muted-foreground opacity-60'
              )}
            >
              <Check className="h-5 w-5" strokeWidth={2.2} />
              <span>
                {selectedRows.length === 0
                  ? 'Select transactions to import'
                  : `Import ${selectedRows.length} transaction${selectedRows.length === 1 ? '' : 's'}`}
              </span>
            </button>
          ) : undefined
        }
      >
        {/* Initial Picker State */}
        {!isParsing && !parseResult && !parseError && (
          <div className="space-y-4 pt-2">
            <Card
              interactive
              onClick={openPdfPicker}
              className="border border-dashed border-primary/40 bg-primary-container/25 py-10 px-6 flex flex-col items-center text-center gap-3"
            >
              <div className="h-14 w-14 rounded-2xl bg-primary-container text-primary-on-container flex items-center justify-center">
                <FileUp className="h-7 w-7" strokeWidth={1.75} />
              </div>
              <div className="space-y-1">
                <p className="type-title-s text-foreground">
                  Choose Statement PDF
                </p>
                <p className="type-label text-muted-foreground max-w-[280px]">
                  Reads transaction history 100% offline on your device. Negative amounts log as expenses; credits log as income.
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void openPdfPicker();
                }}
                className="mt-2 h-10 px-5 rounded-full bg-primary text-primary-foreground type-label font-semibold inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <FileText className="h-4 w-4" />
                Select PDF file
              </button>
            </Card>

            <Card padding="sm" className="space-y-2 bg-surface-2/60">
              <p className="type-label font-semibold text-foreground flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-primary" />
                What gets detected automatically
              </p>
              <ul className="space-y-1.5 type-micro text-muted-foreground">
                <li>• <strong className="text-foreground">Debits (–)</strong> route to Expenses with smart category prediction</li>
                <li>• <strong className="text-foreground">Credits (+)</strong> route to the Income tab</li>
                <li>• <strong className="text-foreground">Failed / Pending</strong> rows are skipped automatically</li>
                <li>• <strong className="text-foreground">Duplicates</strong> already in your ledger are flagged &amp; unchecked</li>
              </ul>
            </Card>
          </div>
        )}

        {/* Loading State */}
        {isParsing && (
          <div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
            <BuxLoading />
            <div className="space-y-1">
              <p className="type-title-s text-foreground">Reading statement…</p>
              <p className="type-micro text-muted-foreground truncate max-w-[260px]">
                {fileName}
              </p>
            </div>
          </div>
        )}

        {/* Parse Error / Zero-Transactions Recovery State */}
        {!isParsing && (parseError || (parseResult && rows.length === 0)) && (
          <div className="pt-6 flex flex-col items-center text-center px-4">
            <Bux pose="error" size={132} surface="surface" decorative className="mb-3" />
            <p className="type-title-s text-foreground">
              {parseError ? 'Could not read statement' : 'No transactions found'}
            </p>
            <p className="type-body text-muted-foreground mt-1.5 max-w-[300px]">
              {parseError ||
                'No completed UPI transactions matched in this PDF. Try exporting a fresh unencrypted statement from PhonePe, GPay, or Paytm.'}
            </p>
            <button
              type="button"
              onClick={() => void openPdfPicker()}
              className="mt-5 min-h-[48px] px-6 rounded-full bg-primary-container text-primary-on-container type-label font-semibold active:scale-[0.97] transition-transform"
            >
              Try another PDF
            </button>
          </div>
        )}

        {/* Parsed Review State */}
        {!isParsing && parseResult && rows.length > 0 && (
          <div className="space-y-4 pb-4">
            {/* Statement Header Info */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="type-label font-semibold text-foreground truncate">
                  {parseResult.dateRangeLabel || fileName}
                </p>
                <p className="type-micro text-muted-foreground">
                  {rows.length} completed · {parseResult.pageCount} page
                  {parseResult.pageCount === 1 ? '' : 's'}
                  {parseResult.skippedFailedCount > 0 &&
                    ` · ${parseResult.skippedFailedCount} failed skipped`}
                </p>
              </div>
            </div>

            {/* Summary Stat Tiles */}
            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label={`Expenses (${selectedDebits.length})`}
                value={formatCompactCurrency(debitTotal, currency)}
                icon={ArrowUpRight}
                tintColor="#5659E8"
              />
              <StatTile
                label={`Income (${selectedCredits.length})`}
                value={formatCompactCurrency(creditTotal, currency)}
                icon={ArrowDownLeft}
                tintColor="#36A66B"
              />
            </div>

            {/* Filter Chips + Select All */}
            <div className="flex items-center justify-between gap-2">
              <ChipRow
                value={filter}
                onChange={(v) => setFilter(v as FilterMode)}
                options={[
                  { value: 'all', label: `All (${rows.length})` },
                  {
                    value: 'debit',
                    label: `Debits (${rows.filter((r) => r.type === 'debit').length})`,
                  },
                  {
                    value: 'credit',
                    label: `Credits (${rows.filter((r) => r.type === 'credit').length})`,
                  },
                  ...(duplicateCount > 0
                    ? [{ value: 'duplicates', label: `Duplicates (${duplicateCount})` }]
                    : []),
                ]}
              />
              <button
                type="button"
                onClick={handleToggleAllFiltered}
                className="shrink-0 h-9 px-3 rounded-full bg-surface-2 type-micro font-semibold text-primary active:scale-95 transition-transform"
              >
                {allFilteredSelected ? 'None' : 'All'}
              </button>
            </div>

            {/* Transaction Rows */}
            <div className="space-y-2">
              {filteredRows.map((row) => {
                const isCredit = row.type === 'credit';
                const catCfg = categoryService.getById(row.category);
                const CatIcon = isCredit
                  ? ArrowDownLeft
                  : iconMap[catCfg.iconName] || Receipt;
                const iconColor = isCredit ? '#36A66B' : catCfg.gradientFrom;

                return (
                  <Card
                    key={row.id}
                    padding="sm"
                    className={cn(
                      'flex items-center gap-3 transition-opacity',
                      !row.selected && 'opacity-55'
                    )}
                  >
                    {/* Selection Checkbox */}
                    <button
                      type="button"
                      aria-label={row.selected ? `Deselect ${row.vendor}` : `Select ${row.vendor}`}
                      onClick={() => toggleRowSelected(row.id)}
                      className={cn(
                        'h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
                        row.selected
                          ? 'bg-primary border-primary text-primary-foreground'
                          : 'border-border-strong bg-transparent'
                      )}
                    >
                      {row.selected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </button>

                    {/* Category / Type Icon */}
                    <div
                      className="h-10 w-10 rounded-tile flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${iconColor}1F`,
                        color: iconColor,
                      }}
                    >
                      <CatIcon className="h-[18px] w-[18px]" strokeWidth={2} />
                    </div>

                    {/* Details (tap to edit row) */}
                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setEditingRowId(row.id);
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="type-label font-medium text-foreground truncate">
                          {row.vendor}
                        </p>
                        {row.isDuplicate && (
                          <span className="px-1.5 py-0.5 rounded-full bg-warning/15 text-warning type-micro font-semibold shrink-0">
                            Duplicate
                          </span>
                        )}
                        {row.isReimbursement && row.type === 'debit' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold shrink-0">
                            Claim
                          </span>
                        )}
                      </div>
                      <p className="type-micro text-muted-foreground truncate mt-0.5">
                        {isCredit ? 'Income / Credit' : catCfg.label} · {row.displayDate} ·{' '}
                        {row.bankLabel}
                      </p>
                    </button>

                    {/* Amount + Edit hint */}
                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setEditingRowId(row.id);
                      }}
                      className="text-right shrink-0 flex items-center gap-1.5"
                    >
                      <span
                        className={cn(
                          'type-label font-mono tabular-nums font-semibold',
                          isCredit ? 'text-success' : 'text-foreground'
                        )}
                      >
                        {isCredit ? '+' : '-'}
                        {formatCurrency(row.amount, currency)}
                      </span>
                      <SlidersHorizontal className="h-3.5 w-3.5 text-subtle-foreground" />
                    </button>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </FullScreenSheet>

      {/* Row Edit Sheet */}
      <Sheet
        open={!!editingRow}
        onOpenChange={(isOpen) => !isOpen && setEditingRowId(null)}
        title={editingRow?.vendor || 'Edit Transaction'}
        subtitle={editingRow ? `${editingRow.displayDate} · ${editingRow.bankLabel}` : undefined}
        footer={
          <button
            type="button"
            onClick={() => setEditingRowId(null)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Done
          </button>
        }
      >
        {editingRow && (
          <div className="space-y-4 py-1">
            <SegmentedControl
              size="sm"
              value={editingRow.type}
              onChange={(val) =>
                updateRow(editingRow.id, {
                  type: val as 'debit' | 'credit',
                  isReimbursement: val === 'credit' ? false : editingRow.isReimbursement,
                })
              }
              options={[
                { value: 'debit', label: 'Expense (Debit)' },
                { value: 'credit', label: 'Income (Credit)' },
              ]}
            />

            <FormField label="Merchant / Name">
              <MobileInput
                value={editingRow.vendor}
                onChange={(e) => updateRow(editingRow.id, { vendor: e.target.value })}
              />
            </FormField>

            {editingRow.type === 'debit' && (
              <>
                <div className="space-y-1.5">
                  <span className="type-label text-muted-foreground px-1">Category</span>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <Chip
                        key={cat.id}
                        label={cat.label.split(' ')[0]}
                        selected={editingRow.category === cat.id}
                        onClick={() => {
                          haptics.selection();
                          updateRow(editingRow.id, { category: cat.id });
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-tile bg-surface-2 px-4 py-3">
                  <div>
                    <p className="type-label font-medium text-foreground">
                      Mark as Reimbursable Claim
                    </p>
                    <p className="type-micro text-muted-foreground">
                      Moves this item to the Claims tab
                    </p>
                  </div>
                  <Switch
                    checked={editingRow.isReimbursement}
                    onCheckedChange={(checked) =>
                      updateRow(editingRow.id, { isReimbursement: checked })
                    }
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const pattern = editingRow.vendor.trim();
                    if (!pattern) return;
                    merchantRulesService.saveRule({
                      pattern,
                      category: editingRow.category,
                      isReimbursement: editingRow.isReimbursement,
                    });
                    const lower = pattern.toLowerCase();
                    setRows((prev) =>
                      prev.map((r) =>
                        r.type === 'debit' && r.vendor.toLowerCase().includes(lower)
                          ? {
                              ...r,
                              category: editingRow.category,
                              isReimbursement: editingRow.isReimbursement,
                            }
                          : r
                      )
                    );
                    haptics.success();
                    toast.success(`Saved auto-tag rule for "${pattern}"`);
                  }}
                  className="w-full min-h-[44px] rounded-tile bg-primary-container text-primary-on-container type-label font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <span>Remember rule for &ldquo;{editingRow.vendor}&rdquo;</span>
                </button>
              </>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
