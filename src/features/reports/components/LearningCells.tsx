import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/lib/utils/format-number';

import type { AttendanceCounts, FulfilmentCounts } from '../types/report.types';

/** "18 of 20 present": the API's two counts, side by side (no rate is computed). */
export function AttendanceCell({ counts }: { counts: AttendanceCounts }) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  return (
    <span className="whitespace-nowrap">
      {t('cells.attendance', {
        present: formatNumber(counts.present, language),
        total: formatNumber(counts.total, language),
      })}
    </span>
  );
}

/** "12 of 15 fulfilled". */
export function FulfilmentCell({ counts }: { counts: FulfilmentCounts }) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  return (
    <span className="whitespace-nowrap">
      {t('cells.fulfilment', {
        fulfilled: formatNumber(counts.fulfilled, language),
        records: formatNumber(counts.records, language),
      })}
    </span>
  );
}
