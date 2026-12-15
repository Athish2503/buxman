import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera as CameraIcon,
  Check,
  Trash2,
  Receipt,
  Image as ImageIcon,
  ArrowRight,
  Eye,
  ScanLine,
} from 'lucide-react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { ReceiptDraft } from '@/types/modules';
import { walletService } from '@/lib/modules-storage';
import { ExpenseForm } from './expense-form';
import { Expense } from '@/types/expense';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { format, differenceInDays } from 'date-fns';
import { toast } from '@/lib/toast';
import { useLongPress } from '@/hooks/useLongPress';
import { ImageViewer } from './image-viewer';
import { ocrService, ParsedOCRData } from '@/lib/ocr-service';
import { BuxLoading } from '@/components/brand/BuxLoading';
import { Sheet } from '@/components/ui/m';
import { cameraPhotoToDataUrl, compressImageDataUrl } from '@/lib/image-utils';
import { mediaStorage } from '@/lib/media-storage';
import { MediaImage } from '@/components/ui/m';

interface ReceiptWalletProps {
  expenses: Expense[];
  onAddExpense: (e: Expense) => void;
}

export function ReceiptWallet({ onAddExpense }: ReceiptWalletProps) {
  const [receipts, setReceipts] = useState<ReceiptDraft[]>(() => walletService.getReceipts());
  const [processingReceipt, setProcessingReceipt] = useState<ReceiptDraft | null>(null);
  const [longPressedId, setLongPressedId] = useState<string | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<ReceiptDraft | null>(null);
  const [showSourcePicker, setShowSourcePicker] = useState(false);

  // OCR state
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [isOcrActive, setIsOcrActive] = useState<boolean>(false);
  const [parsedData, setParsedData] = useState<ParsedOCRData | null>(null);
  const [ocrScanningReceipt, setOcrScanningReceipt] = useState<ReceiptDraft | null>(null);

  // Check for old receipts on mount
  useEffect(() => {
    const oldest = [...receipts].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    )[0];
    if (oldest) {
      const days = differenceInDays(new Date(), new Date(oldest.createdAt));
      if (days >= 2) {
        toast('Pending receipt waiting for reimbursement', {
          duration: 6000,
          description: `Oldest snap is ${days} days old`,
          action: {
            label: 'Process now',
            onClick: () => handleStartOCR(oldest),
          },
        });
      }
    }
  }, []);

  const reload = () => setReceipts(walletService.getReceipts());

  useEffect(() => {
    const handleSync = () => reload();
    window.addEventListener('wallet-updated', handleSync);
    window.addEventListener('storage-hydrated', handleSync);
    return () => {
      window.removeEventListener('wallet-updated', handleSync);
      window.removeEventListener('storage-hydrated', handleSync);
    };
  }, []);

  const handleStartOCR = async (receipt: ReceiptDraft) => {
    setOcrScanningReceipt(receipt);
    setIsOcrActive(true);
    setOcrStatus('Initializing scanner');
    setOcrProgress(0);
    haptics.medium();

    try {
      const parsed =
        receipt.ocrText && receipt.ocrText.trim().length > 0
          ? ocrService.parseRawText(receipt.ocrText)
          : await ocrService.scanReceipt(receipt.imageUri, (status, progress) => {
              setOcrStatus(status);
              setOcrProgress(progress);
            });
      haptics.success();
      setParsedData(parsed);
      setProcessingReceipt(receipt);
    } catch (e) {
      console.error(e);
      toast.error('Could not read receipt automatically; enter details manually');
      haptics.warning();
      setParsedData({
        vendor: '',
        amount: 0,
        date: format(new Date(), 'yyyy-MM-dd'),
        category: 'other',
        rawText: '',
      });
      setProcessingReceipt(receipt);
    } finally {
      setIsOcrActive(false);
      setOcrScanningReceipt(null);
    }
  };

  const handleCapture = (source: CameraSource) => {
    setShowSourcePicker(false);
    setTimeout(async () => {
      try {
        let nativeDoc: {
          dataUrl: string;
          mediaRef?: string;
          text: string;
          cancelled?: boolean;
        } | null = null;

        if (source === CameraSource.Camera) {
          nativeDoc = await ocrService.scanDocumentNative();
          if (nativeDoc?.cancelled) return;
        }

        let mediaRef = nativeDoc?.mediaRef || null;
        if (!mediaRef) {
          let rawDataUrl = nativeDoc?.dataUrl || null;
          if (!rawDataUrl) {
            const image = await Camera.getPhoto({
              quality: 80,
              width: 1400,
              height: 1400,
              correctOrientation: true,
              allowEditing: false,
              resultType: CameraResultType.DataUrl,
              source,
            });
            rawDataUrl = cameraPhotoToDataUrl(image);
          }
          if (rawDataUrl) {
            const compressed = await compressImageDataUrl(rawDataUrl);
            mediaRef = await mediaStorage.saveImage('wallet_' + Date.now(), compressed);
          }
        }

        if (mediaRef) {
          const saved = await walletService.addReceipt(mediaRef, nativeDoc?.text);
          if (saved) {
            haptics.success();
            reload();
            toast.success(nativeDoc ? 'Auto-cropped receipt saved to wallet' : 'Saved to wallet');
          } else {
            haptics.warning();
            toast.error('Storage full — delete old receipts to save new ones');
          }
        }
      } catch (error: unknown) {
        console.error('Camera error:', error);
        const msg = String((error as { message?: unknown })?.message || '').toLowerCase();
        if (!msg.includes('cancel')) {
          toast.error('Could not capture or save receipt');
        }
      }
    }, 100);
  };

  const handleFormSubmit = (expense: Expense) => {
    onAddExpense(expense);
    if (processingReceipt) {
      walletService.removeReceipt(processingReceipt.id);
      setProcessingReceipt(null);
    }
    reload();
  };

  if (processingReceipt) {
    const initialData: Expense = {
      id: crypto.randomUUID(),
      vendor: parsedData?.vendor || '',
      category: parsedData?.category || 'other',
      amount: parsedData?.amount || 0,
      currency: 'INR',
      date: parsedData?.date || format(new Date(), 'yyyy-MM-dd'),
      description:
        parsedData?.taxAmount && parsedData.taxAmount > 0
          ? `Tax/GST: ₹${parsedData.taxAmount}`
          : '',
      status: 'pending',
      receiptImage: processingReceipt.imageUri,
      isReimbursement: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return (
      <ExpenseForm
        open={true}
        onOpenChange={(open) => {
          if (!open) setProcessingReceipt(null);
        }}
        onSubmit={handleFormSubmit}
        initialData={initialData}
        isEdit
        onClose={() => setProcessingReceipt(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Local OCR scanning overlay */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOcrActive && ocrScanningReceipt && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/75"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-sm bg-surface-1 border border-border rounded-card p-6 flex flex-col items-center gap-5"
            >
              <div className="text-center space-y-1">
                <h3 className="text-base font-semibold text-foreground flex items-center justify-center gap-2">
                  <ScanLine className="h-4 w-4 text-primary" strokeWidth={1.75} />
                  <span>Scanning receipt</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Reading merchant, total, and date
                </p>
              </div>

              <div className="relative aspect-[3/4] w-44 rounded-tile overflow-hidden border border-border bg-surface-2 flex items-center justify-center">
                <MediaImage
                  src={ocrScanningReceipt.imageUri}
                  alt="Receipt being scanned"
                  className="w-full h-full object-cover"
                />
                <motion.div
                  className="absolute left-0 right-0 h-0.5 bg-primary z-10"
                  animate={{ top: ['4%', '96%', '4%'] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                />
                <div className="absolute inset-0 bg-black/10" />
              </div>

              <div className="w-full space-y-2">
                <BuxLoading
                  variant="inline"
                  status={`${ocrStatus || 'Scanning'} (${Math.floor(ocrProgress * 100)}%)`}
                />
                <div className="h-1.5 w-full bg-surface-3 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-[width] duration-150"
                    style={{ width: `${Math.round(ocrProgress * 100)}%` }}
                  />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
          document.body
        )}

      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h2 className="type-title-s text-foreground">Pending receipts</h2>
            {receipts.length > 0 && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {receipts.length}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Snap a receipt now, log details later
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setShowSourcePicker(true);
          }}
          className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
        >
          <CameraIcon className="h-4 w-4" strokeWidth={1.75} />
          <span>Snap</span>
        </button>
      </div>

      {/* Source Picker Sheet */}
      <Sheet
        open={showSourcePicker}
        onOpenChange={setShowSourcePicker}
        title="Capture receipt"
      >
        <div className="grid grid-cols-2 gap-3 pb-4">
          <button
            type="button"
            onClick={() => handleCapture(CameraSource.Camera)}
            className="flex flex-col items-center gap-3 p-5 rounded-card bg-surface-2 border border-border hover:bg-surface-3 active:scale-95 transition-[transform,background-color]"
          >
            <div className="h-11 w-11 rounded-tile bg-surface-3 border border-border flex items-center justify-center text-primary">
              <CameraIcon className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <span className="type-label font-medium text-foreground">Take photo</span>
          </button>

          <button
            type="button"
            onClick={() => handleCapture(CameraSource.Photos)}
            className="flex flex-col items-center gap-3 p-5 rounded-card bg-surface-2 border border-border hover:bg-surface-3 active:scale-95 transition-[transform,background-color]"
          >
            <div className="h-11 w-11 rounded-tile bg-surface-3 border border-border flex items-center justify-center text-foreground">
              <ImageIcon className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <span className="type-label font-medium text-foreground">From gallery</span>
          </button>
        </div>
      </Sheet>

      {/* Grid or Empty State */}
      {receipts.length === 0 ? (
        <div className="text-center py-12 px-4 border border-dashed border-border rounded-card bg-surface-1">
          <Receipt className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">No pending receipts</p>
          <p className="text-xs text-muted-foreground mt-1">
            Tap Snap to store a receipt photo for later
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {receipts.map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(i * 0.03, 0.18) }}
            >
              <ReceiptItem
                receipt={r}
                onSelect={() => handleStartOCR(r)}
                onDelete={(id) => {
                  walletService.removeReceipt(id, { deleteMedia: true });
                  reload();
                }}
                onView={(item) => setViewingReceipt(item)}
                isLongPressed={longPressedId === r.id}
                setLongPressedId={setLongPressedId}
              />
            </motion.div>
          ))}
        </div>
      )}

      {viewingReceipt && (
        <ImageViewer
          src={viewingReceipt.imageUri}
          isOpen={!!viewingReceipt}
          onClose={() => setViewingReceipt(null)}
          onDelete={() => {
            walletService.removeReceipt(viewingReceipt.id, { deleteMedia: true });
            reload();
          }}
          onProcess={() => {
            const target = viewingReceipt;
            setViewingReceipt(null);
            handleStartOCR(target);
          }}
          title="Receipt snap"
          subtitle={format(new Date(viewingReceipt.createdAt), 'dd MMM yyyy · HH:mm')}
        />
      )}
    </div>
  );
}

function ReceiptItem({
  receipt,
  onSelect,
  onDelete,
  onView,
  isLongPressed,
  setLongPressedId,
}: {
  receipt: ReceiptDraft;
  onSelect: () => void;
  onDelete: (id: string) => void;
  onView: (r: ReceiptDraft) => void;
  isLongPressed: boolean;
  setLongPressedId: (id: string | null) => void;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [receipt.imageUri]);

  const longPressProps = useLongPress(
    () => {
      haptics.selection();
      setLongPressedId(receipt.id);
    },
    () => {
      if (!isLongPressed) onView(receipt);
    }
  );

  return (
    <motion.div
      {...(!isLongPressed ? longPressProps : {})}
      drag="y"
      dragConstraints={{ top: -100, bottom: 0 }}
      dragElastic={0.1}
      onDragEnd={(_, info) => {
        if (info.offset.y < -80) {
          haptics.success();
          onSelect();
        }
      }}
      className={cn(
        'group relative aspect-[3/4] rounded-tile overflow-hidden border border-border cursor-pointer bg-surface-2 transition-colors',
        isLongPressed && 'ring-2 ring-primary ring-offset-2 ring-offset-background z-10'
      )}
    >
      {imgError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-2 text-muted-foreground p-3 text-center">
          <ImageIcon className="h-6 w-6 mb-1.5 opacity-50" strokeWidth={1.5} />
          <span className="text-[11px]">Image unavailable</span>
        </div>
      ) : (
        <MediaImage
          src={receipt.imageUri}
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover"
          alt="Receipt snap"
        />
      )}

      {/* Subtle bottom legibility scrim */}
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/35 to-transparent pointer-events-none" />

      <AnimatePresence>
        {isLongPressed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="absolute inset-0 bg-neutral-950/85 flex flex-col items-center justify-center gap-2 p-2.5 z-20"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onView(receipt);
                setLongPressedId(null);
              }}
              className="w-full h-9 rounded-lg bg-white/15 text-white text-xs font-medium flex items-center justify-center gap-1.5 border border-white/15"
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
                setLongPressedId(null);
              }}
              className="w-full h-9 rounded-lg bg-white text-neutral-950 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Process</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(receipt.id);
                setLongPressedId(null);
              }}
              className="w-full h-9 rounded-lg bg-destructive text-destructive-foreground text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Delete</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLongPressedId(null);
              }}
              className="text-xs text-white/70 font-medium mt-0.5 py-1"
            >
              Cancel
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!isLongPressed && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2">
          <p className="text-[11px] text-white/85 font-medium tabular-nums truncate">
            {format(new Date(receipt.createdAt), 'dd MMM, HH:mm')}
          </p>
          <button
            type="button"
            aria-label="Process receipt"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className="h-7 px-2.5 rounded-md bg-white/90 text-neutral-950 text-[11px] font-medium inline-flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
          >
            <span>Process</span>
            <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </motion.div>
  );
}
