import { useState, useEffect } from 'react';
import {
  MessageSquare,
  RefreshCw,
  CheckCircle2,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { smsInboxScanner, ScanResult, ScannedExpenseItem } from '@/lib/sms-inbox-scanner';
import { storageService } from '@/lib/storage';
import { permissions } from '@/lib/permissions';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { Capacitor } from '@capacitor/core';
import {
  Sheet,
  ChipRow,
  SegmentedControl,
  StatTile,
  Card,
} from '@/components/ui/m';
import { BuxLoading } from '@/components/brand/BuxLoading';

interface SmsInboxScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (result: ScanResult) => void;
}

const TIMEFRAME_OPTIONS = [
  { value: 'auto', label: 'Since last' },
  { value: '1', label: '1d' },
  { value: '3', label: '3d' },
  { value: '7', label: '7d' },
  { value: '14', label: '14d' },
  { value: '30', label: '30d' },
];

export function SmsInboxScannerModal({
  isOpen,
  onClose,
  onSuccess,
}: SmsInboxScannerModalProps) {
  const [daysBackOption, setDaysBackOption] = useState<string>('auto');
  const [logMode, setLogMode] = useState<'auto-log' | 'queue'>('auto-log');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [hasSmsPermission, setHasSmsPermission] = useState<boolean>(
    !Capacitor.isNativePlatform()
  );

  const daysSinceLast = smsInboxScanner.getDaysSinceLastExpense();

  const refreshPermission = async () => {
    if (Capacitor.isNativePlatform()) {
      const status = await permissions.checkSMSStatus();
      setHasSmsPermission(status);
      return status;
    }
    return true;
  };

  useEffect(() => {
    if (isOpen) {
      refreshPermission();
      const onFocus = () => refreshPermission();
      window.addEventListener('focus', onFocus);
      return () => window.removeEventListener('focus', onFocus);
    }
  }, [isOpen]);

  const handleRequestPermission = async () => {
    haptics.medium();
    const granted = await permissions.requestSMSPermission();
    setHasSmsPermission(granted);
    if (granted) {
      toast.success('SMS permission enabled');
    } else {
      toast.info('Open App Settings to allow SMS access');
      await permissions.openAppSettings();
    }
  };

  const handleStartScan = async () => {
    haptics.medium();

    if (Capacitor.isNativePlatform()) {
      const isGranted = await permissions.checkSMSStatus();
      if (!isGranted) {
        const granted = await permissions.requestSMSPermission();
        setHasSmsPermission(granted);
        if (!granted) {
          toast.error('SMS permission required');
          await permissions.openAppSettings();
          return;
        }
      }
    }

    setIsScanning(true);
    setScanResult(null);
    const actualDaysBack =
      daysBackOption === 'auto' ? daysSinceLast : Number(daysBackOption);

    try {
      await new Promise((r) => setTimeout(r, 300));
      const result = await smsInboxScanner.scanSmsInbox({
        daysBack: actualDaysBack,
        mode: logMode,
      });

      setIsScanning(false);
      setScanResult(result);
      haptics.success();

      if (result.loggedCount > 0) {
        toast.success(
          `Synced ₹${result.totalAmount.toLocaleString()} across ${result.loggedCount} expense${
            result.loggedCount === 1 ? '' : 's'
          }`
        );
        onSuccess?.(result);
      } else if (result.skippedDuplicates > 0) {
        toast.info(`Found ${result.skippedDuplicates} existing transaction(s)`);
      } else {
        toast.info('No unlogged SMS expenses found');
      }
    } catch (error: any) {
      setIsScanning(false);
      const errMsg = error?.message || String(error);
      if (errMsg.toLowerCase().includes('permission') || errMsg.includes('READ_SMS')) {
        setHasSmsPermission(false);
        toast.error('SMS permission required');
        await permissions.openAppSettings();
      } else {
        toast.error(`SMS scan failed: ${error?.message || 'Check SMS inbox'}`);
      }
    }
  };

  const handleManualAdd = (item: ScannedExpenseItem) => {
    storageService.addExpense({
      id: 'SMS_MANUAL_' + Math.random().toString(36).substring(2, 11),
      amount: item.amount,
      vendor: item.merchant,
      category: 'Personal',
      date: item.date,
      currency: 'INR',
      description: item.rawText || 'Manually added from SMS sync',
      status: 'approved',
      isReimbursement: false,
      type: (item.type as any) || 'debit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    window.dispatchEvent(new Event('expenses-updated'));

    setScanResult((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        loggedCount: prev.loggedCount + 1,
        totalAmount: prev.totalAmount + item.amount,
        expenses: prev.expenses.map((e) =>
          e.id === item.id ? { ...e, added: true } : e
        ),
      };
    });

    haptics.success();
    toast.success(`Logged ₹${item.amount.toLocaleString()} for ${item.merchant}`);
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title="Sync SMS Inbox"
      subtitle="Scan bank & UPI messages locally"
      snap="75%"
      footer={
        !hasSmsPermission ? (
          <button
            type="button"
            onClick={handleRequestPermission}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Allow SMS Access</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isScanning}
            onClick={handleStartScan}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isScanning ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Scanning inbox…</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-4 w-4" />
                <span>{scanResult ? 'Scan again' : 'Scan SMS'}</span>
              </>
            )}
          </button>
        )
      }
    >
      <div className="space-y-5 pb-2">
        {/* Timeframe Chips */}
        <div className="space-y-1.5">
          <span className="type-label text-muted-foreground px-1">Timeframe</span>
          <ChipRow
            value={daysBackOption}
            onChange={setDaysBackOption}
            options={TIMEFRAME_OPTIONS}
          />
        </div>

        {/* Mode Segmented Control */}
        <div className="space-y-1.5">
          <span className="type-label text-muted-foreground px-1">Action</span>
          <SegmentedControl<'auto-log' | 'queue'>
            size="sm"
            value={logMode}
            onChange={setLogMode}
            options={[
              { value: 'auto-log', label: 'Auto-save' },
              { value: 'queue', label: 'Add to pending' },
            ]}
          />
        </div>

        {/* Scanning Loading State */}
        {isScanning && (
          <BuxLoading
            variant="hero"
            messages={['Scanning SMS inbox', 'Sorting your receipts', 'Checking for duplicates']}
          />
        )}

        {/* Results Summary */}
        {scanResult && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <StatTile
                label="Found"
                value={scanResult.expenses.length}
                className="min-w-0"
              />
              <StatTile
                label="Logged"
                value={scanResult.loggedCount}
                className="min-w-0"
              />
              <StatTile
                label="Duplicates"
                value={scanResult.skippedDuplicates}
                className="min-w-0"
              />
            </div>

            {scanResult.expenses.length > 0 && (
              <div className="space-y-2">
                <span className="type-label text-muted-foreground px-1">
                  Detected items
                </span>
                {scanResult.expenses.map((item) => (
                  <Card
                    key={item.id}
                    tonal="surface-2"
                    padding="sm"
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="type-title-s text-foreground truncate">
                        {item.merchant}
                      </p>
                      <p className="type-micro text-muted-foreground">
                        {new Date(item.date).toLocaleDateString()} ·{' '}
                        {formatCurrency(item.amount)}
                      </p>
                    </div>

                    {item.added ? (
                      <span className="px-3 py-1.5 rounded-full bg-success/15 text-success type-micro font-semibold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Added
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleManualAdd(item)}
                        className="min-h-[38px] px-3.5 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold flex items-center gap-1 shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {!scanResult && (
          <Card tonal="surface-2" className="flex items-start gap-3">
            <MessageSquare className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <p className="type-label text-muted-foreground">
              All SMS parsing runs 100% offline on your device. No messages are ever uploaded.
            </p>
          </Card>
        )}
      </div>
    </Sheet>
  );
}
