import { useState, useMemo } from 'react';
import { ShieldCheck, Wrench, FileCheck2, Bell, Plus, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { LocalNotifications } from '@capacitor/local-notifications';
import { MaintenanceKind, MaintenanceReminder, VehicleRate, FuelLog } from '@/types/modules';
import { Card, Sheet, FormField, MobileInput, ChipRow } from '@/components/ui/m';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'buxman_vehicle_reminders_v1';

const KIND_CONFIG: Record<MaintenanceKind, { label: string; icon: typeof ShieldCheck; color: string }> = {
  insurance: { label: 'Insurance', icon: ShieldCheck, color: '#5659E8' },
  puc: { label: 'PUC / Emission', icon: FileCheck2, color: '#36A66B' },
  service: { label: 'Service', icon: Wrench, color: '#E3A440' },
  other: { label: 'Document', icon: Bell, color: '#7374F0' },
};

function loadReminders(): MaintenanceReminder[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MaintenanceReminder[]) : [];
  } catch {
    return [];
  }
}

function saveReminders(list: MaintenanceReminder[]) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

async function scheduleMaintenanceNotification(rem: MaintenanceReminder, vehicleName: string) {
  if (!rem.notifyEnabled || !rem.dueDate) return;
  try {
    const dueMs = new Date(`${rem.dueDate}T09:00:00`).getTime();
    const remindAt = dueMs - 3 * 24 * 60 * 60 * 1000; // 3 days before due date
    const scheduleAt = remindAt > Date.now() ? remindAt : dueMs > Date.now() ? dueMs : null;
    if (!scheduleAt) return;
    await LocalNotifications.requestPermissions();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.abs(rem.id.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0)) % 100000000,
          title: `${vehicleName}: ${rem.title} due soon`,
          body: `Due on ${rem.dueDate}. Keep your vehicle docs & service up to date.`,
          schedule: { at: new Date(scheduleAt) },
          sound: 'default',
        },
      ],
    });
  } catch {
    // Ignore on web
  }
}

interface GarageMaintenanceCardProps {
  vehicles: VehicleRate[];
  logs: FuelLog[];
}

export function GarageMaintenanceCard({ vehicles, logs }: GarageMaintenanceCardProps) {
  const [reminders, setReminders] = useState<MaintenanceReminder[]>(loadReminders);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState(() => vehicles[0]?.id || '');
  const [kind, setKind] = useState<MaintenanceKind>('insurance');
  const [title, setTitle] = useState('Insurance Renewal');
  const [dueDate, setDueDate] = useState('');
  const [dueOdo, setDueOdo] = useState('');

  const latestOdoByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of logs) {
      const prev = map.get(log.vehicleId) || 0;
      if (log.odometer > prev) map.set(log.vehicleId, log.odometer);
    }
    return map;
  }, [logs]);

  if (vehicles.length === 0) return null;

  const handleKindChange = (next: MaintenanceKind) => {
    setKind(next);
    setTitle(
      next === 'insurance'
        ? 'Insurance Renewal'
        : next === 'puc'
        ? 'PUC / Emission Check'
        : next === 'service'
        ? 'Periodic Service'
        : 'Document Renewal'
    );
  };

  const handleAdd = async () => {
    const targetVehicleId = vehicleId || vehicles[0]?.id;
    if (!targetVehicleId || !title.trim() || (!dueDate && !dueOdo)) {
      toast.error('Enter a title and due date or odometer km');
      return;
    }
    const next: MaintenanceReminder = {
      id: crypto.randomUUID(),
      vehicleId: targetVehicleId,
      kind,
      title: title.trim(),
      dueDate: dueDate || undefined,
      dueOdometerKm: dueOdo ? Number(dueOdo) : undefined,
      notifyEnabled: true,
      createdAt: new Date().toISOString(),
    };
    const updated = [next, ...reminders];
    setReminders(updated);
    saveReminders(updated);
    const vName = vehicles.find((v) => v.id === targetVehicleId)?.name || 'Vehicle';
    await scheduleMaintenanceNotification(next, vName);
    haptics.success();
    toast.success('Maintenance reminder added');
    setSheetOpen(false);
    setDueDate('');
    setDueOdo('');
  };

  const handleDelete = (id: string) => {
    haptics.light();
    const updated = reminders.filter((r) => r.id !== id);
    setReminders(updated);
    saveReminders(updated);
  };

  const nowMs = Date.now();

  return (
    <Card className="space-y-3 mt-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="type-title-s text-foreground">Maintenance &amp; Docs</p>
          <p className="type-micro text-muted-foreground">
            Insurance, PUC &amp; service interval reminders
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            if (!vehicleId && vehicles[0]) setVehicleId(vehicles[0].id);
            setSheetOpen(true);
          }}
          className="h-9 px-3 rounded-full bg-primary-container text-primary-on-container type-micro font-semibold flex items-center gap-1 active:scale-95 transition-transform"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add reminder</span>
        </button>
      </div>

      {reminders.length === 0 ? (
        <p className="type-label text-muted-foreground py-2">
          No reminders yet. Add insurance expiry, PUC, or service km targets.
        </p>
      ) : (
        <div className="space-y-2">
          {reminders.map((rem) => {
            const cfg = KIND_CONFIG[rem.kind];
            const Icon = cfg.icon;
            const vehicle = vehicles.find((v) => v.id === rem.vehicleId);
            const currentOdo = latestOdoByVehicle.get(rem.vehicleId) || 0;
            const daysLeft = rem.dueDate
              ? Math.ceil((new Date(rem.dueDate).getTime() - nowMs) / (1000 * 60 * 60 * 24))
              : null;
            const kmLeft =
              rem.dueOdometerKm !== undefined ? rem.dueOdometerKm - currentOdo : null;
            const isOverdue =
              (daysLeft !== null && daysLeft < 0) || (kmLeft !== null && kmLeft <= 0);
            const isSoon =
              !isOverdue &&
              ((daysLeft !== null && daysLeft <= 14) || (kmLeft !== null && kmLeft <= 500));

            return (
              <div
                key={rem.id}
                className="flex items-center justify-between gap-3 rounded-tile bg-surface-2 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="h-9 w-9 rounded-tile flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${cfg.color}1F`, color: cfg.color }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-label font-semibold text-foreground truncate">
                      {rem.title}
                    </p>
                    <p className="type-micro text-muted-foreground truncate">
                      {vehicle?.name || 'Vehicle'}
                      {daysLeft !== null &&
                        ` · ${daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d left`}`}
                      {kmLeft !== null &&
                        ` · ${kmLeft <= 0 ? `${Math.abs(kmLeft)} km overdue` : `${kmLeft} km left`}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full type-micro font-semibold',
                      isOverdue
                        ? 'bg-destructive/15 text-destructive'
                        : isSoon
                        ? 'bg-warning/15 text-warning'
                        : 'bg-success/15 text-success'
                    )}
                  >
                    {isOverdue || isSoon ? (
                      <AlertTriangle className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {isOverdue ? 'Due' : isSoon ? 'Soon' : 'OK'}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete reminder"
                    onClick={() => handleDelete(rem.id)}
                    className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Add maintenance reminder"
        subtitle="Get notified before expiry or service km"
        footer={
          <button
            type="button"
            onClick={() => void handleAdd()}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Save reminder
          </button>
        }
      >
        <div className="space-y-4 py-1">
          {vehicles.length > 1 && (
            <ChipRow
              value={vehicleId}
              onChange={setVehicleId}
              options={vehicles.map((v) => ({ value: v.id, label: v.name }))}
            />
          )}
          <ChipRow
            value={kind}
            onChange={(v) => handleKindChange(v as MaintenanceKind)}
            options={[
              { value: 'insurance', label: 'Insurance' },
              { value: 'puc', label: 'PUC' },
              { value: 'service', label: 'Service' },
              { value: 'other', label: 'Other' },
            ]}
          />
          <FormField label="Reminder title" htmlFor="maint-title">
            <MobileInput
              id="maint-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Due date (optional)" htmlFor="maint-date">
              <MobileInput
                id="maint-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </FormField>
            <FormField label="Due odometer km" htmlFor="maint-odo">
              <MobileInput
                id="maint-odo"
                type="number"
                inputMode="numeric"
                value={dueOdo}
                onChange={(e) => setDueOdo(e.target.value)}
                placeholder="e.g. 25000"
              />
            </FormField>
          </div>
        </div>
      </Sheet>
    </Card>
  );
}
