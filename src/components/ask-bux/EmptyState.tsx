import { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  ChevronDown,
  Dumbbell,
  Fuel,
  PlusCircle,
  Utensils,
  Wallet,
} from 'lucide-react';
import { Bux } from '@/components/brand/Bux';
import { buildEntityVocabulary } from '@/lib/rag/entity-vocabulary';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  onSelectPrompt: (prompt: string) => void;
}

interface CategoryStarter {
  id: string;
  label: string;
  icon: typeof Wallet;
  prompts: string[];
}

export function EmptyState({ onSelectPrompt }: EmptyStateProps) {
  const reduceMotion = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>('spending');

  const categories = useMemo<CategoryStarter[]>(() => {
    const vocab = buildEntityVocabulary();
    const topVendor = vocab.vendors[0] || 'Uber';
    const topCat = vocab.categories.find((c) => c.id === 'meals' || c.id === 'food')?.label || 'Food';
    const topVehicle = vocab.vehicles[0] || 'my car';
    const topRestaurant = vocab.restaurants[0] || 'Truffles';

    return [
      {
        id: 'spending',
        label: 'Spending',
        icon: Wallet,
        prompts: [
          'How much did I spend this month?',
          `How much did I spend on ${topVendor}?`,
          `Average ${topCat} spend this month`,
        ],
      },
      {
        id: 'claims_splits',
        label: 'Claims & Splits',
        icon: Briefcase,
        prompts: [
          'Which claims are still unpaid?',
          'Who owes me money?',
          'Total pending claims',
        ],
      },
      {
        id: 'garage',
        label: 'Garage',
        icon: Fuel,
        prompts: [
          `Average ${topVehicle} mileage`,
          'Total petrol spend this month',
          'Best fuel economy',
        ],
      },
      {
        id: 'dining',
        label: 'Dining',
        icon: Utensils,
        prompts: [
          'Best dining spots',
          `Did I visit ${topRestaurant}?`,
          'Average restaurant rating',
        ],
      },
      {
        id: 'gym',
        label: 'Gym',
        icon: Dumbbell,
        prompts: [
          'How many gym workouts?',
          'Total workout minutes',
          'Longest gym session',
        ],
      },
      {
        id: 'log',
        label: 'Log something',
        icon: PlusCircle,
        prompts: [
          `Log ₹450 for ${topVendor} today`,
          'Fill ₹1500 petrol at Shell',
          'Log ₹600 lunch reimbursable',
        ],
      },
    ];
  }, []);

  return (
    <div className="py-4 space-y-5">
      <div className="flex flex-col items-center text-center gap-2.5 px-2">
        <Bux pose="idle" size={72} surface="surface" interactive decorative />
        <p className="type-title-s text-foreground">
          Ask anything about your money or life logs
        </p>
        <p className="type-micro text-muted-foreground max-w-[300px]">
          Answers are computed directly from your on-device records.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isOpen = openId === cat.id;
          return (
            <div
              key={cat.id}
              className="rounded-2xl bg-surface-2/50 border border-border/50 overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  haptics.selection();
                  setOpenId(isOpen ? null : cat.id);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="type-label font-medium text-foreground truncate">
                    {cat.label}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-150',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                    className="px-3.5 pb-3 space-y-1.5"
                  >
                    {cat.prompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          haptics.selection();
                          onSelectPrompt(p);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-1 border border-border/50 hover:bg-surface-2 text-left type-label text-foreground active:scale-[0.99] transition-all"
                      >
                        {p}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
