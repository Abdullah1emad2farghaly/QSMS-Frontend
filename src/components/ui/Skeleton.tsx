import { cn } from '@/lib/utils/cn';

/** Placeholder block shaped like the content it stands in for. Decorative only. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'block animate-pulse rounded-md bg-muted motion-reduce:animate-none',
        className,
      )}
    />
  );
}
