import React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: 'sm' | 'tile' | 'card' | 'full';
}

export function Skeleton({ className, rounded = 'tile', ...props }: SkeletonProps) {
  const radiusClass = {
    sm: 'rounded-sm',
    tile: 'rounded-tile',
    card: 'rounded-card',
    full: 'rounded-full',
  }[rounded];

  return (
    <div
      aria-hidden="true"
      className={cn('shimmer bg-surface-2', radiusClass, className)}
      {...props}
    />
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-card bg-surface-1 p-5 space-y-3', className)}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" rounded="full" />
        <Skeleton className="h-6 w-14" rounded="full" />
      </div>
      <Skeleton className="h-9 w-40" rounded="tile" />
      <Skeleton className="h-2 w-full" rounded="full" />
    </div>
  );
}

export function SkeletonListRow({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-3 py-3 px-4', className)}>
      <Skeleton className="h-11 w-11 shrink-0" rounded="tile" />
      <div className="flex-1 min-w-0 space-y-2">
        <Skeleton className="h-4 w-36" rounded="sm" />
        <Skeleton className="h-3 w-24" rounded="sm" />
      </div>
      <Skeleton className="h-4 w-16 shrink-0" rounded="sm" />
    </div>
  );
}
