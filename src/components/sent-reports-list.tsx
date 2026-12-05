import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { FileText, CheckCircle2, Share2, Trash2, ChevronDown, ChevronUp, Clock, Calendar, Check } from 'lucide-react';
import { toast } from '@/lib/toast';

import { ReimbursementReport, Expense } from '@/types/expense';
import { reimbursementService } from '@/lib/reimbursement-service';
import { generateExpensesPDF } from '@/lib/pdf-generator';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, cn, rewardBurst } from '@/lib/utils';
import { triggerBuxMilestone } from '@/lib/bux-milestone';
import { haptics } from '@/lib/haptics';
import { settingsService } from '@/lib/settings';
import { getCategoryConfig } from '@/lib/categories';
import { Sheet } from '@/components/ui/m';

interface SentReportsListProps {
  expenses: Expense[];
}

export function SentReportsList({ expenses }: SentReportsListProps) {
  const [reports, setReports] = useState<ReimbursementReport[]>(() => reimbursementService.getReports());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reportToDelete, setReportToDelete] = useState<string | null>(null);

  useEffect(() => {
    const handleUpdate = () => {
      setReports(reimbursementService.getReports());
    };
    window.addEventListener('reimburse-reports-updated', handleUpdate);
    return () => {
      window.removeEventListener('reimburse-reports-updated', handleUpdate);
    };
  }, []);

  const toggleExpand = (id: string) => {
    haptics.light();
    setExpandedId(prev => (prev === id ? null : id));
  };

  const handleMarkReimbursed = (report: ReimbursementReport) => {
    haptics.success();
    rewardBurst();
    reimbursementService.markAsReimbursed(report.id);
    toast.success(`Report ${report.invoiceNo} marked as reimbursed!`);
    triggerBuxMilestone({
      type: 'claim-reimbursed',
      title: 'Claim reimbursed',
      subtitle: `Report ${report.invoiceNo} settled.`,
    });
  };

  const handleResharePDF = async (report: ReimbursementReport, e: React.MouseEvent) => {
    e.stopPropagation();
    haptics.light();
    
    // Find expenses that were part of this report and still exist
    const reportExpenses = expenses.filter(exp => report.expenseIds.includes(exp.id));
    
    if (reportExpenses.length === 0) {
      toast.error('The expenses belonging to this report have been deleted.');
      return;
    }

    const toastId = toast.loading('Regenerating PDF report...');
    try {
      const settings = settingsService.get();
      const exportSummary = {
        total: reportExpenses.reduce((s, exp) => s + exp.amount, 0),
        pending: reportExpenses.filter(exp => exp.status === 'pending').reduce((s, exp) => s + exp.amount, 0),
        approved: reportExpenses.filter(exp => exp.status === 'approved').reduce((s, exp) => s + exp.amount, 0),
        reimbursed: reportExpenses.filter(exp => exp.status === 'reimbursed').reduce((s, exp) => s + exp.amount, 0),
        rejected: reportExpenses.filter(exp => exp.status === 'rejected').reduce((s, exp) => s + exp.amount, 0),
        count: reportExpenses.length,
      };

      await generateExpensesPDF(reportExpenses, exportSummary, {
        title: 'Reimbursement Claim Statement',
        billedTo: settings.billedTo,
        billedFrom: settings.billedFrom,
        invoiceNo: report.invoiceNo, // Re-use the exact same claim number
      });
      toast.success('Report regenerated successfully', { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Failed to regenerate PDF', { id: toastId });
    }
  };

  const confirmDelete = () => {
    if (reportToDelete) {
      reimbursementService.deleteReport(reportToDelete);
      setReportToDelete(null);
      toast.success('Report history removed');
      haptics.medium();
    }
  };

  if (reports.length === 0) {
    return (
      <div className="py-20 text-center">
        <div className="h-16 w-16 rounded-full bg-muted/20 flex items-center justify-center mx-auto mb-4 border border-dashed border-border">
          <FileText className="h-8 w-8 text-muted-foreground/30" />
        </div>
        <p className="font-bold text-muted-foreground">No reports shared yet</p>
        <p className="text-xs text-muted-foreground/60 mt-1">
          Select claims in the "Log" and share as PDF to create reports
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {reports.map(report => {
        const isExpanded = expandedId === report.id;
        const isReimbursed = report.status === 'reimbursed';
        const reportExpenses = expenses.filter(exp => report.expenseIds.includes(exp.id));

        return (
          <div
            key={report.id}
            onClick={() => toggleExpand(report.id)}
            className={cn(
              "bg-surface-1 border rounded-card p-4 transition-all duration-200 relative overflow-hidden cursor-pointer shadow-xs dark:shadow-none",
              isExpanded ? "border-primary/40" : "border-border"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="type-title-s text-foreground truncate">{report.title}</h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      "type-micro font-semibold py-0.5 px-2.5 rounded-full border-none shrink-0",
                      isReimbursed
                        ? "bg-primary-container text-primary-on-container"
                        : "bg-warning/15 text-warning"
                    )}
                  >
                    {isReimbursed ? 'Reimbursed' : 'Sent'}
                  </Badge>
                </div>
                <p className="type-micro text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3 shrink-0" />
                  <span>{format(new Date(report.date), 'do MMM yyyy, h:mm a')}</span>
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  className="h-11 w-11 rounded-full flex items-center justify-center text-muted-foreground active:bg-surface-2 transition-colors"
                  onClick={(e) => handleResharePDF(report, e)}
                  aria-label="Reshare PDF"
                >
                  <Share2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="h-11 w-11 rounded-full flex items-center justify-center text-muted-foreground active:bg-destructive/10 active:text-destructive transition-colors"
                  onClick={() => setReportToDelete(report.id)}
                  aria-label="Delete Report"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Metrics Row */}
            <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-b border-border py-3">
              <div className="space-y-0.5 min-w-0">
                <span className="type-micro text-muted-foreground">Amount</span>
                <p className="type-label font-mono tabular-nums font-semibold text-foreground truncate">{formatCurrency(report.totalAmount)}</p>
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="type-micro text-muted-foreground">Claims</span>
                <p className="type-label font-semibold text-foreground">{report.count} items</p>
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="type-micro text-muted-foreground">Invoice No</span>
                <p className="type-micro font-mono font-medium text-muted-foreground truncate">{report.invoiceNo}</p>
              </div>
            </div>

            {/* Quick Reimbursement Action Button */}
            <div className="mt-3.5 flex items-center justify-between gap-3" onClick={e => e.stopPropagation()}>
              <span className="type-label text-muted-foreground flex items-center gap-1">
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                {isExpanded ? 'Hide claims' : 'View claims'}
              </span>

              <button
                type="button"
                onClick={() => !isReimbursed && handleMarkReimbursed(report)}
                disabled={isReimbursed}
                className={cn(
                  "min-h-[44px] px-4 rounded-full type-label font-semibold flex items-center gap-1.5 transition-transform active:scale-95",
                  isReimbursed
                    ? "bg-primary-container text-primary-on-container cursor-default active:scale-100"
                    : "bg-success text-success-foreground shadow-xs"
                )}
              >
                {isReimbursed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Reimbursed</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Mark Reimbursed</span>
                  </>
                )}
              </button>
            </div>

            {/* Expandable Expense Details list */}
            {isExpanded && (
              <div className="mt-4 pt-3 border-t border-border space-y-2">
                <div className="type-micro text-muted-foreground font-semibold px-0.5">
                  Included Expenses ({reportExpenses.length})
                </div>
                {reportExpenses.length === 0 ? (
                  <p className="type-label text-muted-foreground p-3 bg-surface-2 rounded-tile text-center">
                    All expenses from this report have been deleted.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {reportExpenses.map(exp => {
                      const catConfig = getCategoryConfig(exp.category);
                      const CatIcon = catConfig.icon;
                      return (
                        <div
                          key={exp.id}
                          className="flex items-center justify-between p-2.5 rounded-tile bg-surface-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border border-white/5"
                              style={{ backgroundColor: `${catConfig.color}15`, color: catConfig.color }}
                            >
                              <CatIcon className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold leading-tight">{exp.vendor}</p>
                              <p className="text-[9px] text-muted-foreground/60 mt-0.5">
                                {format(new Date(exp.date), 'dd/MM/yyyy')} • {catConfig.label}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-right">
                            <div>
                              <p className="text-xs font-mono font-black">{formatCurrency(exp.amount)}</p>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[8px] font-black uppercase tracking-tighter py-0 px-1 border-none mt-0.5",
                                  exp.status === 'reimbursed' ? "bg-purple-500/10 text-purple-400" :
                                  exp.status === 'approved' ? "bg-emerald-500/10 text-emerald-400" :
                                  exp.status === 'pending' ? "bg-amber-500/10 text-amber-400" :
                                  "bg-rose-500/10 text-rose-400"
                                )}
                              >
                                {exp.status}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Delete Confirmation Sheet */}
      <Sheet
        open={!!reportToDelete}
        onOpenChange={(open) => !open && setReportToDelete(null)}
        title="Remove Report?"
        subtitle="The associated expenses will remain in your claims log."
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setReportToDelete(null)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground active:scale-[0.98] transition-transform"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="flex-1 min-h-[48px] rounded-tile bg-destructive text-destructive-foreground type-label font-semibold active:scale-[0.98] transition-transform"
            >
              Delete
            </button>
          </div>
        }
      >
        <div className="py-2 flex items-center gap-3 text-muted-foreground type-body">
          <Trash2 className="h-5 w-5 text-destructive shrink-0" />
          <span>This only removes the sent report entry from history.</span>
        </div>
      </Sheet>
    </div>
  );
}
