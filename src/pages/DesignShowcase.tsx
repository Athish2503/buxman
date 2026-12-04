import React, { useState } from 'react';
import {
  Utensils,
  Car,
  Dumbbell,
  Receipt,
  Sparkles,
  Sun,
  Moon,
  Trash2,
  Pencil,
  Wallet,
  TrendingUp,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import {
  Screen,
  Card,
  HeroCard,
  ListRow,
  SectionHeader,
  Chip,
  ChipRow,
  SegmentedControl,
  AmountInput,
  Numpad,
  Stepper,
  RatingInput,
  FormField,
  MobileInput,
  StatTile,
  EmptyState,
  SkeletonCard,
  SkeletonListRow,
  Sheet,
  FullScreenSheet,
} from '@/components/ui/m';

export default function DesignShowcase() {
  const { theme, setTheme } = useTheme();
  const [trueBlack, setTrueBlack] = useState(false);

  const [seg, setSeg] = useState<'expenses' | 'claims' | 'splits' | 'charts'>('expenses');
  const [chipSingle, setChipSingle] = useState('food');
  const [chipMulti, setChipMulti] = useState<string[]>(['food', 'transport']);
  const [amount, setAmount] = useState('1450');
  const [numpadOpen, setNumpadOpen] = useState(true);
  const [stepperVal, setStepperVal] = useState(42510);
  const [rating, setRating] = useState(4);
  const [vendor, setVendor] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [fullSheetOpen, setFullSheetOpen] = useState(false);

  const toggleTrueBlack = () => {
    const next = !trueBlack;
    setTrueBlack(next);
    if (next) {
      setTheme('dark');
      document.documentElement.classList.add('true-black');
    } else {
      document.documentElement.classList.remove('true-black');
    }
  };

  return (
    <Screen
      title="Indigo Flow 2.0"
      subtitle="Phase 1 — Foundations & Primitives"
      trailing={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTrueBlack}
            className={`min-h-[40px] px-3 rounded-full type-micro font-semibold transition-colors ${
              trueBlack
                ? 'bg-primary-container text-primary-on-container'
                : 'bg-surface-2 text-muted-foreground'
            }`}
          >
            OLED
          </button>
          <button
            type="button"
            onClick={() => {
              if (trueBlack) {
                setTrueBlack(false);
                document.documentElement.classList.remove('true-black');
              }
              setTheme(theme === 'dark' ? 'light' : 'dark');
            }}
            aria-label="Toggle theme"
            className="h-12 w-12 rounded-full bg-surface-2 flex items-center justify-center text-foreground"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      }
      pinned={
        <SegmentedControl<'expenses' | 'claims' | 'splits' | 'charts'>
          value={seg}
          onChange={setSeg}
          options={[
            { value: 'expenses', label: 'Expenses', badge: 12 },
            { value: 'claims', label: 'Claims' },
            { value: 'splits', label: 'Splits' },
            { value: 'charts', label: 'Charts' },
          ]}
        />
      }
    >
      {/* Hero Card */}
      <HeroCard>
        <div className="flex items-center justify-between">
          <span className="type-label text-white/80">This month</span>
          <span className="px-2.5 py-1 rounded-full bg-white/15 type-micro font-mono tabular-nums">
            -12% vs last
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="type-title-m font-mono text-white/75 font-normal">₹</span>
          <span className="type-display font-mono tabular-nums">28,450</span>
        </div>
        <div className="mt-4 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
          <div className="h-full w-[64%] rounded-full bg-white" />
        </div>
      </HeroCard>

      {/* StatTiles */}
      <section className="space-y-3">
        <SectionHeader title="Stat Tiles" actionLabel="See all" onAction={() => {}} />
        <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-5 px-5">
          <StatTile
            label="Pending claims"
            value="₹4,200"
            icon={Receipt}
            tintColor="#E3A440"
          />
          <StatTile
            label="You're owed"
            value="₹1,850"
            icon={Wallet}
            tintColor="#39AFA1"
            delta="+2"
            deltaTone="positive"
          />
          <StatTile
            label="Budget left"
            value="₹11,550"
            icon={TrendingUp}
            tintColor="#5659E8"
            delta="36%"
          />
        </div>
      </section>

      {/* Type Scale */}
      <section className="space-y-3">
        <SectionHeader title="Type Scale" />
        <Card className="space-y-2">
          <p className="type-display font-mono tabular-nums">₹40,250</p>
          <p className="type-title-l">Title-L 28/34</p>
          <p className="type-title-m">Title-M 20/26</p>
          <p className="type-title-s">Title-S 17/22</p>
          <p className="type-body text-muted-foreground">Body 15/22 — Calm, spacious, readable default text.</p>
          <p className="type-label text-muted-foreground">Label 13/18 — Chips, captions, metadata</p>
          <p className="type-micro text-subtle-foreground">Micro 11/14 — Axis labels, badges</p>
        </Card>
      </section>

      {/* Chips */}
      <section className="space-y-3">
        <SectionHeader title="Chips" />
        <ChipRow
          value={chipSingle}
          onChange={setChipSingle}
          options={[
            { value: 'food', label: 'Food', icon: Utensils, tintColor: '#E9A13B' },
            { value: 'transport', label: 'Transport', icon: Car, tintColor: '#6567E9' },
            { value: 'gym', label: 'Gym', icon: Dumbbell, tintColor: '#5659E8' },
          ]}
        />
        <ChipRow
          multiple
          value={chipMulti}
          onChange={setChipMulti}
          options={[
            { value: 'food', label: 'Food' },
            { value: 'transport', label: 'Transport' },
            { value: 'bills', label: 'Bills' },
            { value: 'health', label: 'Health' },
          ]}
        />
      </section>

      {/* ListRows with swipe */}
      <section className="space-y-3">
        <SectionHeader title="List Rows (Swipeable)" />
        <div className="space-y-2">
          <ListRow
            icon={Utensils}
            iconColor="#E9A13B"
            title="Third Wave Coffee"
            subtitle="Food · 10:42 AM"
            amount="₹380"
            statusDotColor="#36A66B"
            statusLabel="Approved"
            onClick={() => {}}
            swipeLeft={{ label: 'Delete', icon: Trash2, onTrigger: () => {} }}
            swipeRight={{ label: 'Edit', icon: Pencil, onTrigger: () => {} }}
          />
          <ListRow
            icon={Car}
            iconColor="#657FAD"
            title="Shell Fuel Station"
            subtitle="Vehicle · Yesterday"
            amount="₹2,100"
            statusDotColor="#E3A440"
            statusLabel="Pending"
            onClick={() => {}}
          />
        </div>
      </section>

      {/* AmountInput + Numpad */}
      <section className="space-y-3">
        <SectionHeader title="Amount & Numpad" />
        <Card>
          <AmountInput
            value={amount}
            active={numpadOpen}
            onPress={() => setNumpadOpen((v) => !v)}
          />
          {numpadOpen && (
            <Numpad
              value={amount}
              onChange={setAmount}
              onDone={() => setNumpadOpen(false)}
            />
          )}
        </Card>
      </section>

      {/* Stepper, Rating, FormField */}
      <section className="space-y-3">
        <SectionHeader title="Inputs" />
        <Card className="space-y-4">
          <Stepper
            label="Odometer"
            value={stepperVal}
            onChange={setStepperVal}
            step={10}
            unit="km"
            ghostValue="Prev: 42,180 km"
          />
          <RatingInput label="Dish Rating" value={rating} onChange={setRating} />
          <FormField
            label="Vendor"
            htmlFor="design-vendor"
            required
            helperText="Suggestions appear from vendor history"
          >
            <MobileInput
              id="design-vendor"
              placeholder="e.g. Blue Tokai"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
            />
          </FormField>
        </Card>
      </section>

      {/* Sheets */}
      <section className="space-y-3">
        <SectionHeader title="Sheets" />
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold active:scale-[0.98] transition-transform"
          >
            Open Bottom Sheet
          </button>
          <button
            type="button"
            onClick={() => setFullSheetOpen(true)}
            className="flex-1 min-h-[48px] rounded-tile bg-primary-container text-primary-on-container type-label font-semibold active:scale-[0.98] transition-transform"
          >
            Open Full Sheet
          </button>
        </div>
      </section>

      {/* Empty & Skeleton */}
      <section className="space-y-3">
        <SectionHeader title="Empty & Skeletons" />
        <EmptyState
          icon={Sparkles}
          message="No expenses logged for this filter yet."
          ctaLabel="Add Expense"
          onCta={() => setFullSheetOpen(true)}
        />
        <SkeletonCard />
        <Card padding="none">
          <SkeletonListRow />
          <SkeletonListRow />
        </Card>
      </section>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Quick Sheet"
        subtitle="Drag handle or tap backdrop to dismiss"
        footer={
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Confirm Action
          </button>
        }
      >
        <div className="space-y-3 py-2">
          <Chip label="Selected chip" selected />
          <p className="type-body text-muted-foreground">
            Bottom sheet with sticky footer CTA above the safe area and keyboard.
          </p>
        </div>
      </Sheet>

      <FullScreenSheet
        open={fullSheetOpen}
        onOpenChange={setFullSheetOpen}
        title="Full-Screen Form"
        subtitle="Back-gesture & safe-area aware"
        footer={
          <button
            type="button"
            onClick={() => setFullSheetOpen(false)}
            className="w-full min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold"
          >
            Save
          </button>
        }
      >
        <div className="space-y-4 pt-2">
          <AmountInput value={amount} active />
          <Numpad value={amount} onChange={setAmount} />
        </div>
      </FullScreenSheet>
    </Screen>
  );
}
