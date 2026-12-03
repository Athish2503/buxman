import { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Receipt, BarChart3, Settings,
  Car, Briefcase, Utensils, Plane, Terminal
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { Expense, ExpenseStatus } from '@/types/expense';
import { storageService } from '@/lib/storage';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';
import { mileageService, fuelService } from '@/lib/modules-storage';
import { audio } from '@/lib/audio';
import { permissions } from '@/lib/permissions';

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

import {
  DashboardModule,
  ExpensesModule,
  ReimbursementsModule,
  GarageModule,
  AnalyticsModule,
  TripsModule,
  SplitsModule,
} from '@/components/dashboard';
import { GymDashboard } from '@/components/gym/GymDashboard';
import { GlobalLiveWorkoutBar } from '@/components/gym/GlobalLiveWorkoutBar';
import { MediaDashboard } from '@/components/media/MediaDashboard';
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
    // Ensure 'gym' is positioned in main nav items
    const filtered: Tab[] = currentOrder.filter(t => t !== 'gym');
    filtered.splice(2, 0, 'gym');
    const allKeys = Object.keys(NAV_ITEMS_CONFIG) as Tab[];
    const missing = allKeys.filter(t => !filtered.includes(t));
    return [...filtered, ...missing];
  });
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isSmsScanOpen, setIsSmsScanOpen] = useState(false);

  useEffect(() => {
    audio.unlock();
    
    const handleSettingsUpdate = () => {
      const settings = settingsService.get();
      if (settings.navOrder) {
        const currentOrder = settings.navOrder as Tab[];
        const filtered: Tab[] = currentOrder.filter(t => t !== 'gym');
        filtered.splice(2, 0, 'gym');
        const allKeys = Object.keys(NAV_ITEMS_CONFIG) as Tab[];
        const missing = allKeys.filter(t => !filtered.includes(t));
        setNavOrder([...filtered, ...missing]);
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
    return () => {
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
      case 'settings':  return <SettingsPage theme={theme} onThemeToggle={toggleTheme} />;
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
          <aside className="hidden sm:flex fixed left-0 top-0 bottom-0 w-64 flex-col bg-sidebar border-r border-sidebar-border z-30">
            <div className="px-4 h-16 flex items-center border-b border-sidebar-border">
              <div className="flex items-center gap-3 cursor-pointer select-none" onClick={handleLogoTap}>
                <div className="h-8 w-8 rounded-lg bg-surface-2 border border-border flex items-center justify-center shrink-0 overflow-hidden">
                  <img src="/logo.png" alt="Buxman" className="h-5 w-5 object-contain" />
                </div>
                <div>
                  <h1 className="text-sm font-semibold tracking-tight text-foreground leading-none">Buxman</h1>
                  <p className="text-xs text-muted-foreground mt-1 leading-none">Personal ledger</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 p-3 overflow-y-auto space-y-5">
              {[
                {
                  title: 'Finance',
                  ids: ['dashboard', 'expenses', 'reimbursements', 'splits', 'analytics'] as Tab[],
                },
                {
                  title: 'Tracking',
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
                    <p className="px-3 pb-1 text-xs font-medium text-muted-foreground/70">
                      {group.title}
                    </p>
                    {groupItems.map(item => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => navigate(item.id)}
                          className={cn(
                            'w-full h-9 flex items-center gap-2.5 px-3 rounded-lg text-sm font-medium transition-colors duration-150',
                            active
                              ? 'bg-surface-2 text-foreground'
                              : 'text-muted-foreground hover:bg-surface-2/60 hover:text-foreground'
                          )}
                        >
                          <Icon
                            className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')}
                            strokeWidth={1.6}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>

            <div className="p-3 border-t border-sidebar-border">
              <ExpenseForm onSubmit={handleAddExpense} />
            </div>
          </aside>

          {/* ── Main Content ── */}
          <div className="sm:ml-64">
            <main className="px-4 sm:px-8 py-6 sm:py-8 pb-nav sm:pb-12 max-w-6xl mx-auto min-h-dvh">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  variants={pageVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  {renderActiveTab()}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          {/* ── Mobile Bottom Nav ── */}
          <nav
            className="sm:hidden fixed z-40"
            style={{
              bottom: 'max(16px, env(safe-area-inset-bottom, 16px))',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'calc(100vw - 24px)',
              maxWidth: '420px',
            }}
          >
            <div
              className={cn(
                'mobile-nav-bar relative h-16 flex items-center px-1 transition-opacity duration-150',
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
              />
            </div>
          </nav>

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
  return (
    <button
      onClick={onClick}
      className="flex-1 flex flex-col items-center justify-center gap-1 h-full relative transition-colors duration-150 press-scale"
      aria-label={item.label}
    >
      {active && (
        <span className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-[2px] bg-primary rounded-full" />
      )}
      <Icon
        className={cn(
          'h-[18px] w-[18px] transition-colors duration-150',
          active ? 'text-primary' : 'text-muted-foreground'
        )}
        strokeWidth={1.6}
      />
      <span className={cn(
        'text-[11px] font-medium leading-none transition-colors duration-150',
        active ? 'text-foreground' : 'text-muted-foreground'
      )}>
        {item.label}
      </span>
    </button>
  );
}

/* ── More Nav (overflow drawer button) ── */
function MoreNavButton({
  items, activeTab, onNavigate
}: { items: { id: Tab | 'diagnostics'; label: string; icon: any }[]; activeTab: Tab; onNavigate: (t: Tab | 'diagnostics') => void }) {
  const [open, setOpen] = useState(false);
  const hasActive = items.some(i => i.id === activeTab);

  return (
    <>
      <button
        onClick={() => { haptics.selection(); setOpen(o => !o); }}
        className="flex-1 flex flex-col items-center justify-center gap-1 h-full relative press-scale"
        aria-label="More"
      >
        {hasActive && (
          <span className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-[2px] bg-primary rounded-full" />
        )}
        <div className="flex flex-col items-center justify-center gap-[3px] h-[18px] w-[18px]">
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className={cn(
                'block h-[1.5px] w-3.5 rounded-full transition-colors duration-150',
                (open || hasActive) ? 'bg-primary' : 'bg-muted-foreground'
              )}
            />
          ))}
        </div>
        <span className={cn(
          'text-[11px] font-medium leading-none transition-colors duration-150',
          (open || hasActive) ? 'text-foreground' : 'text-muted-foreground'
        )}>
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
                className="fixed bottom-0 left-0 right-0 z-[10000] bg-card border-t border-border rounded-t-2xl p-5 pb-8 cursor-grab active:cursor-grabbing"
              >
                <div className="w-9 h-1 bg-border rounded-full mx-auto mb-5" />
                <div className="grid grid-cols-4 gap-2">
                  {items.map(item => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => { onNavigate(item.id); setOpen(false); }}
                        className={cn(
                          'flex flex-col items-center gap-2 p-3 rounded-xl border transition-colors duration-150 press-scale',
                          active
                            ? 'bg-surface-2 border-primary/40 text-foreground'
                            : 'bg-surface-2/50 border-transparent hover:bg-surface-2 text-muted-foreground'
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
