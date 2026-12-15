import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { PageContainer, UnavailableRecord } from '@/components/shared';
import { Skeleton } from '@/components/ui';
import type { Exam } from '@/features/exams';
import { useActiveSchoolId } from '@/features/schools';

import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useAssignedExam } from '../hooks/useTeacherExams';
import { isExamUnavailable } from '../utils/exam-result';
import { RecordLoadError } from './RecordLoadError';

/**
 * One exam the Teacher is CURRENTLY an examiner of (`GET /exams/{id}`), for
 * the exam's pages: an exam the API refuses (no longer an examiner, ENDED,
 * unknown) or of another school is not shown; otherwise its page is rendered
 * with it, once loaded.
 */
export function AssignedExamGate({
  examId,
  children,
}: {
  examId: string;
  children: (exam: Exam) => ReactNode;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const schoolId = useActiveSchoolId();
  const exam = useAssignedExam(examId);

  if (
    schoolId === null ||
    isExamUnavailable(exam.error) ||
    (exam.data && exam.data.schoolId !== schoolId)
  ) {
    return (
      <UnavailableRecord
        title={t('exams.details.unavailableTitle')}
        description={t('exams.details.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.EXAMS}
        backLabel={t('exams.details.backToExams')}
      />
    );
  }
  if (exam.data) return children(exam.data);
  if (exam.isError) {
    return <RecordLoadError title={t('details.error', { ns: 'exams' })} query={exam} />;
  }
  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('dashboard.loading')}</span>
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
