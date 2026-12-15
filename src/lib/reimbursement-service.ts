import { ReimbursementReport } from '@/types/expense';
import { storageEngine } from '@/lib/storage-engine';
import { storageService } from '@/lib/storage';

const REPORT_STORAGE_KEY = 'reimburse_reports_v1';

export const reimbursementService = {
  getReports(): ReimbursementReport[] {
    try {
      const stored = localStorage.getItem(REPORT_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  },

  saveReports(reports: ReimbursementReport[]): void {
    storageEngine.set(REPORT_STORAGE_KEY, JSON.stringify(reports));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('reimburse-reports-updated'));
    }
  },

  addReport(report: Omit<ReimbursementReport, 'id' | 'status' | 'date'>): ReimbursementReport {
    const reports = this.getReports();
    const now = new Date().toISOString();
    const newReport: ReimbursementReport = {
      ...report,
      id: crypto.randomUUID(),
      date: now,
      submittedAt: now,
      status: 'pending',
    };
    reports.unshift(newReport);
    this.saveReports(reports);
    return newReport;
  },

  markAsApproved(reportId: string): void {
    const reports = this.getReports();
    const index = reports.findIndex(r => r.id === reportId);
    if (index !== -1 && reports[index].status === 'pending') {
      reports[index].status = 'approved';
      reports[index].approvedAt = new Date().toISOString();
      storageService.batchUpdateStatus(reports[index].expenseIds, 'approved');
      this.saveReports(reports);
    }
  },

  markAsReimbursed(reportId: string): void {
    const reports = this.getReports();
    const index = reports.findIndex(r => r.id === reportId);
    if (index !== -1 && reports[index].status !== 'reimbursed') {
      const now = new Date().toISOString();
      reports[index].status = 'reimbursed';
      if (!reports[index].approvedAt) reports[index].approvedAt = now;
      reports[index].paidAt = now;
      // Mark all containing expenses as reimbursed
      storageService.batchUpdateStatus(reports[index].expenseIds, 'reimbursed');
      this.saveReports(reports);
    }
  },

  setFollowUpReminder(reportId: string, days: number): void {
    const reports = this.getReports();
    const index = reports.findIndex(r => r.id === reportId);
    if (index !== -1) {
      reports[index].followUpDays = days;
      reports[index].followUpScheduledAt = new Date(
        Date.now() + days * 24 * 60 * 60 * 1000
      ).toISOString();
      this.saveReports(reports);
    }
  },

  deleteReport(reportId: string): void {
    const reports = this.getReports();
    const filtered = reports.filter(r => r.id !== reportId);
    this.saveReports(filtered);
  }
};
