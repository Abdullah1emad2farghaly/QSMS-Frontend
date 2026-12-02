import { CalendarDays, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { PageContainer, ProfileHeader, UnavailableRecord } from '@/components/shared';
import { Alert, Skeleton } from '@/components/ui';
import { StudentStatusBadge } from '@/features/students';
import { useActiveSchoolId } from '@/features/schools';
import { formatCalendarDate } from '@/lib/utils/format-date';

import { RecordLoadError } from '../components/RecordLoadError';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useGroupStudent, useTeacherGroup } from '../hooks/useTeacherGroup';
import { isRecordUnavailable } from '../utils/session-rules';

/**
 * A student of one of the Teacher's groups, as the API shows it to a Teacher
 * (`GET /students/{id}`, the minimal view: name, status, join date). The API
 * only answers for a student in a group the caller teaches; the group in the
 * address is read too (`GET /groups/{id}`) to name it and keep it to the
 * active school.
 */
export default function TeacherStudentPage() {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { groupId = '', studentId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const group = useTeacherGroup(groupId);
  const student = useGroupStudent(groupId, studentId);

  if (
    schoolId === null ||
    isRecordUnavailable(student.error) ||
    isRecordUnavailable(group.error) ||
    (student.data && student.data.schoolId !== schoolId) ||
    (group.data && group.data.schoolId !== schoolId)
  ) {
    return (
      <UnavailableRecord
        title={t('student.unavailableTitle')}
        description={t('student.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.group(groupId)}
        backLabel={t('student.backToGroup')}
      />
    );
  }

  if (student.data) {
    const record = student.data;
    return (
      <PageContainer>
        <ProfileHeader
          name={record.fullName}
          role={t('student.role')}
          badges={<StudentStatusBadge status={record.status} />}
          facts={[
            {
              icon: CalendarDays,
              label: t('student.facts.joinDate'),
              value: (
                <time dateTime={record.joinDate}>
                  {t('student.joined', {
                    date: formatCalendarDate(record.joinDate, language, 'medium'),
                  })}
                </time>
              ),
            },
            ...(group.data
              ? [
                  {
                    icon: UsersRound,
                    label: t('student.facts.group'),
                    value: (
                      <Link
                        to={TEACHER_AREA_ROUTES.group(group.data.id)}
                        className="min-w-0 rounded-sm break-words text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {group.data.name}
                      </Link>
                    ),
                  },
                ]
              : []),
          ]}
        />
        <Alert tone="info">{t('student.notice')}</Alert>
      </PageContainer>
    );
  }

  if (student.isError) return <RecordLoadError title={t('student.error')} query={student} />;

  return (
    <PageContainer>
      <div role="status" className="space-y-4">
        <span className="sr-only">{t('dashboard.loading')}</span>
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    </PageContainer>
  );
}
