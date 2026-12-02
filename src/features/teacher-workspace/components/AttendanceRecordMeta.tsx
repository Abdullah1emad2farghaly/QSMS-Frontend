import { useTranslation } from 'react-i18next';

import { isCorrected, type AttendanceRecord } from '@/features/academics';
import { formatDateTime } from '@/lib/utils/format-date';

/** Who marked or last changed a record, and when, as the API keeps them; "Not marked yet" without one. */
export function AttendanceRecordMeta({
  record,
  language,
}: {
  record: AttendanceRecord | null;
  language: string;
}) {
  const { t } = useTranslation('academics');
  if (!record) return <>{t('attendance.notMarkedYet')}</>;
  return isCorrected(record) ? (
    <>
      {t('attendance.correctedBy', {
        role: t(`attendance.role.${record.updatedByRole}`),
        date: formatDateTime(record.updatedAt, language),
      })}
    </>
  ) : (
    <>
      {t('attendance.markedBy', {
        role: t(`attendance.role.${record.recordedByRole}`),
        date: formatDateTime(record.recordedAt, language),
      })}
    </>
  );
}
