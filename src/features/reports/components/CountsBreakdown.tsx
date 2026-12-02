import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { formatNumber, formatShare } from '@/lib/utils/format-number';

export interface BreakdownPart {
  id: string;
  label: string;
  count: number;
  /** Tailwind background class of the segment and its dot. */
  color: string;
}

interface CountsBreakdownProps {
  title: string;
  /** The total the API documents as the sum of the parts (e.g. `subscriptions`, `records`, `total`). */
  total: number;
  parts: BreakdownPart[];
  /** Shown instead of the bar when the total is 0 (a real, empty result). */
  emptyLabel: string;
}

/**
 * Parts of a documented total as one bar plus a labelled list. The bar is a
 * picture of the list; shares are count / total of the API's own numbers.
 */
export function CountsBreakdown({ title, total, parts, emptyLabel }: CountsBreakdownProps) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const summary = t('breakdown.summary', {
    title,
    parts: parts
      .map((part) => `${part.label} ${formatNumber(part.count, language)}`)
      .join(t('separator')),
  });

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-medium">{title}</h3>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div
          role="img"
          aria-label={summary}
          className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
        >
          {parts
            .filter((part) => part.count > 0)
            .map((part) => (
              <span
                key={part.id}
                className={cn(
                  'h-full min-w-1.5 first:rounded-s-full last:rounded-e-full',
                  part.color,
                )}
                style={{ width: `${(part.count / total) * 100}%` }}
              />
            ))}
        </div>
      )}
      <ul className="divide-y divide-border">
        {parts.map((part) => (
          <li key={part.id} className="flex items-center gap-3 py-2 text-sm">
            <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', part.color)} />
            <span className="min-w-0 flex-1">{part.label}</span>
            <span className="font-semibold tabular-nums">{formatNumber(part.count, language)}</span>
            <span className="w-14 text-end text-muted-foreground tabular-nums">
              {total > 0 ? formatShare(part.count, total, language) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
