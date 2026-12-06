import { useState, useEffect, useMemo } from "react";
import { Trash2, RefreshCw, AlertCircle, ShieldAlert, PlusCircle, Sparkles, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import FinancialNotification from "@/lib/financial-notifications";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from '@/lib/toast';
import { Screen, Sheet, ChipRow, Chip, FormField, MobileInput } from '@/components/ui/m';
import { smsParser, customSmsRulesService, CustomSmsRule } from '@/lib/sms-parser';
import { storageService } from '@/lib/storage';
import { localIntelligence } from '@/lib/intelligence';
import { haptics } from '@/lib/haptics';

interface DiagnosticEntry {
  type?: string;
  accepted?: boolean;
  confidence: number;
  timestamp: number;
  source?: string;
  amount: number;
  rawText?: string;
  normalizedText?: string;
  reason?: string;
  rejectionReason?: string;
  matchedKeywords?: string[];
  negativeKeywords?: string[];
  scoreBreakdown?: Record<string, number>;
}

const isEntryAccepted = (item: DiagnosticEntry) =>
  item.type === 'ATTEMPT' && (item.accepted !== undefined ? item.accepted : item.confidence >= 65);

const Diagnostics = () => {
  const [history, setHistory] = useState<DiagnosticEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'missed' | 'accepted'>('all');
  const [customRules, setCustomRules] = useState<CustomSmsRule[]>(() => customSmsRulesService.getRules());
  const [rulesSheetOpen, setRulesSheetOpen] = useState(false);
  const [trainItem, setTrainItem] = useState<DiagnosticEntry | null>(null);
  const [ruleKeyword, setRuleKeyword] = useState('');
  const [ruleVendor, setRuleVendor] = useState('');
  const [quickLogItem, setQuickLogItem] = useState<{ amount: string; vendor: string; rawText: string } | null>(null);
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

  const filteredHistory = useMemo(() => {
    if (filter === 'accepted') return history.filter(isEntryAccepted);
    if (filter === 'missed') return history.filter((item) => !isEntryAccepted(item));
    return history;
  }, [history, filter]);

  const openTrainSheet = (item: DiagnosticEntry) => {
    haptics.selection();
    setTrainItem(item);
    setRuleKeyword(item.source || '');
    const parsed = item.rawText ? smsParser.parse(item.rawText) : null;
    setRuleVendor(parsed?.vendor || '');
  };

  const handleSaveRule = () => {
    if (!ruleKeyword.trim()) {
      toast.error('Enter a keyword or sender to whitelist');
      return;
    }
    const updated = customSmsRulesService.addRule(ruleKeyword, ruleVendor);
    setCustomRules(updated);
    setTrainItem(null);
    haptics.success();
    toast.success('Parser rule saved');
  };

  const openQuickLog = (item: DiagnosticEntry) => {
    haptics.selection();
    const parsed = item.rawText ? smsParser.parse(item.rawText) : null;
    setQuickLogItem({
      amount: String(parsed?.amount || item.amount || ''),
      vendor: parsed?.vendor || item.source || 'Unknown Merchant',
      rawText: item.rawText || '',
    });
  };

  const handleSaveQuickLog = () => {
    if (!quickLogItem) return;
    const amt = parseFloat(quickLogItem.amount);
    if (!amt || amt <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    const vendor = quickLogItem.vendor.trim() || 'Unknown Merchant';
    const category = localIntelligence.predictCategory(`${vendor} ${quickLogItem.rawText}`, amt);
    const today = new Date().toISOString().split('T')[0];
    storageService.addExpense({
      id: 'TXN_' + Math.random().toString(36).substring(2, 11),
      amount: amt,
      vendor,
      category,
      date: today,
      currency: 'INR',
      description: quickLogItem.rawText || 'Logged from Diagnostics',
      status: 'approved',
      isReimbursement: false,
      type: 'debit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setQuickLogItem(null);
    haptics.success();
    toast.success(`Logged ₹${amt} at ${vendor}`);
  };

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
      <div className="mb-3">
        <ChipRow<'all' | 'missed' | 'accepted'>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All (${history.length})` },
            { value: 'missed', label: `Missed (${history.filter((h) => !isEntryAccepted(h)).length})` },
            { value: 'accepted', label: `Accepted (${history.filter(isEntryAccepted).length})` },
          ]}
          trailing={
            <Chip
              label={`Rules (${customRules.length})`}
              onClick={() => setRulesSheetOpen(true)}
            />
          }
        />
      </div>

      {filteredHistory.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <ShieldAlert className="w-12 h-12 mb-4 opacity-30" />
          <p className="type-body">No capture history found</p>
        </div>
      ) : (
        <div className="space-y-3 pb-6">
          {filteredHistory.map((item, idx) => (
            <DiagnosticItem
              key={`${item.timestamp}-${idx}`}
              data={item}
              onTrain={() => openTrainSheet(item)}
              onQuickLog={() => openQuickLog(item)}
            />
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
      <Sheet
        open={!!trainItem}
        onOpenChange={(o) => !o && setTrainItem(null)}
        title="Train Parser Rule"
        subtitle="Whitelist a sender or keyword so future alerts are parsed."
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTrainItem(null)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveRule}
              className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
            >
              Save Rule
            </button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <FormField label="Sender or Keyword to Whitelist">
            <MobileInput
              value={ruleKeyword}
              onChange={(e) => setRuleKeyword(e.target.value)}
              placeholder="e.g. HDFC, GPAY, or merchant keyword"
            />
          </FormField>
          <FormField label="Default Merchant (Optional)">
            <MobileInput
              value={ruleVendor}
              onChange={(e) => setRuleVendor(e.target.value)}
              placeholder="e.g. Swiggy"
            />
          </FormField>
        </div>
      </Sheet>

      <Sheet
        open={!!quickLogItem}
        onOpenChange={(o) => !o && setQuickLogItem(null)}
        title="Log Expense from Capture"
        subtitle="Review extracted details and save directly."
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setQuickLogItem(null)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveQuickLog}
              className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
            >
              Save Expense
            </button>
          </div>
        }
      >
        {quickLogItem && (
          <div className="space-y-4 py-2">
            <FormField label="Amount (₹)">
              <MobileInput
                type="number"
                inputMode="decimal"
                value={quickLogItem.amount}
                onChange={(e) => setQuickLogItem({ ...quickLogItem, amount: e.target.value })}
              />
            </FormField>
            <FormField label="Merchant / Vendor">
              <MobileInput
                value={quickLogItem.vendor}
                onChange={(e) => setQuickLogItem({ ...quickLogItem, vendor: e.target.value })}
              />
            </FormField>
          </div>
        )}
      </Sheet>

      <Sheet
        open={rulesSheetOpen}
        onOpenChange={setRulesSheetOpen}
        title="Custom Parser Rules"
        subtitle="Whitelisted senders and keywords from Diagnostics."
      >
        {customRules.length === 0 ? (
          <div className="py-8 text-center type-body text-muted-foreground">
            No custom rules yet. Tap "Train Rule" on any missed capture.
          </div>
        ) : (
          <div className="space-y-2 py-2">
            {customRules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between p-3 rounded-tile bg-surface-2"
              >
                <div className="min-w-0">
                  <div className="type-label font-semibold text-foreground truncate">{rule.keyword}</div>
                  {rule.defaultVendor && (
                    <div className="type-micro text-muted-foreground truncate">
                      Default: {rule.defaultVendor}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Delete rule"
                  onClick={() => {
                    const next = customSmsRulesService.removeRule(rule.id);
                    setCustomRules(next);
                    haptics.selection();
                  }}
                  className="h-10 w-10 rounded-full flex items-center justify-center text-destructive active:bg-destructive/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Sheet>
    </Screen>
  );
};

const DiagnosticItem = ({
  data,
  onTrain,
  onQuickLog,
}: {
  data: DiagnosticEntry;
  onTrain: () => void;
  onQuickLog: () => void;
}) => {
  const isAccepted = isEntryAccepted(data);
  const reasonText = data.reason || data.rejectionReason;
  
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
          <span className="type-micro text-primary font-medium truncate">Source: {data.source || 'Unknown'}</span>
        </div>
        <div className="text-right shrink-0">
          <div className="type-title-s font-mono tabular-nums text-foreground">
            {data.amount > 0 ? `₹${data.amount}` : '—'}
          </div>
          <div className="type-micro text-muted-foreground">Confidence: {data.confidence ?? 0}%</div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="p-2.5 bg-surface-2 rounded-lg type-micro font-mono text-foreground break-words">
          <div className="type-micro text-muted-foreground mb-1 uppercase tracking-wider">Raw Text</div>
          <div className="break-all text-foreground">{data.rawText || '—'}</div>
        </div>

        {data.normalizedText && data.normalizedText !== data.rawText && (
          <div className="p-2.5 bg-surface-2 rounded-lg type-micro font-mono text-muted-foreground break-all">
            <div className="type-micro text-subtle-foreground mb-1 uppercase tracking-wider">Normalized</div>
            {data.normalizedText}
          </div>
        )}

        {reasonText && (
          <div className="flex items-start gap-2 text-destructive type-label mt-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Reason: {reasonText}</span>
          </div>
        )}

        {((data.matchedKeywords && data.matchedKeywords.length > 0) ||
          (data.negativeKeywords && data.negativeKeywords.length > 0)) && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {data.matchedKeywords?.map((kw: string) => (
              <span key={kw} className="type-micro px-2 py-0.5 bg-success/15 text-success rounded border border-success/20">
                +{kw}
              </span>
            ))}
            {data.negativeKeywords?.map((kw: string) => (
              <span key={kw} className="type-micro px-2 py-0.5 bg-destructive/15 text-destructive rounded border border-destructive/20">
                -{kw}
              </span>
            ))}
          </div>
        )}

        {data.scoreBreakdown && (
          <div className="mt-3 pt-3 border-t border-border grid grid-cols-2 gap-x-4 gap-y-1">
             {Object.entries(data.scoreBreakdown).map(([k, v]) => (
               <div key={k} className="flex justify-between type-micro">
                 <span className="text-muted-foreground">{k}</span>
                 <span className={v > 0 ? "text-success font-medium" : "text-destructive font-medium"}>
                   {v > 0 ? `+${v}` : v}
                 </span>
               </div>
             ))}
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-border/60 flex gap-2">
          <button
            type="button"
            onClick={onQuickLog}
            className="flex-1 min-h-[40px] px-3 rounded-tile bg-primary-container text-on-primary-container type-micro font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Log Expense
          </button>
          {!isAccepted && (
            <button
              type="button"
              onClick={onTrain}
              className="flex-1 min-h-[40px] px-3 rounded-tile bg-surface-2 text-foreground type-micro font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            >
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Train Rule
            </button>
          )}
        </div>
      </div>
    </Card>
  );
};

export default Diagnostics;
