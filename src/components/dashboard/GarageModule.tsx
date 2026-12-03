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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-foreground">Garage</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Mileage logs and fuel efficiency analysis</p>
      </div>
      <VehicleTracker
        vehicles={vehicles}
        logs={logs}
        onRefresh={onRefresh}
        onAddExpense={onAddExpense}
      />
    </div>
  );
}
