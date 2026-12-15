import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Check, Copy, QrCode, Wallet, ArrowUpRight, 
  User, CheckCircle2, Zap, AlertCircle, Edit3, ShieldCheck
} from 'lucide-react';
import { Contact } from '@/types/split';
import { contactService } from '@/lib/contact-service';
import { 
  SUPPORTED_PAYMENT_APPS, 
  PaymentAppOption, 
  buildUpiUri, 
  executeUpiPayment 
} from '@/lib/upi-service';
import { formatCurrency, cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { audio } from '@/lib/audio';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import { App } from '@capacitor/app';
import { useBackHandler } from '@/components/ui/m';

interface PaymentAppChooserModalProps {
  isOpen: boolean;
  onClose: () => void;
  contact: Contact;
  amount: number;
  transactionNote?: string;
  onMarkAsPaid: () => void;
  onContactUpdated?: (updatedContact: Contact) => void;
}

export function PaymentAppChooserModal({
  isOpen,
  onClose,
  contact,
  amount,
  transactionNote = 'Split Bill Payment',
  onMarkAsPaid,
  onContactUpdated,
}: PaymentAppChooserModalProps) {
  const [currentContact, setCurrentContact] = useState<Contact>(contact);
  const [isEditingUpi, setIsEditingUpi] = useState(!contact.upiId?.trim());
  const [inputUpiId, setInputUpiId] = useState(contact.upiId || '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [showQrCode, setShowQrCode] = useState(false);
  const [lastLaunchedApp, setLastLaunchedApp] = useState<string | null>(null);
  const [hasReturnedFromApp, setHasReturnedFromApp] = useState(false);
  const [isAutoConfirmed, setIsAutoConfirmed] = useState(false);

  // Keep internal contact synced if prop changes
  useEffect(() => {
    setCurrentContact(contact);
    setInputUpiId(contact.upiId || '');
    setIsEditingUpi(!contact.upiId?.trim());
    setHasReturnedFromApp(false);
    setIsAutoConfirmed(false);
    setLastLaunchedApp(null);
  }, [contact, isOpen]);

  // Listen for native Android UPI payment results
  useEffect(() => {
    if (!isOpen) return;

    const handleUpiResult = (event: CustomEvent) => {
      const { success } = event.detail || {};
      console.log('Received upi-payment-result in modal:', event.detail);

      if (success) {
        setIsAutoConfirmed(true);
        audio.shimmer();
        confetti({
          particleCount: 140,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#10b981', '#06b6d4', '#6366f1', '#f59e0b'],
        });
        toast.success(`Payment to ${currentContact.name} verified! Marking as paid.`);
        setTimeout(() => {
          onMarkAsPaid();
          onClose();
        }, 1200);
      } else {
        setHasReturnedFromApp(true);
      }
    };

    window.addEventListener('upi-payment-result', handleUpiResult as EventListener);
    return () => {
      window.removeEventListener('upi-payment-result', handleUpiResult as EventListener);
    };
  }, [isOpen, currentContact.name, onMarkAsPaid, onClose]);

  // Detect when user returns back from Google Pay, PhonePe, Paytm, etc.
  useEffect(() => {
    if (!isOpen || !lastLaunchedApp) return;

    let appListener: { remove: () => void } | null = null;

    try {
      App.addListener('appStateChange', (state) => {
        if (state.isActive) {
          setHasReturnedFromApp(true);
        }
      }).then((handle) => {
        appListener = handle;
      });
    } catch {
      // Browser environment fallback
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setHasReturnedFromApp(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      appListener?.remove();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isOpen, lastLaunchedApp]);

  const payeeUpi = currentContact.upiId?.trim() || '';

  const upiUrl = useMemo(() => {
    if (!payeeUpi) return '';
    return buildUpiUri({
      payeeVpa: payeeUpi,
      payeeName: currentContact.name,
      amount,
      transactionNote,
    });
  }, [payeeUpi, currentContact.name, amount, transactionNote]);

  // Generate QR Canvas when QR section is opened
  useEffect(() => {
    if (!isOpen || !showQrCode || !upiUrl) return;

    const timer = setTimeout(() => {
      const canvas = document.getElementById('payment-modal-qr') as HTMLCanvasElement;
      if (canvas) {
        QRCode.toCanvas(
          canvas,
          upiUrl,
          {
            width: 140,
            margin: 1,
            errorCorrectionLevel: 'H',
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
          },
          (err) => {
            if (err) console.error('Payment QR generation error:', err);
          }
        );
      }
    }, 80);

    return () => clearTimeout(timer);
  }, [isOpen, showQrCode, upiUrl]);

  // Smart suggestions if contact has phone number
  const smartUpiSuggestions = useMemo(() => {
    const rawPhone = currentContact.phone?.replace(/[^0-9]/g, '') || '';
    const phone = rawPhone.length > 10 ? rawPhone.slice(-10) : rawPhone;
    if (!phone || phone.length < 10) return [];
    return [
      `${phone}@paytm`,
      `${phone}@ybl`,
      `${phone}@okhdfcbank`,
      `${phone}@upi`,
    ];
  }, [currentContact.phone]);

  const handleSaveUpi = (customUpi?: string) => {
    const targetUpi = (customUpi || inputUpiId).trim().toLowerCase();
    if (!targetUpi || !targetUpi.includes('@')) {
      toast.error('Please enter a valid UPI ID (e.g. name@okhdfcbank)');
      return;
    }

    const updated: Contact = {
      ...currentContact,
      upiId: targetUpi,
    };

    contactService.updateContact(updated);
    setCurrentContact(updated);
    setIsEditingUpi(false);
    onContactUpdated?.(updated);
    audio.success();
    haptics.success();
    toast.success(`Saved UPI ID for ${currentContact.name}`);
  };

  const handleLaunchApp = (app?: PaymentAppOption) => {
    if (!payeeUpi) {
      setIsEditingUpi(true);
      toast.error('Please provide a UPI ID first');
      return;
    }

    setLastLaunchedApp(app ? app.shortName : 'UPI App');
    executeUpiPayment(
      {
        payeeVpa: payeeUpi,
        payeeName: currentContact.name,
        amount,
        transactionNote,
      },
      app
    );
  };

  const handleCopy = (text: string, type: 'upi' | 'link') => {
    navigator.clipboard.writeText(text);
    if (type === 'upi') {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
      toast.success('UPI ID copied');
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      toast.success('Payment link copied');
    }
    audio.success();
    haptics.success();
  };

  const handleConfirmPaid = () => {
    haptics.success();
    onMarkAsPaid();
    onClose();
  };

  useBackHandler(isOpen, () => {
    onClose();
    return true;
  });

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
      >
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-surface-1 border border-border shadow-2xl p-5 sm:p-6 text-foreground"
          style={{ paddingBottom: 'calc(max(20px, var(--safe-area-bottom, 0px)))' }}
        >
          {/* Close Button */}
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              haptics.light();
              onClose();
            }}
            className="absolute right-3 top-3 h-11 w-11 rounded-full bg-surface-2 active:bg-surface-3 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Payee Profile & Amount Header */}
          <div className="text-center pt-2 pb-4 space-y-2 border-b border-border/20">
            <div className="relative mx-auto w-16 h-16 rounded-2xl p-0.5 bg-gradient-to-tr from-emerald-400 via-teal-500 to-primary shadow-glow-sm flex items-center justify-center">
              <div className="w-full h-full rounded-[14px] bg-background flex items-center justify-center overflow-hidden">
                {currentContact.avatar ? (
                  <img src={currentContact.avatar} alt={currentContact.name} className="w-full h-full object-cover" />
                ) : (
                  <User className="h-8 w-8 text-emerald-400" />
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm border-2 border-background">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </div>
            </div>

            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                Pay Back Friend
              </p>
              <h3 className="text-lg font-bold truncate px-2">{currentContact.name}</h3>
            </div>

            <div className="inline-block px-4 py-1.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
              <span className="font-display font-black text-2xl sm:text-3xl text-emerald-400">
                {formatCurrency(amount)}
              </span>
            </div>

            {transactionNote && (
              <p className="text-xs text-muted-foreground/80 max-w-xs mx-auto truncate font-medium">
                🏷️ {transactionNote}
              </p>
            )}
          </div>

          {/* UPI ID Setup / Edit View */}
          {isEditingUpi ? (
            <div className="py-4 space-y-3 animate-in fade-in duration-200">
              <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-foreground">Enter {currentContact.name}'s UPI ID</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Required to trigger 1-tap app chooser with all payment details pre-filled.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-left">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  UPI ID (VPA)
                </label>
                <div className="relative">
                  <Input
                    value={inputUpiId}
                    onChange={(e) => setInputUpiId(e.target.value)}
                    placeholder="e.g. friend@okaxis, 9876543210@paytm"
                    className="h-10 text-xs rounded-xl bg-muted/30 border-border/40 font-mono pr-20"
                    autoFocus
                  />
                  <Button
                    onClick={() => handleSaveUpi()}
                    className="absolute right-1 top-1 h-8 px-3 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white"
                  >
                    Save & Pay
                  </Button>
                </div>
              </div>

              {smartUpiSuggestions.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                    Quick suggestions from phone number:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {smartUpiSuggestions.map((sugg) => (
                      <button
                        key={sugg}
                        onClick={() => {
                          setInputUpiId(sugg);
                          handleSaveUpi(sugg);
                        }}
                        className="text-[11px] font-mono px-2.5 py-1 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors"
                      >
                        {sugg}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {currentContact.upiId && (
                <button
                  onClick={() => setIsEditingUpi(false)}
                  className="text-xs text-muted-foreground hover:underline font-semibold block mx-auto pt-2"
                >
                  Cancel
                </button>
              )}
            </div>
          ) : (
            /* Active Pay View */
            <div className="py-4 space-y-4">
              {/* Payee UPI Pill with Edit & Copy */}
              <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-muted/30 border border-border/20 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">UPI ID</p>
                    <p className="font-mono font-bold text-xs truncate text-foreground">{payeeUpi}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleCopy(payeeUpi, 'upi')}
                    className="h-7 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground"
                    title="Copy UPI ID"
                  >
                    {copiedUpi ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => {
                      setInputUpiId(payeeUpi);
                      setIsEditingUpi(true);
                    }}
                    className="h-7 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground"
                    title="Edit UPI ID"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* ⚡ 1-Tap Featured Button: System Chooser */}
              <button
                onClick={() => handleLaunchApp(SUPPORTED_PAYMENT_APPS[0])}
                className="w-full relative group overflow-hidden rounded-2xl p-4 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all transform active:scale-[0.98] text-left flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shrink-0">
                    <Zap className="h-5 w-5 fill-current animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-sm">Choose Payment App</h4>
                      <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                        1-Tap
                      </span>
                    </div>
                    <p className="text-xs text-white/80">Opens Google Pay, PhonePe, Paytm or Any App</p>
                  </div>
                </div>
                <ArrowUpRight className="h-5 w-5 shrink-0 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </button>

              {/* Specific Payment Apps Grid */}
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground px-1">
                  Or Launch Directly
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  {SUPPORTED_PAYMENT_APPS.slice(1).map((app) => (
                    <button
                      key={app.id}
                      onClick={() => handleLaunchApp(app)}
                      className={cn(
                        "relative p-3 rounded-2xl border text-left transition-all active:scale-[0.98] flex items-center gap-2.5 bg-gradient-to-br bg-background/50",
                        app.borderClass,
                        app.gradient
                      )}
                    >
                      {/* App Badge Icon */}
                      <div
                        className="h-8 w-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 text-white shadow-sm font-display"
                        style={{ backgroundColor: app.accentColor }}
                      >
                        {app.iconType === 'gpay' && 'G'}
                        {app.iconType === 'phonepe' && 'P'}
                        {app.iconType === 'paytm' && '₹'}
                        {app.iconType === 'cred' && 'C'}
                        {app.iconType === 'bhim' && 'B'}
                      </div>

                      <div className="min-w-0">
                        <h5 className="font-bold text-xs truncate text-foreground">{app.name}</h5>
                        <p className="text-[10px] text-muted-foreground truncate">{app.shortName}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* QR Code / Secondary Options Toggle */}
              <div className="pt-1 border-t border-border/20 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setShowQrCode(!showQrCode);
                    }}
                    className="min-h-[44px] px-2 type-label font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors"
                  >
                    <QrCode className="h-4 w-4 text-primary" />
                    <span>{showQrCode ? 'Hide QR Code' : 'Scan via QR Code'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(upiUrl, 'link')}
                    className="min-h-[44px] px-2 type-label font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors"
                  >
                    {copiedLink ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedLink ? 'Link Copied' : 'Copy Pay Link'}</span>
                  </button>
                </div>

                {showQrCode && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center gap-2 text-center"
                  >
                    <div className="p-2 bg-white rounded-2xl shadow-md">
                      <canvas id="payment-modal-qr" className="rounded-lg h-32 w-32" />
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Scan with any UPI app on another phone
                    </p>
                  </motion.div>
                )}
              </div>
            </div>
          )}

          {/* Action Footer: Mark as Paid */}
          <div className="pt-3 border-t border-border/20 space-y-2">
            {isAutoConfirmed ? (
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-center space-y-1 animate-in zoom-in-95">
                <div className="h-9 w-9 mx-auto rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30">
                  <Check className="h-5 w-5 stroke-[3]" />
                </div>
                <h4 className="font-bold text-sm text-emerald-400">Payment Verified!</h4>
                <p className="text-[11px] text-muted-foreground">Redirecting and marking split as paid...</p>
              </div>
            ) : hasReturnedFromApp ? (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2.5 animate-in fade-in">
                <div className="flex items-center justify-center gap-1.5 text-emerald-400 font-bold text-xs">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Returned from {lastLaunchedApp || 'Payment App'}!</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Did you finish paying {formatCurrency(amount)} to {currentContact.name}?
                </p>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      haptics.light();
                      setHasReturnedFromApp(false);
                    }}
                    variant="outline"
                    className="min-h-[44px] px-4 rounded-xl text-xs font-semibold border-border hover:bg-surface-2"
                  >
                    Not Yet
                  </Button>
                  <Button
                    onClick={handleConfirmPaid}
                    className="flex-1 min-h-[44px] rounded-xl font-bold text-xs gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                    <span>Yes, Mark as Paid</span>
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                onClick={handleConfirmPaid}
                className="w-full h-11 rounded-2xl font-bold text-xs gap-2 bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Mark as Paid (Settled)</span>
              </Button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
