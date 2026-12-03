import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { formatBusinessDate, type ReportPeriod } from '@/features/reports';
import { formatDateTime } from '@/lib/utils/format-date';

/** What the API covered (its period, as it resolved it) and when it produced the report. */
export function ReportCoverage({
  period,
  generatedAt,
}: {
  period: ReportPeriod;
  generatedAt: string;
}) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const covered =
    period.startDate && period.endDate
      ? t('covered.range', {
          from: formatBusinessDate(period.startDate, language),
          to: formatBusinessDate(period.endDate, language),
        })
      : t('covered.allTime');

  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      <Info aria-hidden className="size-4 shrink-0" />
      <span>{covered}</span>
      <span aria-hidden>·</span>
      <span>{t('covered.generated', { time: formatDateTime(generatedAt, language) })}</span>
    </p>
  );
}
