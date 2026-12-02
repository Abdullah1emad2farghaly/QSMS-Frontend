import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

export interface ReportFigure {
  id: string;
  label: string;
  /** A count the API returned (a real 0 is shown as 0). */
  value: number;
  hint?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

const TONE: Record<NonNullable<ReportFigure['tone']>, string> = {
  default: '',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
};

const GRID: Record<number, string> = {
  1: '',
  2: '',
  3: 'sm:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'md:grid-cols-3 xl:grid-cols-5',
  6: 'md:grid-cols-3 xl:grid-cols-6',
};

/** A strip of the report's documented totals. */
export function ReportFigures({ label, figures }: { label: string; figures: ReportFigure[] }) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return (
    <dl
      aria-label={label}
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card',
        GRID[Math.min(figures.length, 6)],
      )}
    >
      {figures.map((figure) => (
        <div key={figure.id} className="min-w-0 bg-surface px-5 py-4">
          <dt className="text-sm text-muted-foreground">{figure.label}</dt>
          <dd
            className={cn(
              'mt-1.5 text-2xl leading-tight font-semibold tracking-tight tabular-nums',
              TONE[figure.tone ?? 'default'],
            )}
          >
            {formatNumber(figure.value, language)}
          </dd>
          {figure.hint ? (
            <dd className="mt-0.5 text-xs text-muted-foreground">{figure.hint}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
