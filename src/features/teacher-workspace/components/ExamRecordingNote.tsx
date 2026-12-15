import { useTranslation } from 'react-i18next';

import { Alert } from '@/components/ui';
import type { Exam } from '@/features/exams';

import type { ExamRecording } from '../utils/exam-result';

/** When results can be recorded, from the exam's own status. */
export function ExamRecordingNote({ exam, recording }: { exam: Exam; recording: ExamRecording }) {
  const { t } = useTranslation('teacherWorkspace');
  if (recording === 'notStarted') return <Alert tone="info">{t('exams.details.notStarted')}</Alert>;
  if (recording === 'closed') return <Alert tone="info">{t('exams.details.closed')}</Alert>;
  return (
    <Alert tone="success">
      {exam.endAt === null ? t('exams.details.openNoEnd') : t('exams.details.open')}
    </Alert>
  );
}
