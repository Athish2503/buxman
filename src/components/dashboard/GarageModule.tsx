import { VehicleTracker } from '@/components/fuel-tracker';
import { GarageMaintenanceCard } from '@/components/vehicle/GarageMaintenanceCard';
import { Expense } from '@/types/expense';

interface GarageModuleProps {
  vehicles: any[];
  logs: any[];
  onRefresh: () => void;
  onAddExpense?: (expense: Expense) => void;
}

export function GarageModule({ vehicles, logs, onRefresh, onAddExpense }: GarageModuleProps) {
  return (
    <div className="space-y-4">
      <VehicleTracker
        vehicles={vehicles}
        logs={logs}
        onRefresh={onRefresh}
        onAddExpense={onAddExpense}
      />
      <GarageMaintenanceCard vehicles={vehicles} logs={logs} />
    </div>
  );
}
