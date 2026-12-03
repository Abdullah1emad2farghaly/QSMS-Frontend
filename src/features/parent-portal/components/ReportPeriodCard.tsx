import { useTranslation } from 'react-i18next';

import { PeriodFields, type PeriodProblem, type PeriodValue } from '@/features/reports';

/** The report's period, in its own card above the report. */
export function ReportPeriodCard({
  value,
  problem,
  onChange,
}: {
  value: PeriodValue;
  problem: PeriodProblem;
  onChange: (patch: Partial<PeriodValue>) => void;
}) {
  const { t } = useTranslation('reports');
  return (
    <section
      aria-label={t('filters.label')}
      className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <PeriodFields value={value} problem={problem} onChange={onChange} />
    </section>
  );
}
