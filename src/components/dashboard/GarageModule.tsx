import { VehicleTracker } from '@/components/fuel-tracker';
import { Expense } from '@/types/expense';

interface GarageModuleProps {
  vehicles: any[];
  logs: any[];
  onRefresh: () => void;
  onAddExpense?: (expense: Expense) => void;
}

export function GarageModule({ vehicles, logs, onRefresh, onAddExpense }: GarageModuleProps) {
  return (
    <VehicleTracker
      vehicles={vehicles}
      logs={logs}
      onRefresh={onRefresh}
      onAddExpense={onAddExpense}
    />
  );
}
