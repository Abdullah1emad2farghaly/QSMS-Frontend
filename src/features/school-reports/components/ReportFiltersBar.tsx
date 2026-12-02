import { RotateCcw } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, FormField, Input } from '@/components/ui';
import { PERIOD_KINDS } from '@/features/reports';
import { cn } from '@/lib/utils/cn';

import type { SchoolReportFiltersState } from '../hooks/useSchoolReportFilters';
import { DEFAULT_PERIOD } from '../utils/school-report-query';

/**
 * The documented periods (this month, last month, all time, custom dates in
 * Africa/Cairo) as one row of choices, the dates for CUSTOM, and any other
 * filter or subject of the report. Changes apply at once (the address keeps them).
 */
export function ReportFiltersBar({
  state,
  withPeriod = true,
  children,
}: {
  state: SchoolReportFiltersState;
  withPeriod?: boolean;
  /** The report's other controls (group filter, subject pickers). */
  children?: ReactNode;
}) {
  const { t } = useTranslation('schoolReports');
  const legendId = useId();
  const { filters, update, problem } = state;
  const changed = filters.period !== DEFAULT_PERIOD || filters.group !== null;

  const startError =
    problem === 'invalidDate' ? t('period.problems.invalidDate', { ns: 'reports' }) : undefined;
  const endError =
    problem === 'startAfterEnd' ? t('period.problems.startAfterEnd', { ns: 'reports' }) : undefined;

  return (
    <section
      aria-label={t('filters.label')}
      className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      {withPeriod ? (
        <div className="space-y-4">
          <div role="group" aria-labelledby={legendId} className="space-y-2">
            <p id={legendId} className="text-sm font-medium">
              {t('period.label', { ns: 'reports' })}
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:inline-grid sm:grid-cols-4">
              {PERIOD_KINDS.map((kind) => {
                const active = filters.period === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update({ period: kind })}
                    className={cn(
                      'h-9 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                      active
                        ? 'bg-surface text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {t(`period.kinds.${kind}`, { ns: 'reports' })}
                  </button>
                );
              })}
            </div>
          </div>
          {filters.period === 'CUSTOM' ? (
            <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
              <FormField label={t('period.start', { ns: 'reports' })} error={startError} required>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    value={filters.startDate}
                    max={filters.endDate || undefined}
                    onChange={(event) => update({ startDate: event.target.value })}
                  />
                )}
              </FormField>
              <FormField label={t('period.end', { ns: 'reports' })} error={endError} required>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    value={filters.endDate}
                    min={filters.startDate || undefined}
                    onChange={(event) => update({ endDate: event.target.value })}
                  />
                )}
              </FormField>
            </div>
          ) : null}
        </div>
      ) : null}

      {children ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div> : null}

      {changed ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            update({ period: DEFAULT_PERIOD, startDate: '', endDate: '', group: null })
          }
        >
          <RotateCcw aria-hidden className="size-3.5" />
          {t('filters.reset', { ns: 'reports' })}
        </Button>
      ) : null}
    </section>
  );
}
