import { useState, useEffect } from "react";
import { Trash2, RefreshCw, AlertCircle, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import FinancialNotification from "@/lib/financial-notifications";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from '@/lib/toast';
import { Screen, Sheet } from '@/components/ui/m';

const Diagnostics = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const navigate = useNavigate();

  const loadDiagnostics = async () => {
    setLoading(true);
    try {
      const data = await FinancialNotification.getDiagnostics();
      setHistory(data.history || []);
    } catch (e) {
      console.error("Failed to load diagnostics", e);
      toast.error("Failed to load diagnostics history");
    } finally {
      setLoading(false);
    }
  };

  const clearDiagnostics = async () => {
    try {
      await FinancialNotification.clearDiagnostics();
      setHistory([]);
      toast.success("Diagnostics cleared");
    } catch (e) {
      toast.error("Failed to clear diagnostics");
    }
  };

  useEffect(() => {
    loadDiagnostics();
  }, []);

  return (
    <Screen
      title="Engine Diagnostics"
      onBack={() => navigate(-1)}
      dockInset={false}
      trailing={
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Refresh diagnostics"
            onClick={loadDiagnostics}
            disabled={loading}
            className="h-11 w-11 rounded-full flex items-center justify-center text-muted-foreground active:bg-surface-2 transition-colors"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            aria-label="Clear diagnostics"
            onClick={() => setConfirmClearOpen(true)}
            className="h-11 w-11 rounded-full flex items-center justify-center text-destructive active:bg-destructive/10 transition-colors"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      }
    >
      {history.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <ShieldAlert className="w-12 h-12 mb-4 opacity-30" />
          <p className="type-body">No capture history found</p>
        </div>
      ) : (
        <div className="space-y-3 pb-6">
          {history.map((item, idx) => (
            <DiagnosticItem key={idx} data={item} />
          ))}
        </div>
      )}

      <Sheet
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title="Clear diagnostics?"
        subtitle="All captured notification history will be removed."
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmClearOpen(false);
                clearDiagnostics();
              }}
              className="flex-1 min-h-[48px] rounded-tile bg-destructive text-destructive-foreground type-label font-semibold"
            >
              Clear
            </button>
          </div>
        }
      >
        <div className="py-2 type-body text-muted-foreground">
          This only clears local diagnostic logs.
        </div>
      </Sheet>
    </Screen>
  );
};

const DiagnosticItem = ({ data }: { data: any }) => {
  const isAccepted = data.type === 'ATTEMPT' && (data.accepted !== undefined ? data.accepted : data.confidence >= 65);
  
  return (
    <Card className="p-4 bg-surface-1 border-border overflow-hidden">
      <div className="flex justify-between items-start mb-3 gap-2">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <Badge variant={isAccepted ? "default" : "destructive"} className={isAccepted ? "bg-success/15 text-success border-success/20" : ""}>
              {data.type === 'REJECTION' ? 'REJECTED' : isAccepted ? 'ACCEPTED' : 'FILTERED'}
            </Badge>
            <span className="type-micro text-muted-foreground">
              {new Date(data.timestamp).toLocaleTimeString()}
            </span>
          </div>
          <span className="type-micro text-primary font-medium truncate">Source: {data.source}</span>
        </div>
        <div className="text-right shrink-0">
          <div className="type-title-s font-mono tabular-nums text-foreground">
            {data.amount > 0 ? `₹${data.amount}` : '—'}
          </div>
          <div className="type-micro text-muted-foreground">Confidence: {data.confidence}%</div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="p-2 bg-black/40 rounded text-[11px] font-mono text-white/60 break-words">
          <div className="type-micro text-muted-foreground mb-1 uppercase tracking-wider">Raw Text</div>
          <div className="break-all text-foreground">{data.rawText}</div>
        </div>

        {data.normalizedText && data.normalizedText !== data.rawText && (
          <div className="p-2.5 bg-surface-2 rounded-lg type-micro font-mono text-muted-foreground break-all">
            <div className="type-micro text-subtle-foreground mb-1 uppercase tracking-wider">Normalized</div>
            {data.normalizedText}
          </div>
        )}

        {data.reason && (
          <div className="flex items-start gap-2 text-destructive type-label mt-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Reason: {data.reason}</span>
          </div>
        )}

        {data.matchedKeywords && data.matchedKeywords.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {data.matchedKeywords.map((kw: string) => (
              <span key={kw} className="text-[9px] px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 rounded border border-emerald-500/10">
                +{kw}
              </span>
            ))}
            {data.negativeKeywords?.map((kw: string) => (
              <span key={kw} className="text-[9px] px-1.5 py-0.5 bg-red-500/10 text-red-400 rounded border border-red-500/10">
                -{kw}
              </span>
            ))}
          </div>
        )}

        {data.scoreBreakdown && (
          <div className="mt-3 pt-3 border-t border-white/5 grid grid-cols-2 gap-x-4 gap-y-1">
             {Object.entries(data.scoreBreakdown).map(([k, v]: [string, any]) => (
               <div key={k} className="flex justify-between text-[9px]">
                 <span className="text-white/30">{k}</span>
                 <span className={v > 0 ? "text-emerald-400" : "text-red-400"}>
                   {v > 0 ? `+${v}` : v}
                 </span>
               </div>
             ))}
          </div>
        )}
      </div>
    </Card>
  );
};

export default Diagnostics;
