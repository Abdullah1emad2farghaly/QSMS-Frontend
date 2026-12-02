import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils/cn';

const VARIANTS = {
  primary:
    'bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover active:translate-y-px disabled:bg-primary/60',
  secondary:
    'border border-input bg-surface text-foreground hover:border-primary/40 hover:bg-primary-soft/60 active:translate-y-px',
  ghost: 'text-foreground hover:bg-muted',
  link: 'h-auto px-0 text-primary underline-offset-4 hover:underline',
  danger:
    'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 active:translate-y-px',
  'danger-outline':
    'border border-destructive/40 bg-surface text-destructive hover:bg-destructive-soft active:translate-y-px',
} as const;

const SIZES = {
  sm: 'h-9 gap-1.5 rounded-md px-3 text-sm',
  md: 'h-11 gap-2 rounded-lg px-4 text-sm',
  lg: 'h-12 gap-2 rounded-lg px-5 text-base',
  icon: 'size-10 rounded-lg',
} as const;

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  /** Shows a spinner, sets `aria-busy` and blocks further clicks (duplicate submissions). */
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 select-none',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-70',
        VARIANTS[variant],
        variant === 'link' ? 'h-auto' : SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
}
