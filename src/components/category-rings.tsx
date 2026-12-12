import { useMemo } from 'react';
import { Briefcase } from 'lucide-react';
import { Expense } from '@/types/expense';
import { categoryService, iconMap } from '@/lib/category-service';
import { formatCompactCurrency, calculateUserShare, isDebitExpense } from '@/lib/utils';
import { Card, SectionHeader } from '@/components/ui/m';

interface CategoryRingsProps {
  expenses: Expense[];
  onSeeAll?: () => void;
  limit?: number;
}

export function CategoryRings({ expenses, onSeeAll, limit = 3 }: CategoryRingsProps) {
  const cats = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of expenses) {
      if (!isDebitExpense(e)) continue;
      map[e.category] = (map[e.category] || 0) + calculateUserShare(e);
    }
    const total = Object.values(map).reduce((a, b) => a + b, 0);
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([cat, amount]) => ({
        cat,
        amount,
        pct: total > 0 ? (amount / total) * 100 : 0,
        cfg: categoryService.getById(cat),
      }));
  }, [expenses, limit]);

  if (cats.length === 0) return null;

  const RADIUS = 22;
  const CIRC = 2 * Math.PI * RADIUS;

  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Top Categories"
        actionLabel={onSeeAll ? 'See all' : undefined}
        onAction={onSeeAll}
      />

      <div className="grid grid-cols-3 gap-3">
        {cats.map(({ cat, amount, pct, cfg }) => {
          const Icon = iconMap[cfg.iconName] || Briefcase;
          const dashOffset = CIRC * (1 - pct / 100);
          return (
            <div
              key={cat}
              className="flex flex-col items-center gap-2 p-3 rounded-tile bg-surface-2"
            >
              <div className="relative h-14 w-14">
                <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90">
                  <circle
                    cx="28"
                    cy="28"
                    r={RADIUS}
                    fill="none"
                    stroke="hsl(var(--surface-3))"
                    strokeWidth="4.5"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={RADIUS}
                    fill="none"
                    stroke={cfg.gradientFrom}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={CIRC}
                    strokeDashoffset={dashOffset}
                    style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22,1,0.36,1)' }}
                  />
                </svg>
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{ color: cfg.gradientFrom }}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </div>
              </div>

              <div className="text-center min-w-0 w-full">
                <p className="type-label font-mono tabular-nums font-semibold text-foreground truncate">
                  {formatCompactCurrency(amount)}
                </p>
                <p className="type-micro text-muted-foreground truncate">
                  {cfg.label.split(' ')[0]}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
