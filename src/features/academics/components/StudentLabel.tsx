import { useTranslation } from 'react-i18next';

import { Skeleton } from '@/components/ui';
import { useStudent } from '@/features/students';

/**
 * A student's name: from the group's current members when known, otherwise
 * read from the student (`GET /students/{id}`), e.g. one who left the group.
 */
export function StudentLabel({
  studentId,
  names,
}: {
  studentId: string;
  names: ReadonlyMap<string, string>;
}) {
  const known = names.get(studentId);
  return known === undefined ? <FormerMemberName studentId={studentId} /> : <>{known}</>;
}

export function FormerMemberName({ studentId }: { studentId: string }) {
  const { t } = useTranslation('academics');
  const student = useStudent(studentId);
  if (student.data) return <>{student.data.fullName}</>;
  if (student.isError) return <>{t('attendance.unknownStudent')}</>;
  return <Skeleton className="inline-block h-4 w-32 align-middle" />;
}
