import { useState, useEffect, useRef } from 'react';
import {
  Building,
  Zap,
  LayoutGrid,
  Target,
  Lock,
  Database,
  Plus,
  Music,
  Clapperboard,
  ChevronRight,
  Terminal,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { settingsService } from '@/lib/settings';
import { UserAvatarIcon, getAvatarOption } from '@/lib/avatar-icons';
import { useTheme, ThemePreference, ThemeTransitionOrigin, runThemeTransition } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { Card, ListRow, SegmentedControl } from '@/components/ui/m';
import { Bux } from '@/components/brand/Bux';

interface OverviewModuleProps {
  onNavigate: (tab: any) => void;
}

const ACCENT_SWATCHES = [
  { label: 'Indigo', hex: '#5659E8' },
  { label: 'Emerald', hex: '#36A66B' },
  { label: 'Ocean', hex: '#479BCB' },
  { label: 'Amber', hex: '#E9A13B' },
  { label: 'Lavender', hex: '#9255D8' },
];

export function OverviewModule({ onNavigate }: OverviewModuleProps) {
  const routerNavigate = useNavigate();
  const { preference, resolvedTheme, trueBlack, setTheme, setTrueBlack } = useTheme();
  const [settings, setSettings] = useState(() => settingsService.get());
  const lastTapOriginRef = useRef<ThemeTransitionOrigin | undefined>(undefined);

  useEffect(() => {
    const sync = () => setSettings(settingsService.get());
    window.addEventListener('settings-updated', sync);
    return () => window.removeEventListener('settings-updated', sync);
  }, []);

  const profile = settings.userProfile;
  const displayName = profile?.nickname || profile?.name || 'Set up profile';
  const avatarIcon = profile?.avatarIcon || 'Zap';
  const iconOption = getAvatarOption(avatarIcon);

  const handleAccentChange = (hex: string, e: React.MouseEvent) => {
    haptics.selection();
    const updated = { ...settings, accentColor: hex === '#5659E8' ? '' : hex };
    runThemeTransition({ x: e.clientX, y: e.clientY }, () => {
      setSettings(updated);
      settingsService.save(updated);
    });
  };

  const activeAccent = (settings.accentColor || '#5659E8').toLowerCase();

  return (
    <div className="space-y-6 pb-4">
      {/* Top Profile Card */}
      <Card
        interactive
        onClick={() => {
          haptics.selection();
          onNavigate('profile');
        }}
        className="flex items-center gap-3.5"
      >
        <UserAvatarIcon
          iconId={avatarIcon}
          className="h-14 w-14 rounded-card bg-primary-container text-primary-on-container shadow-none shrink-0"
          iconClassName="h-7 w-7"
        />
        <div className="flex-1 min-w-0">
          <h2 className="type-title-m text-foreground truncate">{displayName}</h2>
          <p className="type-label text-muted-foreground truncate">
            {iconOption.label} · {settings.currency}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 text-subtle-foreground shrink-0" />
      </Card>

      {/* Group 1: Appearance */}
      <section className="space-y-2.5">
        <p className="type-micro text-subtle-foreground uppercase tracking-wider px-1">
          Appearance
        </p>
        <Card className="space-y-4">
          <div
            onPointerDown={(e) => {
              lastTapOriginRef.current = { x: e.clientX, y: e.clientY };
            }}
          >
            <SegmentedControl<ThemePreference>
              size="sm"
              value={preference}
              onChange={(next) => setTheme(next, lastTapOriginRef.current)}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
          </div>

          {resolvedTheme === 'dark' && (
            <div
              onPointerDown={(e) => {
                lastTapOriginRef.current = { x: e.clientX, y: e.clientY };
              }}
              className="flex items-center justify-between pt-1"
            >
              <div>
                <p className="type-title-s text-foreground">True black (OLED)</p>
                <p className="type-micro text-muted-foreground">Pure #000 canvas in dark mode</p>
              </div>
              <Switch
                checked={trueBlack}
                onCheckedChange={(v) => {
                  haptics.selection();
                  setTrueBlack(v, lastTapOriginRef.current);
                }}
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="type-label text-muted-foreground">Accent</span>
            <div className="flex items-center gap-1">
              {ACCENT_SWATCHES.map((sw) => {
                const isActive = activeAccent === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    aria-label={sw.label}
                    onClick={(e) => handleAccentChange(sw.hex, e)}
                    className="h-11 w-11 rounded-full flex items-center justify-center transition-transform active:scale-90"
                  >
                    <span
                      className={cn(
                        'h-7 w-7 rounded-full transition-transform',
                        isActive && 'ring-2 ring-offset-2 ring-offset-surface-1 ring-foreground scale-110'
                      )}
                      style={{ backgroundColor: sw.hex }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      </section>

      {/* Group 2: Budgets & Categories */}
      <section className="space-y-2">
        <p className="type-micro text-subtle-foreground uppercase tracking-wider px-1">
          Budgets &amp; Categories
        </p>
        <div className="space-y-2">
          <ListRow
            icon={Target}
            iconColor="#5659E8"
            title="Budgets"
            subtitle="Monthly spending limits per category"
            onClick={() => onNavigate('budgets')}
          />
          <ListRow
            icon={LayoutGrid}
            iconColor="#E9A13B"
            title="Categories"
            subtitle="Icons, colors, and custom types"
            onClick={() => onNavigate('categories')}
          />
        </div>
      </section>

      {/* Group 3: Smart Features */}
      <section className="space-y-2">
        <p className="type-micro text-subtle-foreground uppercase tracking-wider px-1">
          Smart Features
        </p>
        <div className="space-y-2">
          <ListRow
            icon={Zap}
            iconColor="#39AFA1"
            title="Auto-capture & SMS"
            subtitle="Notification listener, SMS sync & overlay"
            onClick={() => onNavigate('smart')}
          />
          <ListRow
            icon={Plus}
            iconColor="#5659E8"
            title="Quick Add shortcuts"
            subtitle="Customize center + grid actions"
            onClick={() => onNavigate('navigation')}
          />
        </div>
      </section>

      {/* Group 4: Security & Data */}
      <section className="space-y-2">
        <p className="type-micro text-subtle-foreground uppercase tracking-wider px-1">
          Security &amp; Data
        </p>
        <div className="space-y-2">
          <ListRow
            icon={Lock}
            iconColor="#657FAD"
            title="Security & Haptics"
            subtitle="Biometric app lock and tactile feedback"
            onClick={() => onNavigate('security')}
          />
          <ListRow
            icon={Database}
            iconColor="#479BCB"
            title="Data & Backup"
            subtitle="Google Drive sync, JSON export & reset"
            onClick={() => onNavigate('data')}
          />
          <ListRow
            icon={Terminal}
            iconColor="#777783"
            title="Diagnostics"
            subtitle="Native bridge & notification logs"
            onClick={() => routerNavigate('/diagnostics')}
          />
          {import.meta.env.DEV && (
            <ListRow
              icon={Terminal}
              iconColor="#5659E8"
              title="Replay Splash Screen"
              subtitle="Dev-only: preview cold-start Bux animation"
              onClick={() => window.dispatchEvent(new CustomEvent('dev-replay-splash'))}
            />
          )}
        </div>
      </section>

      {/* Group 5: Integrations */}
      <section className="space-y-2">
        <p className="type-micro text-subtle-foreground uppercase tracking-wider px-1">
          Integrations
        </p>
        <div className="space-y-2">
          <ListRow
            icon={Music}
            iconColor="#36A66B"
            title="Spotify"
            subtitle="Workout music playback controls"
            onClick={() => onNavigate('spotify')}
          />
          <ListRow
            icon={Clapperboard}
            iconColor="#F59E0B"
            title="OMDb API"
            subtitle="Watchlist title search & poster art"
            onClick={() => onNavigate('omdb')}
          />
          <ListRow
            icon={Building}
            iconColor="#9255D8"
            title="Organization & Billing"
            subtitle="Billed To / From details for PDF claims"
            onClick={() => onNavigate('organization')}
          />
        </div>
      </section>

      {/* About Buxman */}
      <Card className="flex items-center gap-3.5 py-3">
        <Bux pose="idle" size={56} surface="surface" interactive label="Tap Bux" className="shrink-0" />
        <div className="min-w-0">
          <p className="type-title-s text-foreground">Buxman</p>
          <p className="type-micro text-muted-foreground">Tap Bux anytime for a quick coin bounce.</p>
        </div>
      </Card>
    </div>
  );
}
