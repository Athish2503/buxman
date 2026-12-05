import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { toast } from '@/lib/toast';
import { triggerBuxMilestone } from '@/lib/bux-milestone';

import { Expense, ExpenseStatus } from '@/types/expense';
import { storageService } from '@/lib/storage';
import { settingsService } from '@/lib/settings';
import { haptics } from '@/lib/haptics';
import { formatCurrency } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';
import { mileageService, fuelService } from '@/lib/modules-storage';
import { audio } from '@/lib/audio';
import {
  AppSpace,
  LifeModuleId,
  MoneySubTab,
  Tab,
  resolveLegacyTab,
} from '@/lib/nav-config';

import { Screen, useGlobalBackListener, useBackHandler } from '@/components/ui/m';
import { MobileDock } from '@/components/shell/MobileDock';
import { MoneySpace } from '@/components/shell/MoneySpace';
import { LifeSpace } from '@/components/shell/LifeSpace';
import { ExpenseForm } from '@/components/expense-form';
import { BiometricLock } from '@/components/biometric-lock';
import { SMSExpenseNudge } from '@/components/sms-expense-nudge';
import { PermissionGuard } from '@/components/permission-guard';
import { FloatingAddMenu } from '@/components/floating-add-menu';
import { PendingTransactionsModal } from '@/components/pending-transactions-modal';
import { SmsInboxScannerModal } from '@/components/sms-inbox-scanner-modal';
import { GlobalLiveWorkoutBar } from '@/components/gym/GlobalLiveWorkoutBar';
import { DashboardModule } from '@/components/dashboard/DashboardModule';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const SettingsPageModule = lazy(() =>
  import('@/components/settings-page').then((m) => ({ default: m.SettingsPage }))
);

const pageVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
};

const Index = ({ splashActive = false }: { splashActive?: boolean }) => {
  const reduceMotion = useReducedMotion();
  const [expenses, setExpenses] = useState(() => storageService.getExpenses());
  const [logs, setLogs] = useState(() => fuelService.getLogs());
  const [vehicles, setVehicles] = useState(() => mileageService.getVehicles());
  const [settings, setSettings] = useState(() => settingsService.get());

  const [activeSpace, setActiveSpace] = useState<AppSpace>('home');
  const [moneySubTab, setMoneySubTab] = useState<MoneySubTab>('expenses');
  const [activeLifeModule, setActiveLifeModule] = useState<LifeModuleId | null>(null);
  const [dockHiddenByScroll, setDockHiddenByScroll] = useState(false);

  const [isFabOpen, setIsFabOpen] = useState(false);
  const [autoOpenExpenseForm, setAutoOpenExpenseForm] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isSmsScanOpen, setIsSmsScanOpen] = useState(false);

  const { theme, toggle: toggleTheme } = useTheme();

  // Navigate using either legacy Tab IDs or new spaces
  const navigateToLegacyTab = useCallback((tab: Tab) => {
    haptics.selection();
    setDockHiddenByScroll(false);
    const resolved = resolveLegacyTab(tab);
    setActiveSpace(resolved.space);
    if (resolved.moneyTab) setMoneySubTab(resolved.moneyTab);
    setActiveLifeModule(resolved.lifeModule ?? null);
  }, []);

  // Android back button stack: sheets/full-screen modules pop via their own useBackHandler;
  // when at space root, return to Home first, then exit on Home.
  useBackHandler(activeSpace !== 'home', () => {
    setActiveSpace('home');
    setDockHiddenByScroll(false);
    return true;
  });

  useBackHandler(isSmsScanOpen, () => {
    setIsSmsScanOpen(false);
    return true;
  });

  useGlobalBackListener(() => {
    if (Capacitor.isNativePlatform()) {
      CapApp.exitApp().catch(() => {});
    }
  });

  useEffect(() => {
    audio.unlock();

    const handleSettingsUpdate = () => {
      setSettings(settingsService.get());
    };
    const handleExpensesUpdate = () => {
      setExpenses(storageService.getExpenses());
    };
    const handleDeepLink = (e: Event) => {
      const url = (e as CustomEvent).detail?.url || '';
      if (url.includes('add-expense')) {
        setAutoOpenExpenseForm(true);
        haptics.medium();
      }
    };
    const handleAppNavigate = (e: Event) => {
      const targetTab = (e as CustomEvent).detail;
      if (targetTab && typeof targetTab === 'string') {
        navigateToLegacyTab(targetTab as Tab);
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
  }, [navigateToLegacyTab]);

  const handleAddExpense = (expense: Expense) => {
    const isFirstExpense = expenses.length === 0;
    const updated = storageService.addExpense(expense);
    setExpenses(updated);
    toast.success('Expense added');
    haptics.success();
    if (isFirstExpense) {
      triggerBuxMilestone({
        type: 'first-expense',
        title: 'First expense logged!',
        subtitle: 'Bux is officially keeping count.',
      });
    }
  };

  const handleUpdateExpense = (expense: Expense) => {
    const updated = storageService.updateExpense(expense);
    setExpenses(updated);
    toast.success('Updated');
    haptics.success();
  };

  const handleDeleteExpense = (id: string) => {
    const exp = expenses.find((e) => e.id === id);
    if (exp) setExpenseToDelete(exp);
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

  const handleScrollDirection = useCallback((dir: 'up' | 'down') => {
    setDockHiddenByScroll(dir === 'down');
  }, []);

  const hideDock = dockHiddenByScroll || !!activeLifeModule || autoOpenExpenseForm;

  return (
    <BiometricLock enabled={!!settings.biometricLock} deferPrompt={splashActive}>
      <PermissionGuard>
        <GlobalLiveWorkoutBar
          dockHidden={hideDock}
          suppressed={activeLifeModule === 'gym'}
        />

        <div className="min-h-[100dvh] bg-background text-foreground max-w-[480px] mx-auto relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSpace}
              variants={pageVariants}
              initial={reduceMotion ? false : 'initial'}
              animate="animate"
              exit={reduceMotion ? undefined : 'exit'}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeSpace === 'home' && (
                <Screen onScrollDirection={handleScrollDirection}>
                  <SMSExpenseNudge onAdd={handleAddExpense} />
                  <DashboardModule
                    expenses={expenses}
                    onNavigate={navigateToLegacyTab}
                    onUpdateExpense={handleUpdateExpense}
                    onDeleteExpense={handleDeleteExpense}
                    onDeleteAll={handleDeleteAll}
                    onBatchDelete={handleBatchDelete}
                    onBatchStatus={handleBatchStatus}
                    settings={settings}
                  />
                </Screen>
              )}

              {activeSpace === 'money' && (
                <MoneySpace
                  activeSubTab={moneySubTab}
                  onSubTabChange={setMoneySubTab}
                  expenses={expenses}
                  onAddExpense={handleAddExpense}
                  onUpdateExpense={handleUpdateExpense}
                  onDeleteExpense={handleDeleteExpense}
                  onDeleteAll={handleDeleteAll}
                  onBatchDelete={handleBatchDelete}
                  onBatchStatus={handleBatchStatus}
                  onNavigate={navigateToLegacyTab}
                  onScrollDirection={handleScrollDirection}
                />
              )}

              {activeSpace === 'life' && (
                <LifeSpace
                  activeModule={activeLifeModule}
                  onSelectModule={setActiveLifeModule}
                  vehicles={vehicles}
                  logs={logs}
                  onAddExpense={handleAddExpense}
                  onRefreshGarage={() => {
                    setLogs(fuelService.getLogs());
                    setVehicles(mileageService.getVehicles());
                  }}
                  onScrollDirection={handleScrollDirection}
                />
              )}

              {activeSpace === 'you' && (
                <Screen title="You" onScrollDirection={handleScrollDirection}>
                  <Suspense
                    fallback={
                      <div className="py-20 flex justify-center">
                        <div className="h-6 w-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      </div>
                    }
                  >
                    <SettingsPageModule theme={theme} onThemeToggle={toggleTheme} />
                  </Suspense>
                </Screen>
              )}
            </motion.div>
          </AnimatePresence>

          <MobileDock
            activeSpace={activeSpace}
            onSelectSpace={(space) => {
              setDockHiddenByScroll(false);
              setActiveLifeModule(null);
              setActiveSpace(space);
            }}
            hidden={hideDock}
            dimmed={isFabOpen}
            fabSlot={
              <FloatingAddMenu
                onAddExpense={handleAddExpense}
                onFuelSuccess={() => setLogs(fuelService.getLogs())}
                onOpenChange={setIsFabOpen}
                onNavigate={navigateToLegacyTab}
              />
            }
          />

          {/* Delete Confirmation Dialog */}
          <AlertDialog
            open={!!expenseToDelete}
            onOpenChange={(open) => !open && setExpenseToDelete(null)}
          >
            <AlertDialogContent className="rounded-card border-border bg-surface-1 max-w-[90vw]">
              <AlertDialogHeader>
                <AlertDialogTitle className="type-title-m">
                  Delete &ldquo;{expenseToDelete?.vendor || 'Expense'}&rdquo;?
                </AlertDialogTitle>
                <AlertDialogDescription className="type-body text-muted-foreground">
                  Are you sure you want to remove this{' '}
                  {formatCurrency(expenseToDelete?.amount || 0)} expense? This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2">
                <AlertDialogCancel className="rounded-tile min-h-[48px]">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={confirmDeleteExpense}
                  className="rounded-tile min-h-[48px] bg-destructive hover:bg-destructive/90 text-destructive-foreground"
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
            onOpenChange={setAutoOpenExpenseForm}
            trigger={null}
          />
        </div>
      </PermissionGuard>
    </BiometricLock>
  );
};

export default Index;
