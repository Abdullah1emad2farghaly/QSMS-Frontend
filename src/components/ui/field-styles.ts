import { cn } from '@/lib/utils/cn';

/** Shared look of every text-like control (inputs, combobox trigger). */
export const fieldControlClassName = cn(
  'h-11 w-full rounded-lg border border-input bg-surface px-3.5 text-[0.9375rem] text-foreground shadow-xs transition-[border-color,box-shadow]',
  'placeholder:text-muted-foreground/70',
  'hover:border-foreground/25',
  'focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none',
  'aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/20',
  'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70',
  'read-only:bg-muted/60',
);
