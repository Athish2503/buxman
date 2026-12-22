import { useState } from 'react';
import { format, startOfMonth, endOfMonth, subMonths, subDays } from 'date-fns';
import { FileText, Download, Share2, X, MessageSquare, ArrowRight, Radio, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { ContactlessExchangeModal } from '@/components/nfc/ContactlessExchangeModal';
import { NfcReportPayload } from '@/types/nfc';

export interface ExportDateRange {
  fromDate: string;
  toDate: string;
}

interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (message: string, range?: ExportDateRange) => void;
  title: string;
  count: number;
}

export function ExportDialog({ isOpen, onClose, onConfirm, title, count }: ExportDialogProps) {
  const [message, setMessage] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isNfcOpen, setIsNfcOpen] = useState(false);

  const applyPreset = (preset: 'this_month' | 'last_month' | 'last_30' | 'all') => {
    haptics.selection();
    const now = new Date();
    if (preset === 'this_month') {
      setFromDate(format(startOfMonth(now), 'yyyy-MM-dd'));
      setToDate(format(endOfMonth(now), 'yyyy-MM-dd'));
    } else if (preset === 'last_month') {
      const prev = subMonths(now, 1);
      setFromDate(format(startOfMonth(prev), 'yyyy-MM-dd'));
      setToDate(format(endOfMonth(prev), 'yyyy-MM-dd'));
    } else if (preset === 'last_30') {
      setFromDate(format(subDays(now, 30), 'yyyy-MM-dd'));
      setToDate(format(now, 'yyyy-MM-dd'));
    } else {
      setFromDate('');
      setToDate('');
    }
  };

  const handleAction = async () => {
    setIsProcessing(true);
    haptics.medium();
    try {
      await onConfirm(message, { fromDate, toDate });
    } finally {
      setIsProcessing(false);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="glass border-border/50 max-w-sm mx-4 sm:max-w-md overflow-hidden p-0">
        <div className="relative p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="h-12 w-12 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-glow shrink-0">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Preparing report for {count} expenses</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3 w-3" /> Date Range (Optional)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' },
                  { id: 'last_30', label: 'Last 30 Days' },
                  { id: 'all', label: 'All Time' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id as 'this_month' | 'last_month' | 'last_30' | 'all')}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted/40 border border-border/50 hover:bg-muted/70 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="export-from" className="text-[11px] text-muted-foreground">From</Label>
                  <input
                    id="export-from"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-muted/30 border border-border/40 text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="export-to" className="text-[11px] text-muted-foreground">To</Label>
                  <input
                    id="export-to"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-muted/30 border border-border/40 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <MessageSquare className="h-3 w-3" /> Share Message (Optional)
              </Label>
              <Textarea
                placeholder="e.g. Please find the reimbursement claim for April..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="bg-muted/30 border-border/40 focus:border-primary/50 min-h-[100px] text-sm resize-none"
              />
              <p className="text-[10px] text-muted-foreground italic">
                This text will be sent along with the PDF in the share sheet.
              </p>
            </div>

            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  haptics.medium();
                  setIsNfcOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-cyan-500/20 transition-all shadow-sm active:scale-98"
              >
                <Radio className="h-4 w-4 text-cyan-400 animate-pulse" />
                Beam Report via Phone Tap (NFC)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="outline" 
                onClick={onClose}
                className="h-11 rounded-xl font-semibold border-border/60"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleAction}
                disabled={isProcessing}
                className="h-11 rounded-xl bg-gradient-primary text-white shadow-glow font-bold gap-2 group"
              >
                {isProcessing ? 'Generating...' : 'Continue'}
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>
        </div>
        
        {/* Decorative background element */}
        <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      </DialogContent>

      <ContactlessExchangeModal
        isOpen={isNfcOpen}
        onClose={() => setIsNfcOpen(false)}
        initialPayload={{
          type: 'REIMBURSEMENT_REPORT',
          reportTitle: title,
          totalAmount: 0,
          currency: 'INR',
          itemCount: count,
          senderName: 'You'
        }}
        defaultMode="beam"
      />
    </Dialog>
  );
}
