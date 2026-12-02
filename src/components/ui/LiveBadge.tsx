import { cn } from '@/lib/utils/cn';

interface LiveBadgeProps {
  /** Already translated label, e.g. "In session now" (the pulse is never the only signal). */
  label: string;
  className?: string;
}

/**
 * A pill for something happening right now (an open class session): a status
 * badge whose dot pulses. The pulse stops for people who reduce motion.
 */
export function LiveBadge({ label, className }: LiveBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-success',
        className,
      )}
    >
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-success" />
      </span>
      {label}
    </span>
  );
}
