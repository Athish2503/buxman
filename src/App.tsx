import { Toaster as DynauraToaster } from "dynaura";
import "dynaura/styles-no-font.css";
import { Capacitor } from "@capacitor/core";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/useTheme";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import Diagnostics from "./pages/Diagnostics";
import AskBuxDevPage from "./pages/AskBuxDevPage";
import NotFound from "./pages/NotFound";
import { storageEngine } from "./lib/storage-engine";

import { SplashScreen } from "./components/brand/SplashScreen";
import { BuxMilestoneHost } from "./components/brand/BuxMilestone";
import { useTransactionListener } from "./hooks/useTransactionListener";
import { FinancialPermissionGuidance } from "./components/financial-permission-guidance";
import { permissions } from "./lib/permissions";
import { ThemeEngine } from "./components/ThemeEngine";
import { walletService } from "./lib/modules-storage";
import { Onboarding } from "./components/onboarding";
import { metaService } from "./lib/recurring";
import { googleDriveService } from "./lib/google-drive";

import { App as CapApp } from "@capacitor/app";

const queryClient = new QueryClient();

const App = () => {
  const { theme } = useTheme();
  const [isReady, setIsReady] = useState(false);
  const [themeApplied, setThemeApplied] = useState(false);
  const [splashReplayKey, setSplashReplayKey] = useState(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('replaySplash') === '1') return 1;
    }
    return 0;
  });
  const [showSplash, setShowSplash] = useState(true);
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [permissionsNeeded, setPermissionsNeeded] = useState(false);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  useTransactionListener();

  useEffect(() => {
    // Listen for native deep links / OAuth redirects
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appUrlOpen', (data) => {
        if (data.url && (data.url.includes('code=') || data.url.includes('access_token=') || data.url.includes('error='))) {
          googleDriveService.handleRedirectCallback(data.url);
        }
      });
    }

    const initApp = async () => {
      try {
        await storageEngine.init();
        // Intercept and handle Google Drive redirect token callback
        googleDriveService.handleRedirectCallback();

        // Sync wallet reminders
        walletService.syncReminders();

        const onboarded = metaService.get().onboardingDone;
        setOnboardingDone(onboarded);

        if (onboarded && Capacitor.isNativePlatform()) {
          const status = await permissions.checkStatus();
          if (!status.financialNotifications || !status.overlay) {
            setPermissionsNeeded(true);
          }
        }
      } catch (err) {
        console.error('[App Init] Error during initialization:', err);
      } finally {
        setIsReady(true);
      }
    };

    initApp();
  }, []);

  // Mark theme as applied once storage has hydrated and theme state has settled
  useEffect(() => {
    if (isReady) {
      setThemeApplied(true);
    }
  }, [isReady, theme]);

  // Dev-only splash replay trigger
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const handleDevReplay = () => {
      setSplashReplayKey((k) => k + 1);
      setShowSplash(true);
    };
    window.addEventListener('dev-replay-splash', handleDevReplay);
    return () => window.removeEventListener('dev-replay-splash', handleDevReplay);
  }, []);

  const splashReady = isReady && themeApplied;

  const renderAppContent = () => {
    // If splash hit the 6s cap before storage finished on a very slow device, show minimal spinner
    if (!isReady) {
      if (showSplash) return null;
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border flex items-center justify-center">
              <img src="/logo.png" alt="Buxman" className="h-6 w-6 object-contain" />
            </div>
            <div className="w-28 h-[2px] bg-surface-2 rounded-full overflow-hidden">
              <div className="h-full w-1/2 bg-primary rounded-full animate-pulse" />
            </div>
          </div>
        </div>
      );
    }

    // Show revamped onboarding if not complete
    if (!onboardingDone) {
      return <Onboarding onComplete={() => setOnboardingDone(true)} />;
    }

    if (permissionsNeeded) {
      return <FinancialPermissionGuidance onComplete={() => setPermissionsNeeded(false)} />;
    }

    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ThemeEngine />
        <BuxMilestoneHost />
          <DynauraToaster
            position="top"
            offset={14}
            swipe="edge"
            timer={true}
            haptics={true}
            theme={
              theme === 'dark'
                ? {
                    background: '#1C1C28',
                    foreground: '#F4F4FA',
                    muted: '#B0B0BF',
                    ring: '#343443',
                    button: '#6869ED',
                    success: '#3CB878',
                    error: '#E36D6D',
                    warning: '#E8AE4E',
                    info: '#6869ED',
                    loading: '#8585F5',
                    live: '#3CB878',
                  }
                : {
                    background: '#24242D',
                    foreground: '#FFFFFF',
                    muted: '#C8C8D4',
                    ring: '#343443',
                    button: '#5659E8',
                    success: '#36A66B',
                    error: '#DC6666',
                    warning: '#E3A440',
                    info: '#8585F5',
                    loading: '#8585F5',
                    live: '#36A66B',
                  }
            }
          />
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/" element={<Index splashActive={showSplash} />} />
              <Route path="/diagnostics" element={<Diagnostics />} />
              <Route path="/ask-bux-dev" element={<AskBuxDevPage />} />
              <Route path="/dashboard" element={<Navigate to="/" replace />} />
              <Route path="/expenses" element={<Navigate to="/" replace />} />
              <Route path="/settings" element={<Navigate to="/" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    );
  };

  return (
    <>
      {renderAppContent()}
      {showSplash && (
        <SplashScreen
          key={splashReplayKey}
          ready={splashReady}
          forceReplay={splashReplayKey > 0}
          onDone={handleSplashDone}
        />
      )}
    </>
  );
};

export default App;
