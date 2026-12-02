import { useTranslation } from 'react-i18next';

import { LiveBadge, StatusBadge } from '@/components/ui';

import type { ExamStatus } from '../types/exam.types';
import { EXAM_STATUS_TONE } from '../utils/exam-display';

/** The status the API returned; a STARTED exam is shown as happening now. */
export function ExamStatusBadge({ status }: { status: ExamStatus }) {
  const { t } = useTranslation('exams');
  return status === 'STARTED' ? (
    <LiveBadge label={t('status.STARTED')} />
  ) : (
    <StatusBadge tone={EXAM_STATUS_TONE[status]} label={t(`status.${status}`)} />
  );
}
