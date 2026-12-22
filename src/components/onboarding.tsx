import { useState, useEffect } from 'react';
import { Bell, Mic, MessageSquare, Fingerprint, Check, ArrowRight, ChevronLeft } from 'lucide-react';
import { permissions } from '@/lib/permissions';
import { settingsService } from '@/lib/settings';
import { metaService } from '@/lib/recurring';
import { biometrics } from '@/lib/biometrics';
import { haptics } from '@/lib/haptics';
import { Capacitor } from '@capacitor/core';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { AVATAR_ICON_OPTIONS, UserAvatarIcon } from '@/lib/avatar-icons';
import { Switch } from '@/components/ui/switch';
import { ChipRow, FormField, MobileInput, Card, useBackHandler } from '@/components/ui/m';
import { Bux } from '@/components/brand/Bux';

interface OnboardingProps {
  onComplete: () => void;
}

const CURRENCIES = [
  { value: 'INR', label: '₹ INR' },
  { value: 'USD', label: '$ USD' },
  { value: 'EUR', label: '€ EUR' },
  { value: 'GBP', label: '£ GBP' },
  { value: 'CAD', label: '$ CAD' },
  { value: 'AUD', label: '$ AUD' },
];

export function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [userName, setUserName] = useState('');
  const [userAvatarIcon, setUserAvatarIcon] = useState('Zap');
  const [selectedCurrency, setSelectedCurrency] = useState('INR');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [permStatus, setPermStatus] = useState({
    notifications: false,
    sms: false,
    microphone: false,
  });

  useEffect(() => {
    biometrics.isAvailable().then(setBiometricAvailable);
    if (Capacitor.isNativePlatform()) {
      permissions.checkStatus().then((s) => {
        setPermStatus((p) => ({
          ...p,
          notifications: s.notifications,
          microphone: s.microphone,
        }));
      });
      permissions.checkSMSStatus().then((sms) => {
        setPermStatus((p) => ({ ...p, sms }));
      });
    }
  }, []);

  const finishOnboarding = () => {
    const current = settingsService.get();
    settingsService.save({
      ...current,
      currency: selectedCurrency,
      biometricLock: biometricEnabled,
      userProfile: {
        ...current.userProfile,
        name: userName.trim() || current.userProfile?.name || '',
        nickname: userName.trim().split(' ')[0] || current.userProfile?.nickname || '',
        avatarIcon: userAvatarIcon,
      },
    });
    metaService.markOnboarded();
    haptics.success();
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
    onComplete();
  };

  useBackHandler(step > 0, () => {
    setStep((s) => (s === 2 ? 1 : 0));
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-[9000] bg-background text-foreground flex flex-col justify-between px-screen"
      style={{
        paddingTop: 'calc(var(--safe-area-top, 0px) + 16px)',
        paddingBottom: 'calc(max(20px, var(--safe-area-bottom, 0px)))',
      }}
    >
      {/* Top Progress Dots + Back & Optional Skip */}
      <div className="flex items-center justify-between h-12">
        <div className="flex items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              aria-label="Go back"
              onClick={() => setStep((s) => (s === 2 ? 1 : 0))}
              className="-ml-2 h-11 w-11 rounded-full flex items-center justify-center text-foreground active:bg-surface-2 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={cn(
                  'h-2 rounded-full transition-all duration-200',
                  step === i ? 'w-6 bg-primary' : 'w-2 bg-surface-3'
                )}
              />
            ))}
          </div>
        </div>
        {step === 2 && (
          <button
            type="button"
            onClick={finishOnboarding}
            className="min-h-[44px] px-3 type-label font-medium text-muted-foreground"
          >
            Skip
          </button>
        )}
      </div>

      {/* Step Content */}
      <div className="flex-1 flex flex-col justify-start pt-4 py-6 overflow-y-auto no-scrollbar">
        {step === 0 && (
          <div className="space-y-6 text-center">
            <div className="mx-auto flex items-center justify-center">
              <Bux
                pose="idle"
                size={120}
                surface="surface"
                interactive
                label="Tap Bux to say hi"
              />
            </div>
            <div className="space-y-2">
              <h1 className="type-title-l text-foreground">Welcome to Buxman</h1>
              <p className="type-body text-muted-foreground max-w-[280px] mx-auto">
                Calm, private personal finance and life tracking—built for your phone.
              </p>
            </div>
            <div className="space-y-2.5 text-left max-w-[320px] mx-auto pt-2">
              {[
                'Log expenses in 3 taps with smart auto-categorization',
                'Split bills, track claims, and export PDF reports',
                'Garage, Trips, Dining, Gym, and Watchlist in one place',
              ].map((line) => (
                <div key={line} className="flex items-start gap-3 p-3 rounded-tile bg-surface-1">
                  <div className="h-6 w-6 rounded-full bg-primary-container text-primary-on-container flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                  <p className="type-label text-foreground">{line}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h1 className="type-title-l text-foreground">Your profile</h1>
              <p className="type-body text-muted-foreground mt-1">
                Personalize your greeting and default currency.
              </p>
            </div>

            <FormField label="Your name" htmlFor="onb-name">
              <MobileInput
                id="onb-name"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="e.g. Alex"
              />
            </FormField>

            <div className="space-y-2">
              <span className="type-label text-muted-foreground px-1">Avatar icon</span>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_ICON_OPTIONS.slice(0, 12).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setUserAvatarIcon(opt.id);
                    }}
                    className={cn(
                      'h-12 rounded-tile flex items-center justify-center transition-colors',
                      userAvatarIcon === opt.id
                        ? 'bg-primary-container text-primary-on-container ring-2 ring-primary'
                        : 'bg-surface-2 text-muted-foreground'
                    )}
                  >
                    <UserAvatarIcon iconId={opt.id} className="h-6 w-6 bg-transparent shadow-none" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="type-label text-muted-foreground px-1">Currency</span>
              <ChipRow
                value={selectedCurrency}
                onChange={setSelectedCurrency}
                options={CURRENCIES}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h1 className="type-title-l text-foreground">Smart permissions</h1>
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground">Android 13+ sideload tip:</strong> If a permission toggle is greyed out, open <strong className="text-foreground">Settings → Apps → Buxman → ⋮ (top right) → Allow restricted settings</strong>, then return here.
              </div>
              <p className="type-body text-muted-foreground mt-1">
                Optional native features for auto-capture and security.
              </p>
            </div>

            <div className="space-y-3">
              <Card tonal="surface-2" className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-title-s text-foreground">Notifications</p>
                    <p className="type-micro text-muted-foreground">Split reminders &amp; alerts</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    haptics.light();
                    const s = await permissions.requestAll();
                    setPermStatus((p) => ({ ...p, notifications: s.notifications }));
                  }}
                  className={cn(
                    'min-h-[38px] px-3.5 rounded-full type-micro font-semibold shrink-0',
                    permStatus.notifications
                      ? 'bg-success/15 text-success'
                      : 'bg-primary text-primary-foreground'
                  )}
                >
                  {permStatus.notifications ? 'Allowed' : 'Allow'}
                </button>
              </Card>

              <Card tonal="surface-2" className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-title-s text-foreground">SMS Inbox Sync</p>
                    <p className="type-micro text-muted-foreground">Auto-detect bank debits</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    haptics.light();
                    const granted = await permissions.requestSMSPermission();
                    setPermStatus((p) => ({ ...p, sms: granted }));
                  }}
                  className={cn(
                    'min-h-[38px] px-3.5 rounded-full type-micro font-semibold shrink-0',
                    permStatus.sms
                      ? 'bg-success/15 text-success'
                      : 'bg-primary text-primary-foreground'
                  )}
                >
                  {permStatus.sms ? 'Allowed' : 'Allow'}
                </button>
              </Card>

              <Card tonal="surface-2" className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
                    <Mic className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-title-s text-foreground">Microphone</p>
                    <p className="type-micro text-muted-foreground">Voice expense dictation</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    haptics.light();
                    await permissions.requestMicrophonePermission();
                    const granted = await permissions.checkMicrophonePermission();
                    setPermStatus((p) => ({ ...p, microphone: granted }));
                    if (!granted) toast.info('You can enable this later in Settings');
                  }}
                  className={cn(
                    'min-h-[38px] px-3.5 rounded-full type-micro font-semibold shrink-0',
                    permStatus.microphone
                      ? 'bg-success/15 text-success'
                      : 'bg-primary text-primary-foreground'
                  )}
                >
                  {permStatus.microphone ? 'Allowed' : 'Allow'}
                </button>
              </Card>

              {biometricAvailable && (
                <Card tonal="surface-2" className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="type-title-s text-foreground">Biometric Lock</p>
                      <p className="type-micro text-muted-foreground">Require fingerprint on open</p>
                    </div>
                  </div>
                  <Switch
                    checked={biometricEnabled}
                    onCheckedChange={setBiometricEnabled}
                  />
                </Card>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Primary Bottom CTA */}
      <button
        type="button"
        onClick={() => {
          haptics.selection();
          if (step < 2) setStep((s) => (s === 0 ? 1 : 2));
          else finishOnboarding();
        }}
        className="w-full min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2 shadow-glow active:scale-[0.98] transition-transform"
      >
        <span>{step === 0 ? 'Get started' : step === 1 ? 'Continue' : 'Finish setup'}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
