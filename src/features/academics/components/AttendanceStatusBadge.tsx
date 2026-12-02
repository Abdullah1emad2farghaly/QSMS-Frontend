import { useTranslation } from 'react-i18next';

import { StatusBadge } from '@/components/ui';

import type { AttendanceStatus } from '../types/academics.types';
import { ATTENDANCE_TONE } from '../utils/academics-display';

/** PRESENT / ABSENT, or "Not marked" when there is no record (nothing marks a student by itself). */
export function AttendanceStatusBadge({ status }: { status: AttendanceStatus | null }) {
  const { t } = useTranslation('academics');
  return status === null ? (
    <StatusBadge tone="neutral" label={t('attendance.status.UNMARKED')} />
  ) : (
    <StatusBadge tone={ATTENDANCE_TONE[status]} label={t(`attendance.status.${status}`)} />
  );
}
