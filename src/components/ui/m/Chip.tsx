import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  icon?: LucideIcon;
  /** Optional hex/CSS tint color (e.g. category color) */
  tintColor?: string;
  disabled?: boolean;
  className?: string;
}

export function Chip({
  label,
  selected = false,
  onClick,
  icon: Icon,
  tintColor,
  disabled = false,
  className,
}: ChipProps) {
  const customStyle =
    selected && tintColor
      ? { backgroundColor: `${tintColor}22`, color: tintColor }
      : undefined;

  const sharedClassName = cn(
    'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full type-label font-medium whitespace-nowrap shrink-0 transition-all',
    onClick && 'active:scale-[0.96] disabled:opacity-45',
    !selected && 'bg-surface-2 text-muted-foreground',
    selected && !tintColor && 'bg-primary-container text-primary-on-container font-semibold',
    selected && tintColor && 'font-semibold',
    className
  );

  const content = (
    <>
      {Icon && (
        <Icon
          className="h-4 w-4 shrink-0"
          style={!selected && tintColor ? { color: tintColor } : undefined}
        />
      )}
      <span>{label}</span>
    </>
  );

  if (!onClick) {
    return (
      <span style={customStyle} className={sharedClassName}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        haptics.selection();
        onClick();
      }}
      style={customStyle}
      className={sharedClassName}
    >
      {content}
    </button>
  );
}

export interface ChipOption<T extends string = string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  tintColor?: string;
}

export type ChipRowProps<T extends string = string> = {
  options: ChipOption<T>[];
  className?: string;
  trailing?: React.ReactNode;
} & (
  | {
      multiple?: false;
      value: T | null | undefined;
      onChange: (value: T) => void;
    }
  | {
      multiple: true;
      value: T[];
      onChange: (value: T[]) => void;
    }
);

export function ChipRow<T extends string = string>({
  options,
  multiple,
  value,
  onChange,
  trailing,
  className,
}: ChipRowProps<T>) {
  const handleSelect = (optValue: T) => {
    if (multiple) {
      const current = (value as T[]) || [];
      const exists = current.includes(optValue);
      const next = exists
        ? current.filter((v) => v !== optValue)
        : [...current, optValue];
      (onChange as (v: T[]) => void)(next);
    } else {
      (onChange as (v: T) => void)(optValue);
    }
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-1 px-1',
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = multiple
          ? ((value as T[]) || []).includes(opt.value)
          : value === opt.value;
        return (
          <Chip
            key={opt.value}
            label={opt.label}
            icon={opt.icon}
            tintColor={opt.tintColor}
            selected={isSelected}
            onClick={() => handleSelect(opt.value)}
          />
        );
      })}
      {trailing}
    </div>
  );
}
