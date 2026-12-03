import { Toaster } from "@/components/ui/toaster";
import { Capacitor } from "@capacitor/core";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import Diagnostics from "./pages/Diagnostics";
import NotFound from "./pages/NotFound";
import { storageEngine } from "./lib/storage-engine";

import { SplashScreen } from "./components/splash-screen";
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
  const [isReady, setIsReady]   = useState(false);
  const [showSplash, setShowSplash] = useState(true); // always show splash on mount
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [permissionsNeeded, setPermissionsNeeded] = useState(false);

  useTransactionListener();

  useEffect(() => {
    // Listen for native deep links / OAuth redirects
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appUrlOpen', (data) => {
        if (data.url && (data.url.includes('access_token=') || data.url.includes('error='))) {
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

  // Splash screen — always shown on fresh mount, disappears after ~2s
  if (showSplash) {
    return (
      <SplashScreen
        onComplete={() => setShowSplash(false)}
      />
    );
  }

  // By the time splash completes (~2.5s), storage should be ready.
  // If not (very slow device), show a minimal spinner instead of blank.
  if (!isReady) {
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
        <Toaster />
        <Sonner
          position="top-center"
          toastOptions={{
            classNames: {
              toast: 'bg-card border border-border shadow-md text-foreground rounded-xl',
              success: '!text-success',
              error: '!text-destructive',
            }
          }}
        />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/diagnostics" element={<Diagnostics />} />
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

export default App;
