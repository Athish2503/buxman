import {
  Home,
  Wallet,
  Sparkles,
  User,
  Receipt,
  Briefcase,
  Users,
  BarChart3,
  Car,
  Plane,
  Utensils,
  Dumbbell,
  Clapperboard,
  Settings,
  ArrowDownLeft,
} from 'lucide-react';

/** Legacy 11-tab union preserved so existing modules & app-navigate events keep working */
export type Tab =
  | 'dashboard'
  | 'expenses'
  | 'income'
  | 'gym'
  | 'food'
  | 'reimbursements'
  | 'trips'
  | 'vehicle'
  | 'analytics'
  | 'settings'
  | 'splits'
  | 'media';

/** New 4-tab + center FAB space model */
export type AppSpace = 'home' | 'money' | 'life' | 'you';
export type MoneySubTab = 'expenses' | 'income' | 'claims' | 'splits' | 'charts';
export type LifeModuleId = 'vehicle' | 'trips' | 'food' | 'gym' | 'media';

export interface SpaceConfig {
  id: AppSpace;
  label: string;
  icon: any;
}

export const DOCK_SPACES: SpaceConfig[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'money', label: 'Money', icon: Wallet },
  { id: 'life', label: 'Life', icon: Sparkles },
  { id: 'you', label: 'You', icon: User },
];

export const MONEY_SUB_TABS: { id: MoneySubTab; label: string; icon: any }[] = [
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'income', label: 'Income', icon: ArrowDownLeft },
  { id: 'claims', label: 'Claims', icon: Briefcase },
  { id: 'splits', label: 'Splits', icon: Users },
  { id: 'charts', label: 'Charts', icon: BarChart3 },
];

export const LIFE_MODULES: {
  id: LifeModuleId;
  label: string;
  description: string;
  icon: any;
  color: string;
}[] = [
  { id: 'vehicle', label: 'Garage', description: 'Fuel & mileage', icon: Car, color: '#657FAD' },
  { id: 'trips', label: 'Trips', description: 'Itineraries & budgets', icon: Plane, color: '#479BCB' },
  { id: 'food', label: 'Dining', description: 'Restaurants & dishes', icon: Utensils, color: '#E9A13B' },
  { id: 'gym', label: 'Gym', description: 'Workouts & streak', icon: Dumbbell, color: '#5659E8' },
  { id: 'media', label: 'Watchlist', description: 'Movies, shows & books', icon: Clapperboard, color: '#9255D8' },
];

export const NAV_ITEMS_CONFIG: Record<Tab, { id: Tab; label: string; icon: any }> = {
  dashboard: { id: 'dashboard', label: 'Home', icon: Home },
  expenses: { id: 'expenses', label: 'Expenses', icon: Receipt },
  income: { id: 'income', label: 'Income', icon: ArrowDownLeft },
  gym: { id: 'gym', label: 'Gym', icon: Dumbbell },
  splits: { id: 'splits', label: 'Splits', icon: Users },
  media: { id: 'media', label: 'Watchlist', icon: Clapperboard },
  food: { id: 'food', label: 'Dining', icon: Utensils },
  reimbursements: { id: 'reimbursements', label: 'Claims', icon: Briefcase },
  trips: { id: 'trips', label: 'Trips', icon: Plane },
  vehicle: { id: 'vehicle', label: 'Garage', icon: Car },
  analytics: { id: 'analytics', label: 'Charts', icon: BarChart3 },
  settings: { id: 'settings', label: 'Settings', icon: Settings },
};

export function resolveLegacyTab(tab: Tab): {
  space: AppSpace;
  moneyTab?: MoneySubTab;
  lifeModule?: LifeModuleId;
} {
  switch (tab) {
    case 'dashboard':
      return { space: 'home' };
    case 'expenses':
      return { space: 'money', moneyTab: 'expenses' };
    case 'income':
      return { space: 'money', moneyTab: 'income' };
    case 'reimbursements':
      return { space: 'money', moneyTab: 'claims' };
    case 'splits':
      return { space: 'money', moneyTab: 'splits' };
    case 'analytics':
      return { space: 'money', moneyTab: 'charts' };
    case 'vehicle':
    case 'trips':
    case 'food':
    case 'gym':
    case 'media':
      return { space: 'life', lifeModule: tab };
    case 'settings':
      return { space: 'you' };
    default:
      return { space: 'home' };
  }
}
