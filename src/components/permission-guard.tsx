import { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';
import { permissions, PermissionStatus } from '@/lib/permissions';
import { haptics } from '@/lib/haptics';
import { metaService } from '@/lib/recurring';

interface PermissionGuardProps {
  children: React.ReactNode;
}

export function PermissionGuard({ children }: PermissionGuardProps) {
  const [status, setStatus] = useState<PermissionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const check = async () => {
    if (metaService.get().onboardingDone) {
      setStatus({ allGranted: true } as any);
      setLoading(false);
      return;
    }
    const s = await permissions.checkStatus();
    setStatus(s);
    setLoading(false);
  };

  useEffect(() => {
    check();
  }, []);

  const handleGrant = async () => {
    haptics.medium();
    const s = await permissions.requestAll();
    setStatus(s);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (status?.allGranted) {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 z-[5000] bg-background flex flex-col items-center justify-center px-6 text-center">
      <div className="h-20 w-20 rounded-card bg-primary-container text-primary-on-container flex items-center justify-center mb-6 shadow-glow">
        <Shield className="h-10 w-10" strokeWidth={1.6} />
      </div>
      <h1 className="type-title-m text-foreground">Permissions needed</h1>
      <p className="type-body text-muted-foreground mt-2 max-w-[280px]">
        Allow camera and notifications so Buxman can capture receipts and alerts.
      </p>
      <button
        type="button"
        onClick={handleGrant}
        className="mt-8 min-h-[52px] px-8 rounded-tile bg-primary text-primary-foreground type-title-s font-semibold shadow-glow active:scale-[0.98] transition-transform"
      >
        Grant access
      </button>
    </div>
  );
}
