export type ExpenseStatus = 'pending' | 'approved' | 'reimbursed' | 'rejected';

export type ExpenseCategory = string;

export interface Expense {
  id: string;
  date: string;
  vendor: string;
  category: ExpenseCategory;
  amount: number;
  currency: string;
  description: string;
  status: ExpenseStatus;
  isReimbursement: boolean;
  receiptImage?: string;
  tags?: string[];
  projectCode?: string;
  paidBy?: string; // Contact ID, or undefined/null for current user
  split?: import('./split').ExpenseSplit;
  tripId?: string;
  type?: 'debit' | 'credit';
  createdAt: string;
  updatedAt: string;
}

export interface ReimbursementReport {
  id: string;
  invoiceNo: string;
  title: string;
  date: string;
  expenseIds: string[];
  totalAmount: number;
  status: 'pending' | 'approved' | 'reimbursed';
  count: number;
  submittedAt?: string;
  approvedAt?: string;
  paidAt?: string;
  followUpDays?: number;
  followUpScheduledAt?: string;
}

export interface ExpenseSummary {
  total: number;
  pending: number;
  approved: number;
  reimbursed: number;
  rejected: number;
  count: number;
}

export interface BudgetGoal {
  category: ExpenseCategory;
  limit: number;
  period: 'monthly' | 'quarterly' | 'yearly';
}

export interface UserProfile {
  name: string;
  nickname?: string;
  avatarEmoji?: string;
  avatarIcon?: string;
  roleTagline?: string;
}

export interface AppSettings {
  userProfile?: UserProfile;
  billedTo: {
    name: string;
    line2: string;
    address?: string;
  };
  billedFrom: {
    name: string;
    line2: string;
    email: string;
    phone?: string;
  };
  currency: string;
  theme: 'dark' | 'light' | 'system';
  accentColor?: string;
  glassIntensity?: number;
  budgets: BudgetGoal[];
  biometricLock?: boolean;
  privacyScreen?: boolean;
  hapticsEnabled?: boolean;
  soundEnabled?: boolean;
  navOrder?: string[];
  upiId?: string;
  googleDriveClientId?: string;
  googleDriveBackupEnabled?: boolean;
  googleDriveLastBackup?: string;
  googleDriveLinkedEmail?: string;
  googleDriveEncryptionKey?: string;
  omdbApiKey?: string;
  fabActions?: string[];
  homeWidgets?: HomeWidgetConfig[];
}

export type HomeWidgetId =
  | 'hero'
  | 'safe_to_spend'
  | 'quick_stats'
  | 'balances'
  | 'categories'
  | 'savings'
  | 'activity'
  | 'life_glance';

export interface HomeWidgetConfig {
  id: HomeWidgetId;
  visible: boolean;
}