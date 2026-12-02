import { RotateCcw } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Combobox, FormField, Input, type ComboboxOption } from '@/components/ui';
import { useActiveOrganization } from '@/features/organizations';
import { AreaPicker } from '@/features/region-managers';
import { SchoolPicker } from '@/features/schools';

import type { ReportFiltersState } from '../hooks/useReportFilters';
import { PERIOD_KINDS } from '../types/report.types';

interface ReportFiltersPanelProps {
  state: ReportFiltersState;
  /** The aggregated reports take `schoolId`; the detailed ones do not. */
  withSchool: boolean;
  /** False for a report without a period (the Parents list). */
  withPeriod?: boolean;
  /** The subject picker(s) of a detailed report, shown first. */
  subject?: ReactNode;
}

/**
 * The documented filters of a report: period (with dates for CUSTOM),
 * optionally a school of the active organization, and an area of the
 * organization's country (any level, everything below it included). The API
 * only narrows with them; it never widens the active organization's scope.
 */
export function ReportFiltersPanel({
  state,
  withSchool,
  withPeriod = true,
  subject,
}: ReportFiltersPanelProps) {
  const { t } = useTranslation('reports');
  const organization = useActiveOrganization();
  const countryId = organization.data?.countryId ?? null;
  const { filters, update, problem } = state;

  const periodOptions = useMemo<ComboboxOption[]>(
    () => PERIOD_KINDS.map((kind) => ({ value: kind, label: t(`period.kinds.${kind}`) })),
    [t],
  );

  // Missing dates are explained once under the filters; wrong ones on the field itself.
  const startError = problem === 'invalidDate' ? t('period.problems.invalidDate') : undefined;
  const endError = problem === 'startAfterEnd' ? t('period.problems.startAfterEnd') : undefined;

  return (
    <section
      aria-label={t('filters.label')}
      className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      {subject ? <div className="grid gap-4 md:grid-cols-2">{subject}</div> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {withPeriod ? (
          <div className="space-y-4">
            <FormField label={t('period.label')} required>
              {(control) => (
                <Combobox
                  {...control}
                  value={filters.period}
                  onChange={(value) =>
                    update({ period: PERIOD_KINDS.find((kind) => kind === value) ?? 'THIS_MONTH' })
                  }
                  options={periodOptions}
                />
              )}
            </FormField>
            {filters.period === 'CUSTOM' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t('period.start')} error={startError} required>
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
                <FormField label={t('period.end')} error={endError} required>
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

        {withSchool ? (
          <FormField label={t('filters.school')} hint={t('filters.schoolHint')} optional>
            {(control) => (
              <SchoolPicker
                {...control}
                value={state.school}
                onChange={state.changeSchool}
                placeholder={t('filters.allSchools')}
              />
            )}
          </FormField>
        ) : null}

        {countryId ? (
          <AreaPicker
            countryId={countryId}
            value={state.area}
            onChange={state.changeArea}
            required={false}
            disableTerminal={false}
            hint={t('filters.areaHint')}
            narrowHint={t('filters.areaNarrowHint')}
          />
        ) : null}
      </div>

      {state.changed ? (
        <Button variant="ghost" size="sm" onClick={state.reset}>
          <RotateCcw aria-hidden className="size-3.5" />
          {t('filters.reset')}
        </Button>
      ) : null}
    </section>
  );
}
