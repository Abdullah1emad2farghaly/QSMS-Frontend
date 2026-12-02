import { CalendarDays, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { CallLink, ProfileHeader, ReportLink } from '@/components/shared';
import { LiveBadge } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { formatDate } from '@/lib/utils/format-date';

import type { Teacher } from '../types/teacher.types';

/**
 * The top of a Teacher's page: role, name (`h1`), phone and registration
 * date, a call action, and "Teaching now" while one of their groups in THIS
 * school is in session.
 */
export function TeacherProfileHeader({
  teacher,
  language,
  live,
}: {
  teacher: Teacher;
  language: string;
  live: boolean;
}) {
  const { t } = useTranslation('teachers');
  return (
    <ProfileHeader
      name={teacher.name}
      role={t('profile.role')}
      badges={live ? <LiveBadge label={t('profile.live')} /> : null}
      facts={[
        {
          icon: Phone,
          label: t('fields.phone'),
          value: (
            <bdi dir="ltr" className="tabular-nums">
              {teacher.phone}
            </bdi>
          ),
        },
        {
          icon: CalendarDays,
          label: t('details.registeredAt'),
          value: t('profile.registeredOn', { date: formatDate(teacher.createdAt, language) }),
        },
      ]}
      actions={
        <>
          <CallLink phone={teacher.phone} label={t('profile.call')} />
          <ReportLink to={SCHOOL_AREA_ROUTES.reportOn('teacher', teacher.id)} />
        </>
      }
    />
  );
}
