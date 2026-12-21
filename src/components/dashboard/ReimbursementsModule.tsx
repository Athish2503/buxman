import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { FileText, Check, ArrowRight, ArrowLeft, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { triggerBuxMilestone } from '@/lib/bux-milestone';
import { Expense } from '@/types/expense';
import { ExpenseList } from '@/components/expense-list';
import { SentReportsList } from '@/components/sent-reports-list';
import { settingsService } from '@/lib/settings';
import { generateExpensesPDF } from '@/lib/pdf-generator';
import { reimbursementService } from '@/lib/reimbursement-service';
import { localIntelligence } from '@/lib/intelligence';
import { cleanAndNormalizeVendor } from '@/lib/vendor-utils';
import { formatCurrency, cn, rewardBurst } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import {
  Card,
  SegmentedControl,
  Sheet,
  ListRow,
  FormField,
  MobileInput,
} from '@/components/ui/m';
import { BuxLoading } from '@/components/brand/BuxLoading';

interface ReimbursementsModuleProps {
  expenses: Expense[];
  onAddExpense: (e: Expense) => void;
  onUpdateExpense: (e: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onDeleteAll: () => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchStatus: (ids: string[], status: any) => void;
}

export function ReimbursementsModule({
  expenses,
  onUpdateExpense,
  onDeleteExpense,
  onDeleteAll,
  onBatchDelete,
  onBatchStatus,
}: ReimbursementsModuleProps) {
  const [subTab, setSubTab] = useState<'claims' | 'sent'>('claims');
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [reportStep, setReportStep] = useState<1 | 2>(1);

  const claims = useMemo(
    () => expenses.filter((e) => e.isReimbursement),
    [expenses]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    claims.filter((c) => c.status === 'pending' || c.status === 'approved').map((c) => c.id)
  );
  const [reportTitle, setReportTitle] = useState(
    () => `Claim Report — ${format(new Date(), 'MMM yyyy')}`
  );
  const [shareMessage, setShareMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const { pending, approved, reimbursed, total } = useMemo(() => {
    let p = 0;
    let a = 0;
    let r = 0;
    for (const c of claims) {
      if (c.status === 'pending') p += c.amount;
      else if (c.status === 'approved') a += c.amount;
      else if (c.status === 'reimbursed') r += c.amount;
    }
    return { pending: p, approved: a, reimbursed: r, total: p + a + r };
  }, [claims]);

  const pPct = total > 0 ? (pending / total) * 100 : 0;
  const aPct = total > 0 ? (approved / total) * 100 : 0;
  const rPct = total > 0 ? (reimbursed / total) * 100 : 0;

  const openReportWizard = () => {
    haptics.selection();
    const eligible = claims
      .filter((c) => c.status === 'pending' || c.status === 'approved')
      .map((c) => c.id);
    setSelectedIds(eligible.length > 0 ? eligible : claims.map((c) => c.id));
    setReportStep(1);
    setReportSheetOpen(true);
  };

  const toggleClaimSelection = (id: string) => {
    haptics.selection();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedClaims = useMemo(
    () => claims.filter((c) => selectedIds.includes(c.id)),
    [claims, selectedIds]
  );

  const selectedTotal = useMemo(
    () => selectedClaims.reduce((s, c) => s + c.amount, 0),
    [selectedClaims]
  );

  const selectedDueNow = useMemo(
    () => selectedClaims.filter((c) => c.status === 'approved').reduce((s, c) => s + c.amount, 0),
    [selectedClaims]
  );

  const qualityWarnings = useMemo(
    () => localIntelligence.assessExportQuality(selectedClaims),
    [selectedClaims]
  );

  const settings = settingsService.get();

  const handleGenerateReport = async () => {
    if (selectedClaims.length === 0 || isGenerating) return;
    setIsGenerating(true);
    haptics.medium();
    try {
      const invoiceNo = `CLM-${Date.now().toString().slice(-6)}`;
      const summary = {
        total: selectedTotal,
        pending: selectedClaims.filter((c) => c.status === 'pending').reduce((s, c) => s + c.amount, 0),
        approved: selectedClaims.filter((c) => c.status === 'approved').reduce((s, c) => s + c.amount, 0),
        reimbursed: selectedClaims.filter((c) => c.status === 'reimbursed').reduce((s, c) => s + c.amount, 0),
        rejected: selectedClaims.filter((c) => c.status === 'rejected').reduce((s, c) => s + c.amount, 0),
        count: selectedClaims.length,
      };
      await generateExpensesPDF(selectedClaims, summary, {
        invoiceNo,
        title: reportTitle,
        billedTo: settings.billedTo,
        billedFrom: settings.billedFrom,
        shareMessage: shareMessage || `Reimbursement report: ${reportTitle}`,
      });
      reimbursementService.addReport({
        invoiceNo,
        title: reportTitle,
        expenseIds: selectedClaims.map((c) => c.id),
        totalAmount: selectedTotal,
        count: selectedClaims.length,
      });
      rewardBurst();
      haptics.success();
      toast.success('Claim report generated');
      setReportSheetOpen(false);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs: Claims | Sent reports */}
      <SegmentedControl<'claims' | 'sent'>
        size="md"
        value={subTab}
        onChange={setSubTab}
        options={[
          { value: 'claims', label: 'Claims', badge: claims.length },
          { value: 'sent', label: 'Sent reports' },
        ]}
      />

      {subTab === 'claims' && (
        <>
          {/* Summary Hero Card */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="type-label text-muted-foreground">Total claims</p>
                <p className="type-title-l font-mono tabular-nums text-foreground mt-0.5 truncate">
                  {formatCurrency(total, settings.currency)}
                </p>
              </div>
              {claims.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {pending + approved > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const eligible = claims
                          .filter((c) => c.status === 'pending' || c.status === 'approved')
                          .map((c) => c.id);
                        if (eligible.length === 0) return;
                        haptics.success();
                        onBatchStatus(eligible, 'reimbursed');
                        toast.success(`Marked ${eligible.length} ${eligible.length === 1 ? 'claim' : 'claims'} reimbursed`);
                        triggerBuxMilestone({
                          type: 'claim-reimbursed',
                          title: 'Claims reimbursed!',
                          subtitle: `${eligible.length} ${eligible.length === 1 ? 'claim' : 'claims'} marked reimbursed.`,
                          confetti: true,
                          repeat: true,
                        });
                      }}
                      className="min-h-[44px] px-3.5 rounded-full bg-surface-2 text-foreground type-label font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <CheckCircle2 className="h-4 w-4 text-success" />
                      <span>Mark all reimbursed</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openReportWizard}
                    className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground type-label font-semibold flex items-center gap-1.5 shadow-glow active:scale-95 transition-transform"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Generate report</span>
                  </button>
                </div>
              )}
            </div>

            {/* Segmented Bar */}
            <div className="h-2.5 w-full rounded-full bg-surface-2 overflow-hidden flex gap-0.5">
              {pPct > 0 && (
                <div style={{ width: `${pPct}%` }} className="h-full bg-warning" />
              )}
              {aPct > 0 && (
                <div style={{ width: `${aPct}%` }} className="h-full bg-success" />
              )}
              {rPct > 0 && (
                <div style={{ width: `${rPct}%` }} className="h-full bg-primary" />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="min-w-0">
                <p className="type-micro text-muted-foreground flex items-center gap-1 truncate">
                  <span className="h-2 w-2 rounded-full bg-warning shrink-0" /> Pending
                </p>
                <p className="type-label font-mono tabular-nums font-semibold text-foreground mt-0.5 truncate">
                  {formatCurrency(pending, settings.currency)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="type-micro text-muted-foreground flex items-center gap-1 truncate">
                  <span className="h-2 w-2 rounded-full bg-success shrink-0" /> Approved
                </p>
                <p className="type-label font-mono tabular-nums font-semibold text-foreground mt-0.5 truncate">
                  {formatCurrency(approved, settings.currency)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="type-micro text-muted-foreground flex items-center gap-1 truncate">
                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" /> Reimbursed
                </p>
                <p className="type-label font-mono tabular-nums font-semibold text-foreground mt-0.5 truncate">
                  {formatCurrency(reimbursed, settings.currency)}
                </p>
              </div>
            </div>

            {(pending > 0 || approved > 0) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                {pending > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const pendingIds = claims.filter((c) => c.status === 'pending').map((c) => c.id);
                        if (pendingIds.length === 0) return;
                        haptics.success();
                        onBatchStatus(pendingIds, 'approved');
                        toast.success(`Approved ${pendingIds.length} pending claim${pendingIds.length > 1 ? 's' : ''}`);
                      }}
                      className="min-h-[36px] px-3 rounded-full bg-success/15 text-success type-caption font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve all pending</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const pendingIds = claims.filter((c) => c.status === 'pending').map((c) => c.id);
                        haptics.selection();
                        setSelectedIds(pendingIds);
                        setReportStep(1);
                        setReportSheetOpen(true);
                      }}
                      className="min-h-[36px] px-3 rounded-full bg-surface-2 text-foreground type-caption font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Export pending</span>
                    </button>
                  </>
                )}
                {approved > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const approvedIds = claims.filter((c) => c.status === 'approved').map((c) => c.id);
                      if (approvedIds.length === 0) return;
                      haptics.success();
                      onBatchStatus(approvedIds, 'reimbursed');
                      toast.success(`Marked ${approvedIds.length} claim${approvedIds.length > 1 ? 's' : ''} as reimbursed`);
                    }}
                    className="min-h-[36px] px-3 rounded-full bg-primary/15 text-primary type-caption font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Settle approved</span>
                  </button>
                )}
              </div>
            )}
          </Card>

          <ExpenseList
            expenses={expenses}
            initialFilterType="reimbursable"
            showTypeTabs={false}
            onUpdateExpense={onUpdateExpense}
            onDeleteExpense={onDeleteExpense}
            onDeleteAll={onDeleteAll}
            onBatchDelete={onBatchDelete}
            onBatchStatus={onBatchStatus}
          />
        </>
      )}

      {subTab === 'sent' && <SentReportsList expenses={expenses} />}

      {/* 2-Step Generate Report Sheet */}
      <Sheet
        open={reportSheetOpen}
        onOpenChange={setReportSheetOpen}
        title={reportStep === 1 ? 'Select claims' : 'Report details'}
        subtitle={
          reportStep === 1
            ? `${selectedIds.length} selected · ${formatCurrency(selectedTotal, settings.currency)}`
            : 'Review claim parties & export PDF'
        }
        snap="75%"
        footer={
          reportStep === 1 ? (
            <button
              type="button"
              disabled={selectedClaims.length === 0}
              onClick={() => {
                haptics.selection();
                setReportStep(2);
              }}
              className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>Continue ({selectedClaims.length})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportStep(1)}
                className="h-12 w-12 shrink-0 rounded-tile bg-surface-2 flex items-center justify-center text-foreground"
                aria-label="Back to selection"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateReport}
                className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                <span>{isGenerating ? 'Generating…' : 'Export PDF Report'}</span>
              </button>
            </div>
          )
        }
      >
        {reportStep === 1 ? (
          <div className="space-y-2 pb-2">
            {claims.map((c) => {
              const isSel = selectedIds.includes(c.id);
              return (
                <ListRow
                  key={c.id}
                  icon={isSel ? Check : FileText}
                  iconColor={isSel ? '#5659E8' : '#777783'}
                  title={cleanAndNormalizeVendor(c.vendor)}
                  subtitle={`${format(new Date(c.date), 'MMM d')} · ${c.status}`}
                  amount={formatCurrency(c.amount, c.currency)}
                  selected={isSel}
                  onClick={() => toggleClaimSelection(c.id)}
                />
              );
            })}
          </div>
        ) : (
          <div className="space-y-4 pb-2">
            <FormField label="Report title" htmlFor="rep-title">
              <MobileInput
                id="rep-title"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
              />
            </FormField>

            <Card tonal="surface-2" className="space-y-2">
              <div className="flex justify-between gap-3 type-label">
                <span className="text-muted-foreground shrink-0">Submitted To</span>
                <span className="text-foreground font-medium truncate text-right">{settings.billedTo.name}</span>
              </div>
              <div className="flex justify-between gap-3 type-label">
                <span className="text-muted-foreground shrink-0">From</span>
                <span className="text-foreground font-medium truncate text-right">{settings.billedFrom.name}</span>
              </div>
              <div className="flex justify-between type-label pt-1 border-t border-border/50">
                <span className="text-muted-foreground">Claimed ({selectedClaims.length} items)</span>
                <span className="font-mono tabular-nums font-semibold text-foreground">
                  {formatCurrency(selectedTotal, settings.currency)}
                </span>
              </div>
              <div className="flex justify-between type-label">
                <span className="text-muted-foreground">Amount due now (Approved)</span>
                <span className="font-mono tabular-nums font-semibold text-primary">
                  {formatCurrency(selectedDueNow, settings.currency)}
                </span>
              </div>
            </Card>

            {/* Claim Readiness Checklist */}
            {(() => {
              const missingReceipts = selectedClaims.filter((c) => !c.receiptImage).length;
              const hasBilling =
                Boolean(settings.billedTo?.name?.trim()) &&
                Boolean(settings.billedFrom?.name?.trim());
              const checks = [
                {
                  ok: missingReceipts === 0,
                  label:
                    missingReceipts === 0
                      ? 'All selected claims have receipts'
                      : `${missingReceipts} ${missingReceipts === 1 ? 'claim' : 'claims'} missing receipt photo`,
                },
                {
                  ok: hasBilling,
                  label: hasBilling
                    ? 'Organization & billing details set'
                    : 'Set Submitted To / From names in Settings',
                },
                {
                  ok: qualityWarnings.length === 0,
                  label:
                    qualityWarnings.length === 0
                      ? 'All vendor & amount details look clean'
                      : `${qualityWarnings.length} ${qualityWarnings.length === 1 ? 'item needs' : 'items need'} review`,
                },
              ];
              return (
                <Card tonal="surface-2" className="space-y-2">
                  <p className="type-micro text-muted-foreground uppercase tracking-wider">
                    Readiness checklist
                  </p>
                  <div className="space-y-1.5">
                    {checks.map((chk) => (
                      <div key={chk.label} className="flex items-center gap-2 type-label">
                        {chk.ok ? (
                          <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
                        )}
                        <span className={chk.ok ? 'text-foreground' : 'text-warning'}>
                          {chk.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })()}

            {qualityWarnings.length > 0 && (
              <div className="rounded-tile border border-warning/40 bg-warning/10 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-warning type-label font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{qualityWarnings.length} {qualityWarnings.length === 1 ? 'item needs' : 'items need'} review</span>
                </div>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {qualityWarnings.slice(0, 3).map((w) => (
                    <li key={w.id} className="flex justify-between gap-2">
                      <span className="truncate text-foreground font-medium">{w.cleanedVendor}</span>
                      <span className="shrink-0">{w.issues[0]}</span>
                    </li>
                  ))}
                  {qualityWarnings.length > 3 && (
                    <li className="text-[11px] italic">+{qualityWarnings.length - 3} more</li>
                  )}
                </ul>
              </div>
            )}

            <FormField label="Share note (optional)" htmlFor="rep-note">
              <MobileInput
                id="rep-note"
                placeholder="e.g. Attached April travel claims"
                value={shareMessage}
                onChange={(e) => setShareMessage(e.target.value)}
              />
            </FormField>

            {isGenerating && (
              <BuxLoading
                variant="inline"
                messages={['Building claim PDF', 'Formatting receipts', 'Almost there']}
              />
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
