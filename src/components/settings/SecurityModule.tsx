import { Shield, EyeOff, Moon, Sun, Monitor, Palette, Volume2, RotateCcw } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import FinancialNotification from '@/lib/financial-notifications';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { AppSettings } from '@/types/expense';
import { biometrics } from '@/lib/biometrics';
import { useTheme, ThemePreference } from '@/hooks/useTheme';
import { SubModuleHeader } from './Common';

interface SecurityModuleProps {
  settings: AppSettings;
  theme: 'dark' | 'light';
  bioAvailable: boolean;
  onThemeToggle: () => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  onBack: () => void;
}

const INDIGO_SWATCHES = [
  { label: 'Indigo Flow (Default)', value: '' },
  { label: 'Primary Indigo', value: '#5659E8' },
  { label: 'Deep Indigo', value: '#383BB5' },
  { label: 'Periwinkle', value: '#8585F5' },
  { label: 'Travel Blue', value: '#479BCB' },
  { label: 'Mint Health', value: '#39AFA1' },
];

export function SecurityModule({
  settings,
  bioAvailable,
  updateSettings,
  onBack
}: SecurityModuleProps) {
  const { preference, setTheme } = useTheme();

  const themeOptions: { id: ThemePreference; label: string; icon: typeof Moon }[] = [
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <SubModuleHeader title="Security & appearance" onBack={onBack} />

      <div className="space-y-4">
        {bioAvailable && (
          <div className="flex items-center justify-between p-4 sm:p-5 rounded-[20px] bg-card border border-border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-[10px] bg-primary/12 border border-primary/20 flex items-center justify-center shrink-0">
                <Shield className="h-4 w-4 text-primary" strokeWidth={1.6} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Biometric lock</p>
                <p className="text-xs text-muted-foreground">Secure Buxman with fingerprint or face ID</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!!settings.biometricLock}
              onClick={async () => {
                if (!settings.biometricLock) {
                  const success = await biometrics.authenticate();
                  if (success) {
                    updateSettings({ biometricLock: true });
                    toast.success('Biometric lock enabled');
                  }
                } else {
                  updateSettings({ biometricLock: false });
                  toast.success('Biometric lock disabled');
                }
              }}
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                settings.biometricLock ? 'bg-primary' : 'bg-surface-3 border border-border'
              )}
            >
              <div
                className={cn(
                  'absolute top-1 h-4 w-4 rounded-full bg-surface-1 transition-transform duration-150',
                  settings.biometricLock ? 'translate-x-6' : 'translate-x-1'
                )}
              />
            </button>
          </div>
        )}

        <div className="flex items-center justify-between p-4 sm:p-5 rounded-[20px] bg-card border border-border shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-[10px] bg-primary/12 border border-primary/20 flex items-center justify-center shrink-0">
              <EyeOff className="h-4 w-4 text-primary" strokeWidth={1.6} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">App switcher privacy</p>
              <p className="text-xs text-muted-foreground">Hide balances in Recents &amp; block screenshots</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!settings.privacyScreen}
            onClick={async () => {
              const next = !settings.privacyScreen;
              updateSettings({ privacyScreen: next });
              if (Capacitor.isNativePlatform()) {
                await FinancialNotification.setPrivacyScreen({ enabled: next }).catch(() => {});
              }
              toast.success(next ? 'Privacy screen enabled' : 'Privacy screen disabled');
            }}
            className={cn(
              'relative h-6 w-11 rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              settings.privacyScreen ? 'bg-primary' : 'bg-surface-3 border border-border'
            )}
          >
            <div
              className={cn(
                'absolute top-1 h-4 w-4 rounded-full bg-surface-1 transition-transform duration-150',
                settings.privacyScreen ? 'translate-x-6' : 'translate-x-1'
              )}
            />
          </button>
        </div>

        {/* Theme Mode: Dark / Light / System */}
        <div className="p-4 sm:p-5 rounded-[20px] bg-card border border-border shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-[10px] bg-surface-2 border border-border flex items-center justify-center shrink-0">
              {preference === 'light' ? (
                <Sun className="h-4 w-4 text-warning" strokeWidth={1.6} />
              ) : preference === 'system' ? (
                <Monitor className="h-4 w-4 text-info" strokeWidth={1.6} />
              ) : (
                <Moon className="h-4 w-4 text-primary" strokeWidth={1.6} />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Theme appearance</p>
              <p className="text-xs text-muted-foreground">Choose dark, light, or match your system</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 p-1 rounded-[10px] bg-surface-2 border border-border">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTheme(opt.id);
                    toast.success(`Theme set to ${opt.label.toLowerCase()}`);
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1.5 h-8 rounded-[8px] text-xs font-medium transition-colors duration-150 press-scale',
                    active
                      ? 'bg-surface-1 text-foreground border border-border-strong'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Touch Haptics */}
        <div className="flex items-center justify-between p-4 sm:p-5 rounded-[14px] bg-card border border-border">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-[10px] bg-warning/12 border border-warning/20 flex items-center justify-center shrink-0">
              <Volume2 className="h-4 w-4 text-warning" strokeWidth={1.6} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Haptics & audio feedback</p>
              <p className="text-xs text-muted-foreground">Subtle tactile feedback on actions</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!settings.hapticsEnabled}
            onClick={() => {
              const newVal = !settings.hapticsEnabled;
              updateSettings({ hapticsEnabled: newVal });
              toast.success(newVal ? 'Haptics enabled' : 'Haptics disabled');
            }}
            className={cn(
              'relative h-6 w-11 rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              settings.hapticsEnabled ? 'bg-primary' : 'bg-surface-3 border border-border'
            )}
          >
            <div
              className={cn(
                'absolute top-1 h-4 w-4 rounded-full bg-surface-1 transition-transform duration-150',
                settings.hapticsEnabled ? 'translate-x-6' : 'translate-x-1'
              )}
            />
          </button>
        </div>

        {/* Accent Override */}
        <div className="p-4 sm:p-5 rounded-[14px] bg-card border border-border space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-[10px] bg-primary/12 border border-primary/20 flex items-center justify-center shrink-0">
                <Palette className="h-4 w-4 text-primary" strokeWidth={1.6} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Accent tint</p>
                <p className="text-xs text-muted-foreground">Midnight Atelier Emerald is the default signature</p>
              </div>
            </div>
            {settings.accentColor && (
              <button
                type="button"
                onClick={() => {
                  updateSettings({ accentColor: '' });
                  toast.success('Reset to Midnight Atelier Emerald');
                }}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-surface-2 transition-colors"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                Reset
              </button>
            )}
          </div>

          <div className="grid grid-cols-6 gap-2">
            {INDIGO_SWATCHES.map((swatch) => {
              const isSelected = (settings.accentColor || '') === swatch.value;
              return (
                <button
                  key={swatch.label}
                  type="button"
                  title={swatch.label}
                  aria-label={swatch.label}
                  onClick={() => updateSettings({ accentColor: swatch.value })}
                  className={cn(
                    'h-9 rounded-[10px] border transition-colors duration-150 flex items-center justify-center press-scale',
                    isSelected
                      ? 'border-foreground ring-2 ring-ring/40'
                      : 'border-border hover:border-border-strong'
                  )}
                  style={{
                    backgroundColor: swatch.value || 'hsl(var(--primary))',
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
