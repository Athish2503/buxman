import React from 'react';
import { cn } from '@/lib/utils';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  trailing?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  error,
  helperText,
  required,
  trailing,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between px-1">
        <label
          htmlFor={htmlFor}
          className="type-label text-muted-foreground font-medium"
        >
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
        </label>
        {trailing}
      </div>

      {children}

      {error ? (
        <p role="alert" className="type-micro text-destructive px-1">
          {error}
        </p>
      ) : helperText ? (
        <p className="type-micro text-subtle-foreground px-1">{helperText}</p>
      ) : null}
    </div>
  );
}

export interface MobileInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const MobileInput = React.forwardRef<HTMLInputElement, MobileInputProps>(
  ({ hasError, className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full min-h-[48px] px-4 rounded-input bg-surface-2 text-foreground text-[16px] leading-[22px] placeholder:text-subtle-foreground outline-none border transition-colors',
        hasError
          ? 'border-destructive focus:border-destructive'
          : 'border-transparent focus:border-primary focus:bg-surface-1',
        className
      )}
      {...props}
    />
  )
);
MobileInput.displayName = 'MobileInput';
