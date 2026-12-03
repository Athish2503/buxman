import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard, Receipt, BarChart3, Settings,
  Car, Briefcase, Utensils, Plane, Terminal,
  PanelLeftClose, PanelLeftOpen, Sun, Moon, RotateCcw
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';

import { Expense, ExpenseStatus } from '@/types/expense';
import { storageService } from '@/lib/storage';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';
import { mileageService, fuelService } from '@/lib/modules-storage';
import { audio } from '@/lib/audio';
import { permissions } from '@/lib/permissions';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

import { ExpenseForm } from '@/components/expense-form';
import { SettingsPage } from '@/components/settings-page';
import { BiometricLock } from '@/components/biometric-lock';
import { SMSExpenseNudge } from '@/components/sms-expense-nudge';
import { PermissionGuard } from '@/components/permission-guard';
import { FloatingAddMenu } from '@/components/floating-add-menu';
import { PendingTransactionsModal } from '@/components/pending-transactions-modal';
import { SmsInboxScannerModal } from '@/components/sms-inbox-scanner-modal';
import { DiningDashboard } from '@/components/food';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatCurrency } from '@/lib/utils';

import { DashboardModule } from '@/components/dashboard/DashboardModule';
const ExpensesModule = lazy(() => import('@/components/dashboard/ExpensesModule').then(m => ({ default: m.ExpensesModule })));
const ReimbursementsModule = lazy(() => import('@/components/dashboard/ReimbursementsModule').then(m => ({ default: m.ReimbursementsModule })));
const GarageModule = lazy(() => import('@/components/dashboard/GarageModule').then(m => ({ default: m.GarageModule })));
const AnalyticsModule = lazy(() => import('@/components/dashboard/AnalyticsModule').then(m => ({ default: m.AnalyticsModule })));
const TripsModule = lazy(() => import('@/components/dashboard/TripsModule').then(m => ({ default: m.TripsModule })));
const SplitsModule = lazy(() => import('@/components/dashboard/SplitsModule').then(m => ({ default: m.SplitsModule })));
const GymDashboard = lazy(() => import('@/components/gym/GymDashboard').then(m => ({ default: m.GymDashboard })));
import { GlobalLiveWorkoutBar } from '@/components/gym/GlobalLiveWorkoutBar';
const MediaDashboard = lazy(() => import('@/components/media/MediaDashboard').then(m => ({ default: m.MediaDashboard })));
const SettingsPageModule = lazy(() => import('@/components/settings-page').then(m => ({ default: m.SettingsPage })));
import { Tab, NAV_ITEMS_CONFIG } from '@/lib/nav-config';


// Page transition variants (fast, crisp, no blur)
const pageVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0 },
};

const Index = () => {
  const [expenses, setExpenses]     = useState(() => storageService.getExpenses());
  const [logs, setLogs]             = useState(() => fuelService.getLogs());
  const [vehicles, setVehicles]     = useState(() => mileageService.getVehicles());
  const [isFabOpen, setIsFabOpen]   = useState(false);
  const [activeTab, setActiveTab]   = useState<Tab>('dashboard');
  const [autoOpenExpenseForm, setAutoOpenExpenseForm] = useState(false);
  const { theme, toggle: toggleTheme } = useTheme();
  const [navOrder, setNavOrder] = useState<Tab[]>(() => {
    const settings = settingsService.get();
    const defaultOrder: Tab[] = ['dashboard', 'expenses', 'gym', 'splits', 'media', 'food', 'reimbursements', 'trips', 'vehicle', 'analytics', 'settings'];
    const currentOrder = (settings.navOrder as Tab[]) || defaultOrder;
    const allKeys = Object.keys(NAV_ITEMS_CONFIG) as Tab[];
    const valid = currentOrder.filter(t => allKeys.includes(t));
    const missing = allKeys.filter(t => !valid.includes(t));
    return [...valid, ...missing];
  });
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isSmsScanOpen, setIsSmsScanOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('buxman_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('buxman_sidebar_collapsed', String(next)); } catch {}
      return next;
    });
  };

  useEffect(() => {
    audio.unlock();
    
    const handleSettingsUpdate = () => {
      const settings = settingsService.get();
      if (settings.navOrder) {
        const currentOrder = settings.navOrder as Tab[];
        const allKeys = Object.keys(NAV_ITEMS_CONFIG) as Tab[];
        const valid = currentOrder.filter(t => allKeys.includes(t));
        const missing = allKeys.filter(t => !valid.includes(t));
        setNavOrder([...valid, ...missing]);
      }
    };
    const handleExpensesUpdate = () => {
      setExpenses(storageService.getExpenses());
    };

    // Auto-open expense form when launched via widget/deep-link
    const handleDeepLink = (e: Event) => {
      const url = (e as CustomEvent).detail?.url || '';
      if (url.includes('add-expense')) {
        setAutoOpenExpenseForm(true);
        haptics.medium();
      }
    };

    // Handle dynamic navigation events
    const handleAppNavigate = (e: Event) => {
      const targetTab = (e as CustomEvent).detail;
      if (targetTab && typeof targetTab === 'string') {
        setActiveTab(targetTab as Tab);
        haptics.selection();
      }
    };

    const handleTriggerSmsScan = () => {
      setIsSmsScanOpen(true);
      haptics.medium();
    };

    window.addEventListener('settings-updated', handleSettingsUpdate);
    window.addEventListener('expenses-updated', handleExpensesUpdate);
    window.addEventListener('app-deep-link', handleDeepLink);
    window.addEventListener('app-navigate', handleAppNavigate);
    window.addEventListener('trigger-sms-scan', handleTriggerSmsScan);

    // Android hardware back button: return to Home tab from secondary tabs
    let backHandle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('backButton', () => {
        setActiveTab(prev => (prev !== 'dashboard' ? 'dashboard' : prev));
      }).then(h => { backHandle = h; }).catch(() => {});
    }

    return () => {
      backHandle?.remove().catch(() => {});
      window.removeEventListener('settings-updated', handleSettingsUpdate);
      window.removeEventListener('expenses-updated', handleExpensesUpdate);
      window.removeEventListener('app-deep-link', handleDeepLink);
      window.removeEventListener('app-navigate', handleAppNavigate);
      window.removeEventListener('trigger-sms-scan', handleTriggerSmsScan);
    };
  }, []);

  const routerNavigate = useNavigate();
  const [tapCount, setTapCount] = useState(0);
  const tapTimer = useRef<any>(null);

  const handleLogoTap = () => {
    setTapCount(prev => prev + 1);
    if (tapTimer.current) clearTimeout(tapTimer.current);
    
    if (tapCount + 1 >= 3) {
      haptics.success();
      routerNavigate('/diagnostics');
      setTapCount(0);
    } else {
      tapTimer.current = setTimeout(() => setTapCount(0), 1000);
    }
  };

  const navigate = (tab: Tab | 'diagnostics') => {
    haptics.selection();
    if (tab === 'diagnostics') {
      routerNavigate('/diagnostics');
      return;
    }
    setActiveTab(tab as Tab);
  };

  const handleAddExpense = (expense: Expense) => {
    const updated = storageService.addExpense(expense);
    setExpenses(updated);
    toast.success('Expense added');
    haptics.success();
  };
  const handleUpdateExpense = (expense: Expense) => {
    const updated = storageService.updateExpense(expense);
    setExpenses(updated);
    toast.success('Updated');
    haptics.success();
  };
  const handleDeleteExpense = (id: string) => {
    const exp = expenses.find(e => e.id === id);
    if (exp) {
      setExpenseToDelete(exp);
    }
  };

  const confirmDeleteExpense = () => {
    if (!expenseToDelete) return;
    const updated = storageService.deleteExpense(expenseToDelete.id);
    setExpenses(updated);
    setExpenseToDelete(null);
    toast.success('Deleted');
    haptics.medium();
  };
  const handleDeleteAll = () => {
    storageService.saveExpenses([]);
    setExpenses([]);
    toast.success('All cleared');
    haptics.medium();
  };
  const handleBatchDelete = (ids: string[]) => {
    const updated = storageService.batchDeleteExpenses(ids);
    setExpenses(updated);
    toast.success(`${ids.length} deleted`);
    haptics.medium();
  };
  const handleBatchStatus = (ids: string[], status: ExpenseStatus) => {
    const updated = storageService.batchUpdateStatus(ids, status);
    setExpenses(updated);
    toast.success(`Marked ${status}`);
    haptics.success();
  };

  const settings = settingsService.get();

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardModule
            expenses={expenses}
            onNavigate={setActiveTab}
            onUpdateExpense={handleUpdateExpense}
            onDeleteExpense={handleDeleteExpense}
            onDeleteAll={handleDeleteAll}
            onBatchDelete={handleBatchDelete}
            onBatchStatus={handleBatchStatus}
            settings={settings}
          />
        );
      case 'expenses':
        return (
          <ExpensesModule
            expenses={expenses}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onDeleteExpense={handleDeleteExpense}
            onDeleteAll={handleDeleteAll}
            onBatchDelete={handleBatchDelete}
            onBatchStatus={handleBatchStatus}
          />
        );
      case 'gym':
        return <GymDashboard />;
      case 'food':          return <DiningDashboard />;
      case 'reimbursements':
        return (
          <ReimbursementsModule
            expenses={expenses}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onDeleteExpense={handleDeleteExpense}
            onDeleteAll={handleDeleteAll}
            onBatchDelete={handleBatchDelete}
            onBatchStatus={handleBatchStatus}
          />
        );
      case 'trips':    return <TripsModule />;
      case 'splits':   return <SplitsModule />;
      case 'media':    return <MediaDashboard />;
      case 'vehicle':
        return (
          <GarageModule
            vehicles={vehicles}
            logs={logs}
            onAddExpense={handleAddExpense}
            onRefresh={() => {
              setLogs(fuelService.getLogs());
              setVehicles(mileageService.getVehicles());
            }}
          />
        );
      case 'analytics': return <AnalyticsModule expenses={expenses} onNavigate={setActiveTab} />;
      case 'settings':  return <SettingsPageModule theme={theme} onThemeToggle={toggleTheme} />;
      default:          return null;
    }
  };

  const navItems = navOrder.map(id => NAV_ITEMS_CONFIG[id]).filter(Boolean);
  const leftNav = navItems.slice(0, 2);
  const rightNav = navItems.slice(2, 4);
  const moreNav = [...navItems.slice(4)];

  return (
    <BiometricLock enabled={!!settings.biometricLock}>
      <PermissionGuard>
        <SMSExpenseNudge onAdd={handleAddExpense} />
        <GlobalLiveWorkoutBar />

        <div className="min-h-dvh bg-background">

          {/* ── Desktop Sidebar ── */}
          <aside
            className={cn(
              'hidden sm:flex fixed left-0 top-0 bottom-0 flex-col bg-sidebar border-r border-sidebar-border z-30 transition-[width] duration-200 ease-smooth',
              sidebarCollapsed ? 'w-[72px]' : 'w-64'
            )}
          >
            <div className={cn(
              'h-16 flex items-center border-b border-sidebar-border',
              sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
            )}>
              <div
                className="flex items-center gap-3 cursor-pointer select-none min-w-0"
                onClick={handleLogoTap}
                title={sidebarCollapsed ? 'Buxman' : undefined}
              >
                <div className="h-9 w-9 rounded-[12px] bg-card border border-border flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                  <img src="/logo.png" alt="Buxman" className="h-6 w-6 object-contain" />
                </div>
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <h1 className="font-display text-sm font-semibold tracking-tight text-foreground leading-none">Buxman</h1>
                    <p className="text-[11px] text-muted-foreground mt-1 leading-none">Personal OS</p>
                  </div>
                )}
              </div>
              {!sidebarCollapsed && (
                <button
                  onClick={toggleSidebar}
                  className="h-7 w-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors duration-150"
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} />
                </button>
              )}
            </div>

            <nav className="flex-1 p-3 overflow-y-auto space-y-5 no-scrollbar">
              {sidebarCollapsed && (
                <div className="flex justify-center pb-1">
                  <button
                    onClick={toggleSidebar}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors duration-150"
                    aria-label="Expand sidebar"
                    title="Expand sidebar"
                  >
                    <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>
              )}
              {[
                {
                  title: 'Finance',
                  ids: ['dashboard', 'expenses', 'reimbursements', 'splits', 'analytics'] as Tab[],
                },
                {
                  title: 'Personal OS',
                  ids: ['vehicle', 'trips', 'food', 'gym', 'media'] as Tab[],
                },
                {
                  title: 'System',
                  ids: ['settings'] as Tab[],
                },
              ].map(group => {
                const groupItems = navItems.filter(item => group.ids.includes(item.id));
                if (groupItems.length === 0) return null;
                return (
                  <div key={group.title} className="space-y-1">
                    {!sidebarCollapsed && (
                      <p className="px-3 pb-1 text-[11px] font-semibold text-subtle-foreground">
                        {group.title}
                      </p>
                    )}
                    {groupItems.map(item => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => navigate(item.id)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={cn(
                            'relative w-full h-10 flex items-center rounded-[12px] text-sm font-medium transition-[color,background-color,border-color] duration-[150ms] press-scale',
                            sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3',
                            active
                              ? 'bg-selected text-primary font-semibold'
                              : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                          )}
                        >
                          {active && !sidebarCollapsed && (
                            <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-primary transition-opacity duration-[180ms]" />
                          )}
                          <Icon
                            className={cn('h-4 w-4 shrink-0 transition-colors duration-150', active ? 'text-primary' : 'text-muted-foreground')}
                            strokeWidth={active ? 2 : 1.7}
                          />
                          {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>

            <div className={cn('p-3 border-t border-sidebar-border flex items-center gap-2', sidebarCollapsed && 'flex-col')}>
              <div className={cn('flex-1 min-w-0', sidebarCollapsed && 'w-full')}>
                <ExpenseForm onSubmit={handleAddExpense} />
              </div>
              <button
                onClick={() => { haptics.selection(); toggleTheme(); }}
                className="h-9 w-9 shrink-0 rounded-[10px] border border-border bg-surface-1 hover:bg-surface-2 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors duration-150 press-scale"
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
            </div>
          </aside>

          {/* ── Main Content ── */}
          <div className={cn('transition-[margin] duration-200 ease-smooth', sidebarCollapsed ? 'sm:ml-[72px]' : 'sm:ml-64')}>
            <main className="px-4 sm:px-8 py-6 sm:py-8 pb-nav sm:pb-12 max-w-[1440px] mx-auto min-h-dvh">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  variants={pageVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Suspense fallback={
                    <div className="py-24 flex justify-center">
                      <div className="h-6 w-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                    </div>
                  }>
                    {renderActiveTab()}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          {/* ── Mobile Bottom Nav — Liquid Glass Dock ── */}
          <div
            className="sm:hidden fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
            style={{
              bottom: 'max(14px, env(safe-area-inset-bottom, 14px))',
            }}
          >
            <motion.nav
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              aria-label="Mobile navigation"
              className="w-full max-w-[420px] pointer-events-auto"
            >
              <div
                className={cn(
                  'mobile-nav-bar relative h-[70px] flex items-center px-2 sm:px-3 transition-opacity duration-150',
                  isFabOpen && 'opacity-30 pointer-events-none'
                )}
              >
                {/* Left Nav Items */}
                {leftNav.map(item => (
                  <NavItem
                    key={item.id}
                    item={item}
                    active={activeTab === item.id}
                    onClick={() => navigate(item.id)}
                  />
                ))}

                {/* FAB Center Slot */}
                <div className="flex-1 flex justify-center items-center">
                  <FloatingAddMenu
                    onAddExpense={handleAddExpense}
                    onFuelSuccess={() => setLogs(fuelService.getLogs())}
                    onOpenChange={setIsFabOpen}
                    onNavigate={navigate}
                  />
                </div>

                {/* Right Nav Items */}
                {rightNav.map(item => (
                  <NavItem
                    key={item.id}
                    item={item}
                    active={activeTab === item.id}
                    onClick={() => navigate(item.id)}
                  />
                ))}

                {/* More overflow — swipe hint if needed */}
                <MoreNavButton
                  items={moreNav}
                  activeTab={activeTab}
                  onNavigate={navigate}
                  theme={theme}
                  onToggleTheme={toggleTheme}
                  onSmsSync={() => setIsSmsScanOpen(true)}
                />
              </div>
            </motion.nav>
          </div>

          {/* Delete Confirmation Dialog */}
          <AlertDialog open={!!expenseToDelete} onOpenChange={(open) => !open && setExpenseToDelete(null)}>
            <AlertDialogContent className="rounded-2xl border-border bg-card max-w-[90vw] sm:max-w-md">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-lg font-medium">
                  Delete "{expenseToDelete?.vendor || 'Expense'}"?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  Are you sure you want to remove this {formatCurrency(expenseToDelete?.amount || 0)} expense? This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2">
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction 
                  onClick={confirmDeleteExpense}
                  className="rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Real-time Native Engine Pending Capture Modal */}
          <PendingTransactionsModal onAddExpense={handleAddExpense} />

          {/* Historical SMS Inbox Scanner Modal */}
          <SmsInboxScannerModal
            isOpen={isSmsScanOpen}
            onClose={() => setIsSmsScanOpen(false)}
          />

          {/* Widget / Deep-Link: Auto-open Expense Form */}
          <ExpenseForm
            onSubmit={handleAddExpense}
            open={autoOpenExpenseForm}
            onOpenChange={(open) => {
              setAutoOpenExpenseForm(open);
            }}
            trigger={null}
          />
        </div>
      </PermissionGuard>
    </BiometricLock>
  );
};

/* ── Nav Item Component ── */
function NavItem({
  item, active, onClick
}: { item: { id: Tab; label: string; icon: any }; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  const reduceMotion = useReducedMotion();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 flex flex-col items-center justify-center gap-1 h-[54px] rounded-[18px] relative transition-transform duration-100 active:scale-[0.95] cursor-pointer"
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
    >
      {active && (
        <motion.span
          layoutId="liquid-dock-active-pill"
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
          }
          className="absolute inset-0.5 rounded-[16px] bg-[#5659E8]/[0.10] dark:bg-white/[0.11] border border-[#5659E8]/[0.14] dark:border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
        />
      )}
      {active && (
        <span className="absolute top-1 left-1/2 -translate-x-1/2 w-5 h-[2.5px] bg-[#5659E8] dark:bg-[#A5A2F7] rounded-full z-10" />
      )}
      <Icon
        className={cn(
          'relative z-10 h-[18px] w-[18px] transition-colors duration-200',
          active
            ? 'text-[#5659E8] dark:text-[#A5A2F7]'
            : 'text-[#858591] dark:text-white/65'
        )}
        strokeWidth={active ? 1.9 : 1.6}
      />
      <span
        className={cn(
          'relative z-10 text-[11px] font-medium leading-none transition-colors duration-200',
          active
            ? 'text-[#5659E8] dark:text-white'
            : 'text-[#777783] dark:text-white/65'
        )}
      >
        {item.label}
      </span>
    </button>
  );
}

/* ── More Nav (overflow drawer button) ── */
function MoreNavButton({
  items, activeTab, onNavigate, theme, onToggleTheme, onSmsSync
}: {
  items: { id: Tab | 'diagnostics'; label: string; icon: any }[];
  activeTab: Tab;
  onNavigate: (t: Tab | 'diagnostics') => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSmsSync: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const hasActive = items.some(i => i.id === activeTab);
  const isHighlighted = open || hasActive;

  return (
    <>
      <button
        type="button"
        onClick={() => { haptics.selection(); setOpen(o => !o); }}
        className="flex-1 flex flex-col items-center justify-center gap-1 h-[54px] rounded-[18px] relative transition-transform duration-100 active:scale-[0.95] cursor-pointer"
        aria-label="More"
      >
        {isHighlighted && (
          <motion.span
            layoutId={hasActive ? 'liquid-dock-active-pill' : undefined}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
            }
            className="absolute inset-0.5 rounded-[16px] bg-[#5659E8]/[0.10] dark:bg-white/[0.11] border border-[#5659E8]/[0.14] dark:border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
          />
        )}
        {isHighlighted && (
          <span className="absolute top-1 left-1/2 -translate-x-1/2 w-5 h-[2.5px] bg-[#5659E8] dark:bg-[#A5A2F7] rounded-full z-10" />
        )}
        <div className="relative z-10 flex flex-col items-center justify-center gap-[3px] h-[18px] w-[18px]">
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className={cn(
                'block h-[1.5px] w-3.5 rounded-full transition-colors duration-200',
                isHighlighted
                  ? 'bg-[#5659E8] dark:bg-[#A5A2F7]'
                  : 'bg-[#858591] dark:bg-white/65'
              )}
            />
          ))}
        </div>
        <span
          className={cn(
            'relative z-10 text-[11px] font-medium leading-none transition-colors duration-200',
            isHighlighted
              ? 'text-[#5659E8] dark:text-white'
              : 'text-[#777783] dark:text-white/65'
          )}
        >
          More
        </span>
      </button>

      {/* More Menu Sheet */}
      {typeof document !== 'undefined' && ReactDOM.createPortal(
        <AnimatePresence>
          {open && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[9999] bg-black/60"
                onClick={() => setOpen(false)}
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.8 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 80 || info.velocity.y > 400) {
                    haptics.selection();
                    setOpen(false);
                  }
                }}
                className="fixed bottom-0 left-0 right-0 z-[10000] bg-card border-t border-border rounded-t-3xl p-5 pb-8 safe-area-bottom cursor-grab active:cursor-grabbing"
              >
                <div className="w-9 h-1 bg-border-strong rounded-full mx-auto mb-4" />
                <div className="flex items-center justify-between gap-2 mb-4 px-1">
                  <span className="text-xs font-semibold text-muted-foreground">More modules</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => { haptics.selection(); setOpen(false); onSmsSync(); }}
                      className="h-8 px-3 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-primary" />
                      <span>Sync SMS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { haptics.selection(); onToggleTheme(); }}
                      className="h-8 w-8 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border flex items-center justify-center text-foreground transition-colors"
                      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                    >
                      {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {items.map(item => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => { onNavigate(item.id); setOpen(false); }}
                        className={cn(
                          'flex flex-col items-center gap-2 p-3 rounded-[16px] border transition-colors duration-150 press-scale',
                          active
                            ? 'bg-selected border-primary/30 text-primary'
                            : 'bg-surface-2/60 border-transparent hover:bg-surface-2 text-muted-foreground'
                        )}
                      >
                        <Icon className={cn('h-[18px] w-[18px]', active ? 'text-primary' : 'text-muted-foreground')} strokeWidth={1.6} />
                        <span className={cn('text-xs font-medium', active ? 'text-foreground' : 'text-muted-foreground')}>
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

export default Index;
