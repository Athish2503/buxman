import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string;
  subLabel?: string;
  icon?: LucideIcon;
  gradient?: string;
  iconColor?: string;
  glowColor?: string;
  trend?: { value: number; label: string };
  className?: string;
  delay?: number;
}

export function StatCard({
  label,
  value,
  subLabel,
  trend,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-card p-4 flex flex-col justify-between gap-1.5',
        className
      )}
    >
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <p className="text-2xl font-medium tracking-tight leading-none text-foreground tabular-nums">
        {value}
      </p>
      {subLabel && (
        <p className="text-xs text-muted-foreground mt-0.5">{subLabel}</p>
      )}
      {trend !== undefined && (
        <div
          className={cn(
            'inline-flex items-center gap-1 text-xs font-medium mt-1 tabular-nums',
            trend.value > 0 ? 'text-destructive' : 'text-success'
          )}
        >
          {trend.value > 0 ? (
            <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.6} />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.6} />
          )}
          <span>
            {Math.abs(trend.value).toFixed(1)}% {trend.label}
          </span>
        </div>
      )}
    </div>
  );
}
