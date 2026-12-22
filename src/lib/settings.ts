import { AppSettings, BudgetGoal, HomeWidgetConfig } from '@/types/expense';
import { storageEngine } from '@/lib/storage-engine';

const SETTINGS_KEY = 'reimburse_settings_v2';

export const DEFAULT_HOME_WIDGETS: HomeWidgetConfig[] = [
  { id: 'hero', visible: true },
  { id: 'safe_to_spend', visible: true },
  { id: 'quick_stats', visible: true },
  { id: 'balances', visible: true },
  { id: 'categories', visible: true },
  { id: 'savings', visible: true },
  { id: 'activity', visible: true },
  { id: 'life_glance', visible: true },
];

const defaultSettings: AppSettings = {
  userProfile: {
    name: '',
    nickname: '',
    avatarEmoji: '⚡',
    avatarIcon: 'Zap',
    roleTagline: 'Personal Account',
  },
  billedTo: {
    name: 'Company Name',
    line2: 'Accounts Payable Dept.',
    address: '',
  },
  billedFrom: {
    name: 'Employee Name',
    line2: 'Reimbursement Claim',
    email: '',
    phone: '',
  },
  currency: 'INR',
  theme: 'dark',
  accentColor: '',
  glassIntensity: 0.6,
  budgets: [],
  hapticsEnabled: false,
  soundEnabled: false,
  navOrder: ['dashboard', 'expenses', 'gym', 'splits', 'media', 'food', 'reimbursements', 'trips', 'vehicle', 'analytics', 'settings'],
  fabActions: ['expense', 'gym', 'snap', 'fuel', 'dining', 'watchlist'],
  homeWidgets: DEFAULT_HOME_WIDGETS,
  upiId: '',
  googleDriveClientId: '',
  googleDriveBackupEnabled: false,
  googleDriveLastBackup: '',
  googleDriveLinkedEmail: '',
};

export const settingsService = {
  get(): AppSettings {
    try {
      // Migrate old settings
      const oldData = localStorage.getItem('reimbursement_settings');
      if (oldData && !localStorage.getItem(SETTINGS_KEY)) {
        const old = JSON.parse(oldData);
        const migrated: AppSettings = {
          ...defaultSettings,
          billedTo: { ...defaultSettings.billedTo, ...old.billedTo },
          billedFrom: { ...defaultSettings.billedFrom, ...old.billedFrom },
        };
        storageEngine.set(SETTINGS_KEY, JSON.stringify(migrated));
        return migrated;
      }
      const stored = localStorage.getItem(SETTINGS_KEY);
      if (!stored) return defaultSettings;
      const parsed = JSON.parse(stored);
      const userProfile = {
        ...defaultSettings.userProfile,
        ...(parsed.userProfile || {}),
      };
      
      // Auto-fallback profile name from billedFrom if userProfile name is empty
      if (!userProfile.name && parsed.billedFrom?.name && parsed.billedFrom.name !== 'Employee Name') {
        userProfile.name = parsed.billedFrom.name;
        if (!userProfile.nickname) {
          userProfile.nickname = parsed.billedFrom.name.split(' ')[0];
        }
      }

      return {
        ...defaultSettings,
        ...parsed,
        userProfile,
        billedTo: { ...defaultSettings.billedTo, ...parsed.billedTo },
        billedFrom: { ...defaultSettings.billedFrom, ...parsed.billedFrom },
        budgets: parsed.budgets || [],
        fabActions: parsed.fabActions || defaultSettings.fabActions,
        homeWidgets: (() => {
          const current = Array.isArray(parsed.homeWidgets) ? parsed.homeWidgets : DEFAULT_HOME_WIDGETS;
          const existingIds = new Set(current.map((w: HomeWidgetConfig) => w.id));
          const missing = DEFAULT_HOME_WIDGETS.filter((w) => !existingIds.has(w.id));
          return [...current, ...missing];
        })(),
        navOrder: (() => {
          const currentOrder = parsed.navOrder || defaultSettings.navOrder;
          const missing = defaultSettings.navOrder.filter(t => !currentOrder.includes(t));
          return [...currentOrder, ...missing];
        })(),
      };
    } catch {
      return defaultSettings;
    }
  },

  save(settings: AppSettings): void {
    storageEngine.set(SETTINGS_KEY, JSON.stringify(settings));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('settings-updated'));
      
      // Trigger native OS widgets redraw
      import('@capacitor/core').then(({ Capacitor }) => {
        if (Capacitor.isNativePlatform()) {
          import('@/lib/financial-notifications').then(({ default: fn }) => {
            fn.updateWidgets().catch(err => console.error('Failed updating widgets:', err));
          });
        }
      });
    }
  },

  updateBudget(budget: BudgetGoal): void {
    const settings = this.get();
    const idx = settings.budgets.findIndex(b => b.category === budget.category);
    if (idx >= 0) settings.budgets[idx] = budget;
    else settings.budgets.push(budget);
    this.save(settings);
  },

  removeBudget(category: string): void {
    const settings = this.get();
    settings.budgets = settings.budgets.filter(b => b.category !== category);
    this.save(settings);
  }
};

// Legacy alias
export type { AppSettings as InvoiceSettings };
