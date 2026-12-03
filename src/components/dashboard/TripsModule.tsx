import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trip } from '@/types/split';
import { tripService } from '@/lib/trip-service';
import { contactService } from '@/lib/contact-service';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plane, Plus, MapPin, Calendar, Users, ChevronRight, X, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { TripDetailView } from '../trips';
import { ContactSelector } from '../split';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function TripsModule() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  
  // New Trip State
  const [newName, setNewName] = useState('');
  const [newParticipants, setNewParticipants] = useState<string[]>([]);
  const [tripToDelete, setTripToDelete] = useState<string | null>(null);

  useEffect(() => {
    setTrips(tripService.getTrips());
  }, []);

  const handleCreateTrip = () => {
    if (newName.trim()) {
      const trip = tripService.addTrip({
        name: newName.trim(),
        participants: newParticipants,
        currency: 'INR',
        status: 'active'
      });
      setTrips(tripService.getTrips());
      setNewName('');
      setNewParticipants([]);
      setIsCreating(false);
      setSelectedTripId(trip.id);
    }
  };

  const handleDeleteTrip = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTripToDelete(id);
  };

  const confirmDelete = () => {
    if (tripToDelete) {
      tripService.deleteTrip(tripToDelete);
      setTrips(tripService.getTrips());
      setTripToDelete(null);
    }
  };

  const selectedTrip = trips.find(t => t.id === selectedTripId);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-module-trips" />
            <h1 className="text-page-heading text-foreground">Trips</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Shared expenses for group travel</p>
        </div>
        <Button onClick={() => setIsCreating(true)} className="gap-1.5">
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>New trip</span>
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {isCreating ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="bg-card rounded-xl p-5 border border-border space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-surface-2 border border-border flex items-center justify-center">
                  <Plane className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
                </div>
                <h3 className="font-medium text-base text-foreground">Create trip</h3>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsCreating(false)}>
                <X className="h-4 w-4" strokeWidth={1.6} />
              </Button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Trip name</label>
                <Input
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Goa trip"
                  className="h-10"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Participants</label>
                <ContactSelector
                  selectedIds={newParticipants}
                  onSelect={setNewParticipants}
                />
              </div>

              <Button
                onClick={handleCreateTrip}
                disabled={!newName.trim()}
                className="w-full h-10"
              >
                Create trip
              </Button>
            </div>
          </motion.div>
        ) : selectedTripId && selectedTrip ? (
          <TripDetailView
            trip={selectedTrip}
            onBack={() => {
              setSelectedTripId(null);
              setTrips(tripService.getTrips());
            }}
          />
        ) : (
          <div className="grid gap-3">
            {trips.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 bg-card rounded-xl border border-border">
                <div className="h-12 w-12 rounded-xl bg-surface-2 border border-border flex items-center justify-center">
                  <Plane className="h-5 w-5 text-muted-foreground" strokeWidth={1.6} />
                </div>
                <div>
                  <p className="font-medium text-sm text-foreground">No trips yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Create a trip to track shared expenses</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setIsCreating(true)}>
                  New trip
                </Button>
              </div>
            ) : (
              trips.map(trip => (
                <div
                  key={trip.id}
                  onClick={() => setSelectedTripId(trip.id)}
                  className="group bg-card rounded-[20px] p-4 sm:p-5 border border-border shadow-sm hover:border-border-strong hover:shadow-md transition-[border-color,box-shadow] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-10 w-10 rounded-[12px] bg-[#479BCB]/12 flex items-center justify-center shrink-0">
                        <Plane className="h-4.5 w-4.5 text-[#479BCB]" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium text-base tracking-tight text-foreground truncate">{trip.name}</h3>
                        <div className="flex items-center gap-3 text-muted-foreground text-xs mt-0.5">
                          <span className="flex items-center gap-1 tabular-nums">
                            <Users className="h-3 w-3" strokeWidth={1.6} />
                            {trip.participants.length + 1} people
                          </span>
                          <span className="text-xs font-medium capitalize text-primary">
                            {trip.status}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => handleDeleteTrip(trip.id, e)}
                        className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                      </Button>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </AnimatePresence>

      <AlertDialog open={!!tripToDelete} onOpenChange={(open) => !open && setTripToDelete(null)}>
        <AlertDialogContent className="rounded-2xl border-border bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-medium">
              Delete "{trips.find(t => t.id === tripToDelete)?.name || 'Trip'}"?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This will permanently remove the trip and all its shared expense data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              Delete trip
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
