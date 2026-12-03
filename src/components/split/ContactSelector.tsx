import { useState, useEffect, useMemo } from 'react';
import { Contact } from '@/types/split';
import { contactService } from '@/lib/contact-service';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { User, Check, X, Search, UserPlus, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';

interface ContactSelectorProps {
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  className?: string;
  placeholder?: string;
}

export function ContactSelector({ selectedIds, onSelect, className, placeholder = 'Search friends by name...' }: ContactSelectorProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState('');

  const loadContacts = () => {
    setContacts(contactService.getContacts());
  };

  useEffect(() => {
    loadContacts();
    const handleContactsUpdated = () => loadContacts();
    window.addEventListener('contacts-updated', handleContactsUpdated);
    return () => window.removeEventListener('contacts-updated', handleContactsUpdated);
  }, []);

  const handleAddContact = () => {
    const nameToUse = newName.trim() || searchQuery.trim();
    if (!nameToUse) {
      toast.error('Please enter a friend name');
      return;
    }
    const newContact = contactService.addContact({ name: nameToUse });
    loadContacts();
    setNewName('');
    setSearchQuery('');
    setIsAddingNew(false);
    onSelect([...selectedIds, newContact.id]);
    haptics.success();
    toast.success(`Added ${newContact.name} to friends`);
  };

  const toggleSelect = (id: string) => {
    haptics.light();
    if (selectedIds.includes(id)) {
      onSelect(selectedIds.filter(i => i !== id));
    } else {
      onSelect([...selectedIds, id]);
    }
  };

  const handleSelectAll = () => {
    haptics.medium();
    if (selectedIds.length === contacts.length) {
      onSelect([]);
    } else {
      onSelect(contacts.map(c => c.id));
    }
  };

  const filteredContacts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return contacts;
    return contacts.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.upiId && c.upiId.toLowerCase().includes(q))
    );
  }, [contacts, searchQuery]);

  return (
    <div className={cn("space-y-2.5 w-full", className)}>
      {/* ── Search Bar & Controls Header ────────────────────────────── */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={placeholder}
            className="pl-9 pr-8 h-9 text-xs rounded-xl bg-background/50 border-border/40 font-semibold focus:border-primary/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 h-4 w-4 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Toggle Select All / Clear All */}
        {contacts.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSelectAll}
            className="h-9 px-2.5 rounded-xl text-[11px] font-bold border-border/40 shrink-0 gap-1 text-muted-foreground hover:text-foreground"
          >
            <CheckCheck className="h-3.5 w-3.5 text-primary" />
            <span>{selectedIds.length === contacts.length ? 'Clear All' : 'Select All'}</span>
          </Button>
        )}
      </div>

      {/* ── Selected Badges Preview ─────────────────────────────────── */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-primary/5 border border-primary/20">
          <span className="text-[10px] font-black uppercase tracking-wider text-primary px-1">
            {selectedIds.length} Selected:
          </span>
          {selectedIds.map(id => {
            const contact = contacts.find(c => c.id === id);
            if (!contact) return null;
            return (
              <motion.span
                key={id}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full text-xs font-bold bg-primary text-white shadow-sm"
              >
                <div className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center text-[10px] overflow-hidden shrink-0">
                  {contact.avatar ? (
                    <img src={contact.avatar} alt={contact.name} className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-3 w-3 text-white" />
                  )}
                </div>
                <span>{contact.name}</span>
                <button
                  type="button"
                  onClick={() => toggleSelect(id)}
                  className="h-4 w-4 rounded-full hover:bg-white/20 flex items-center justify-center transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </motion.span>
            );
          })}
        </div>
      )}

      {/* ── Inline Add Friend Form ───────────────────────────────────── */}
      <AnimatePresence>
        {isAddingNew && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-1.5 p-2 rounded-xl bg-muted/30 border border-primary/30"
          >
            <Input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Friend name..."
              className="h-8 text-xs rounded-lg bg-background border-border/40 font-bold flex-1"
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); handleAddContact(); }
                else if (e.key === 'Escape') setIsAddingNew(false);
              }}
            />
            <Button type="button" size="sm" onClick={handleAddContact} className="h-8 px-3 text-xs font-bold rounded-lg bg-primary text-white">
              Add & Select
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsAddingNew(false)} className="h-8 px-2 rounded-lg text-muted-foreground">
              <X className="h-3.5 w-3.5" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Scrollable Contact Grid / List ──────────────────────────── */}
      <div className="max-h-48 overflow-y-auto no-scrollbar rounded-xl border border-border/30 bg-background/40 p-1 space-y-1">
        {filteredContacts.length === 0 ? (
          <div className="py-4 text-center text-xs text-muted-foreground space-y-2">
            <p className="text-[11px]">No friends found {searchQuery ? `matching "${searchQuery}"` : ''}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setNewName(searchQuery);
                setIsAddingNew(true);
              }}
              className="h-7 text-xs font-bold border-primary/40 text-primary hover:bg-primary/10 rounded-lg"
            >
              <UserPlus className="h-3.5 w-3.5 mr-1" /> Add "{searchQuery || 'New Friend'}"
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {filteredContacts.map(contact => {
              const isSelected = selectedIds.includes(contact.id);
              return (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => toggleSelect(contact.id)}
                  className={cn(
                    "flex items-center justify-between p-2 rounded-xl text-xs font-medium transition-all text-left border active:scale-[0.98]",
                    isSelected
                      ? "bg-primary/15 border-primary/40 text-primary font-bold shadow-sm"
                      : "bg-muted/10 border-transparent hover:bg-muted/30 text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={cn(
                      "h-7 w-7 rounded-full flex items-center justify-center shrink-0 border overflow-hidden text-xs font-bold",
                      isSelected ? "border-primary bg-primary/20 text-primary" : "border-border/40 bg-muted/40 text-muted-foreground"
                    )}>
                      {contact.avatar ? (
                        <img src={contact.avatar} alt={contact.name} className="h-full w-full object-cover" />
                      ) : (
                        contact.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold leading-tight">{contact.name}</p>
                      {contact.phone && (
                        <p className="text-[9px] text-muted-foreground truncate font-mono">{contact.phone}</p>
                      )}
                    </div>
                  </div>
                  <div className={cn(
                    "h-5 w-5 rounded-full border flex items-center justify-center shrink-0 ml-1 transition-colors",
                    isSelected ? "bg-primary border-primary text-white" : "border-border/40 bg-background/50"
                  )}>
                    {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
