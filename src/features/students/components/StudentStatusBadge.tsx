import { useTranslation } from 'react-i18next';

import { StatusBadge } from '@/components/ui';

import type { StudentStatus } from '../types/student.types';
import { STUDENT_STATUS_TONE } from '../utils/student-display';

export function StudentStatusBadge({
  status,
  className,
}: {
  status: StudentStatus;
  className?: string;
}) {
  const { t } = useTranslation('students');
  return (
    <StatusBadge
      tone={STUDENT_STATUS_TONE[status]}
      label={t(`status.${status}`)}
      className={className}
    />
  );
}
