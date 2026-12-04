import { useState, useEffect } from 'react';
import { Save, Plus, Check } from 'lucide-react';
import { SubModuleHeader } from './Common';
import { settingsService } from '@/lib/settings';
import { ALL_FAB_ACTIONS } from '@/components/floating-add-menu';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';

interface NavigationSettingsModuleProps {
  onBack: () => void;
}

export function NavigationSettingsModule({ onBack }: NavigationSettingsModuleProps) {
  const [enabledFabActions, setEnabledFabActions] = useState<string[]>([]);

  useEffect(() => {
    const settings = settingsService.get();
    setEnabledFabActions(settings.fabActions || ALL_FAB_ACTIONS.map((a) => a.id));
  }, []);

  const toggleFabAction = (id: string) => {
    haptics.selection();
    if (enabledFabActions.includes(id)) {
      if (enabledFabActions.length <= 1) {
        toast.error('Select at least 1 Quick Add shortcut');
        return;
      }
      setEnabledFabActions(enabledFabActions.filter((a) => a !== id));
    } else {
      setEnabledFabActions([...enabledFabActions, id]);
    }
  };

  const handleSave = () => {
    const settings = settingsService.get();
    // Keep navOrder untouched in stored settings; only customize Quick Add shortcuts
    settings.fabActions = enabledFabActions;
    settingsService.save(settings);
    haptics.success();
    toast.success('Quick Add shortcuts saved');
    onBack();
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300 pb-12">
      <SubModuleHeader title="Quick Add Shortcuts" onBack={onBack} />

      <div className="bg-surface-1 p-5 rounded-card space-y-4">
        <div className="space-y-1">
          <h3 className="type-title-s flex items-center gap-2 text-foreground">
            <Plus className="w-4 h-4 text-primary" />
            Quick Add Grid Actions
          </h3>
          <p className="type-label text-muted-foreground">
            Choose which shortcuts appear in the center + Quick Add sheet and power-swipe gesture.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 pt-1">
          {ALL_FAB_ACTIONS.map((action) => {
            const Icon = action.icon;
            const isChecked = enabledFabActions.includes(action.id);
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => toggleFabAction(action.id)}
                className={cn(
                  'flex items-center justify-between p-3.5 rounded-tile transition-all text-left min-h-[60px] active:scale-[0.98]',
                  isChecked
                    ? 'bg-primary-container/50 text-foreground'
                    : 'bg-surface-2 opacity-65'
                )}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-tile flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${action.color}1F`,
                      color: action.color,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="type-title-s text-foreground">{action.label}</p>
                    <p className="type-micro text-muted-foreground">{action.subtitle}</p>
                  </div>
                </div>

                <div
                  className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0',
                    isChecked
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-surface-3 text-transparent'
                  )}
                >
                  <Check className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={handleSave}
        className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold shadow-glow flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
      >
        <Save className="w-4 h-4" /> Save Quick Add
      </button>
    </div>
  );
}
