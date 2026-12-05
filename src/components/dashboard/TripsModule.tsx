import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Plane, Plus, Users, ChevronRight, Trash2, Check } from 'lucide-react';
import { Trip } from '@/types/split';
import { tripService } from '@/lib/trip-service';
import { formatCurrency } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { TripDetailView } from '../trips';
import { ContactSelector } from '../split';
import {
  Card,
  Sheet,
  FullScreenSheet,
  FormField,
  MobileInput,
  EmptyState,
  Chip,
} from '@/components/ui/m';

export function TripsModule() {
  const [trips, setTrips] = useState<Trip[]>(() => tripService.getTrips());
  const [isCreating, setIsCreating] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newParticipants, setNewParticipants] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setTrips(tripService.getTrips());
    window.addEventListener('expenses-updated', sync);
    return () => window.removeEventListener('expenses-updated', sync);
  }, []);

  const handleCreateTrip = () => {
    if (!newName.trim()) {
      toast.error('Enter a trip name');
      return;
    }
    const trip = tripService.addTrip({
      name: newName.trim(),
      participants: newParticipants,
      currency: 'INR',
      status: 'active',
    });
    setTrips(tripService.getTrips());
    setNewName('');
    setNewParticipants([]);
    setIsCreating(false);
    haptics.success();
    toast.success('Trip created');
    setSelectedTripId(trip.id);
  };

  const [tripToDelete, setTripToDelete] = useState<Trip | null>(null);

  const confirmDeleteTrip = () => {
    if (!tripToDelete) return;
    haptics.heavy();
    tripService.deleteTrip(tripToDelete.id);
    setTrips(tripService.getTrips());
    setTripToDelete(null);
    toast.success('Trip deleted');
  };

  const selectedTrip = trips.find((t) => t.id === selectedTripId) || null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="type-label text-muted-foreground">
          Shared expenses for group travel
        </p>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setIsCreating(true);
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground type-label font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
        >
          <Plus className="h-4 w-4" />
          <span>New trip</span>
        </button>
      </div>

      {trips.length === 0 ? (
        <EmptyState
          icon={Plane}
          mascot
          message="No trips yet. Create a trip to track group expenses and settle up."
          ctaLabel="Create trip"
          onCta={() => setIsCreating(true)}
          tintColor="#479BCB"
        />
      ) : (
        <div className="space-y-3">
          {trips.map((trip) => {
            const tripExpenses = tripService.getTripExpenses(trip.id);
            const totalSpent = tripExpenses.reduce((s, e) => s + e.amount, 0);

            return (
              <Card
                key={trip.id}
                padding="none"
                interactive
                onClick={() => {
                  haptics.selection();
                  setSelectedTripId(trip.id);
                }}
                className="overflow-hidden"
              >
                {/* Cover Gradient */}
                <div
                  className="px-5 py-4 text-white flex items-center justify-between"
                  style={{
                    background: 'linear-gradient(135deg, #3B82B8 0%, #5659E8 100%)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-white/20 type-micro font-medium capitalize">
                        {trip.status}
                      </span>
                      {trip.startDate && (
                        <span className="type-micro text-white/80">
                          {format(new Date(trip.startDate), 'MMM d')}
                        </span>
                      )}
                    </div>
                    <h3 className="type-title-m text-white truncate mt-1">
                      {trip.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    aria-label="Delete trip"
                    onClick={(e) => {
                      e.stopPropagation();
                      haptics.light();
                      setTripToDelete(trip);
                    }}
                    className="h-11 w-11 rounded-full bg-white/15 active:bg-white/25 flex items-center justify-center text-white shrink-0 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Footer telemetry */}
                <div className="px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Chip
                      label={`${trip.participants.length + 1} people`}
                      icon={Users}
                    />
                    <span className="type-label font-mono tabular-nums text-foreground font-semibold">
                      {formatCurrency(totalSpent, trip.currency || 'INR')}
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-subtle-foreground" />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* New Trip Sheet */}
      <Sheet
        open={isCreating}
        onOpenChange={setIsCreating}
        title="New trip"
        snap="full"
        footer={
          <button
            type="button"
            onClick={handleCreateTrip}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2"
          >
            <Check className="h-4 w-4" />
            <span>Create trip</span>
          </button>
        }
      >
        <div className="space-y-4 pb-2">
          <FormField label="Trip name" htmlFor="trip-name" required>
            <MobileInput
              id="trip-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Goa Weekend, Tokyo 2026"
            />
          </FormField>

          <div className="space-y-1.5">
            <span className="type-label text-muted-foreground px-1">
              Participants
            </span>
            <ContactSelector
              selectedIds={newParticipants}
              onSelect={setNewParticipants}
            />
          </div>
        </div>
      </Sheet>

      {/* Delete Trip Confirmation Sheet */}
      <Sheet
        open={!!tripToDelete}
        onOpenChange={(open) => !open && setTripToDelete(null)}
        title="Delete trip?"
        subtitle={tripToDelete?.name}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTripToDelete(null)}
              className="flex-1 min-h-[48px] rounded-tile bg-surface-2 type-label font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteTrip}
              className="flex-1 min-h-[48px] rounded-tile bg-destructive text-destructive-foreground type-label font-semibold"
            >
              Delete
            </button>
          </div>
        }
      >
        <div className="py-2 flex items-center gap-3 text-muted-foreground type-body">
          <Trash2 className="h-5 w-5 text-destructive shrink-0" />
          <span>This will remove the trip and unlink its shared expenses.</span>
        </div>
      </Sheet>

      {/* Trip Detail FullScreenSheet */}
      <FullScreenSheet
        open={!!selectedTrip}
        onOpenChange={(open) => !open && setSelectedTripId(null)}
        navigationStyle="back"
        title={selectedTrip?.name}
      >
        {selectedTrip && (
          <TripDetailView
            trip={selectedTrip}
            onBack={() => setSelectedTripId(null)}
          />
        )}
      </FullScreenSheet>
    </div>
  );
}
