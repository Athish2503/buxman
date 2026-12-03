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
  icon: Icon,
  iconColor,
  trend,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-[20px] border border-border bg-card p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-2.5 transition-[border-color,box-shadow] duration-[150ms] ease-smooth hover:border-border-strong hover:shadow-md',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-muted-foreground">
          {label}
        </span>
        {Icon && (
          <div className={cn('h-7 w-7 rounded-[10px] bg-selected flex items-center justify-center shrink-0', iconColor || 'text-primary')}>
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
          </div>
        )}
      </div>
      <p className="font-display text-2xl font-semibold tracking-tight leading-none text-foreground tabular-nums">
        {value}
      </p>
      {subLabel && (
        <p className="text-[12px] text-muted-foreground leading-snug">{subLabel}</p>
      )}
      {trend !== undefined && (
        <div
          className={cn(
            'inline-flex items-center gap-1 text-[12px] font-medium mt-0.5 tabular-nums',
            trend.value > 0 ? 'text-destructive' : 'text-success'
          )}
        >
          {trend.value > 0 ? (
            <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.75} />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
          <span>
            {Math.abs(trend.value).toFixed(1)}% {trend.label}
          </span>
        </div>
      )}
    </div>
  );
}
