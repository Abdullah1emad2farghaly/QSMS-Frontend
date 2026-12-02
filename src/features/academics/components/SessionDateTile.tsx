import { cn } from '@/lib/utils/cn';

/**
 * A calendar tile for a session's date (`YYYY-MM-DD`, the business zone's
 * calendar day): the day number large, the month and weekday small. Read as
 * one date by screen readers through `label`.
 */
export function SessionDateTile({
  date,
  language,
  label,
  size = 'md',
}: {
  date: string;
  language: string;
  label: string;
  size?: 'md' | 'lg';
}) {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(value);

  return (
    <time
      dateTime={date}
      aria-label={label}
      className={cn(
        'flex shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-surface text-center shadow-xs',
        size === 'lg' ? 'size-20' : 'size-14',
      )}
    >
      <span
        aria-hidden
        className="text-[0.65rem] font-semibold tracking-wide text-primary uppercase"
      >
        {part({ month: 'short' })}
      </span>
      <span
        aria-hidden
        className={cn(
          'leading-none font-semibold tabular-nums',
          size === 'lg' ? 'text-3xl' : 'text-xl',
        )}
      >
        {part({ day: 'numeric' })}
      </span>
      <span aria-hidden className="text-[0.65rem] text-muted-foreground">
        {part({ weekday: 'short' })}
      </span>
    </time>
  );
}
