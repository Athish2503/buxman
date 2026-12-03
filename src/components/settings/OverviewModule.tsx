import { User, Building, Zap, LayoutGrid, Target, Lock, Database, AppWindow, Music, ChevronRight } from 'lucide-react';
import { settingsService } from '@/lib/settings';
import { UserAvatarIcon, getAvatarOption } from '@/lib/avatar-icons.tsx';

const ModuleCard = ({
  icon: Icon,
  title,
  description,
  onClick,
  iconId,
}: {
  icon?: React.ElementType;
  title: string;
  description: string;
  onClick: () => void;
  color?: string;
  iconId?: string;
}) => (
  <button
    onClick={onClick}
    className="w-full flex items-center gap-3.5 p-4 rounded-[18px] border border-border bg-card shadow-xs hover:border-primary/25 hover:bg-selected/30 transition-[border-color,background-color] duration-[150ms] text-left group"
  >
    {iconId ? (
      <UserAvatarIcon iconId={iconId} className="h-10 w-10 rounded-[12px] border border-border bg-selected text-primary" iconClassName="h-5 w-5" />
    ) : (
      <div className="h-10 w-10 rounded-[12px] bg-selected/70 flex items-center justify-center shrink-0">
        {Icon ? <Icon className="h-4.5 w-4.5 text-primary transition-colors" strokeWidth={1.75} /> : null}
      </div>
    )}
    <div className="flex-1 min-w-0">
      <h4 className="font-medium text-sm text-foreground">{title}</h4>
      <p className="text-xs text-muted-foreground truncate mt-0.5">{description}</p>
    </div>
    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" strokeWidth={1.6} />
  </button>
);

interface OverviewModuleProps {
  onNavigate: (tab: any) => void;
}

export function OverviewModule({ onNavigate }: OverviewModuleProps) {
  const settings = settingsService.get();
  const profile = settings.userProfile;
  const displayName = profile?.nickname || profile?.name || 'Set up profile';
  const avatarIcon = profile?.avatarIcon || 'Zap';
  const iconOption = getAvatarOption(avatarIcon);

  return (
    <div className="grid grid-cols-1 gap-2.5">
      <ModuleCard
        iconId={avatarIcon}
        title="Personal profile"
        description={`${displayName} · ${iconOption.label} avatar, name, and persona`}
        onClick={() => onNavigate('profile')}
      />
      <ModuleCard
        icon={Music}
        title="Spotify integration"
        description="Global Spotify account and workout playlists"
        onClick={() => onNavigate('spotify')}
      />
      <ModuleCard
        icon={Building}
        title="Organization"
        description="Company and personal billing details"
        onClick={() => onNavigate('organization')}
      />
      <ModuleCard
        icon={Zap}
        title="Smart features"
        description="Auto-detection and notification tools"
        onClick={() => onNavigate('smart')}
      />
      <ModuleCard
        icon={LayoutGrid}
        title="Categories"
        description="Manage expense types, icons, and visibility"
        onClick={() => onNavigate('categories')}
      />
      <ModuleCard
        icon={AppWindow}
        title="Navigation layout"
        description="Customize main menu and quick actions"
        onClick={() => onNavigate('navigation')}
      />
      <ModuleCard
        icon={Target}
        title="Budgeting"
        description="Set spending limits and goals"
        onClick={() => onNavigate('budgets')}
      />
      <ModuleCard
        icon={Lock}
        title="Security & appearance"
        description="Biometrics, theme, and system preferences"
        onClick={() => onNavigate('security')}
      />
      <ModuleCard
        icon={Database}
        title="Data management"
        description="Backup, restore, and erase application data"
        onClick={() => onNavigate('data')}
      />

      <div className="mt-6 mb-2 text-center">
        <p className="text-xs font-mono text-muted-foreground">Buxman v1.1.0</p>
        <p className="text-[11px] font-mono text-muted-foreground/60 mt-0.5">Native revision 2</p>
      </div>
    </div>
  );
}
