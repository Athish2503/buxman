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
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-module-garage" />
          <h1 className="text-page-heading text-foreground">Garage</h1>
        </div>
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
