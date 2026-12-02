import { CalendarDays, RefreshCw, School } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ProfileHeader, type ProfileFact } from '@/components/shared';
import { Button, LiveBadge } from '@/components/ui';
import { formatCalendarDate } from '@/lib/utils/format-date';

import type { BusinessMoment } from '../types/teacher-workspace.types';
import { partOfDay } from '../utils/business-clock';

interface TeacherWelcomeProps {
  /** The Teacher's name: the API's once loaded, the session's until then. */
  name: string;
  /** The ACTIVE school's name from the confirmed session (`null` when unresolved). */
  schoolName: string | null;
  now: BusinessMoment;
  language: string;
  /** A session of this Teacher is open or in progress in this school right now. */
  teachingNow: boolean;
  onRefresh: () => void;
  refreshing: boolean;
}

/**
 * Top of the Teacher's home: a greeting for the time of day (business zone),
 * the name as the page's `h1`, today's business date and the school this
 * page is about, and a Refresh for every section at once.
 */
export function TeacherWelcome({
  name,
  schoolName,
  now,
  language,
  teachingNow,
  onRefresh,
  refreshing,
}: TeacherWelcomeProps) {
  const { t } = useTranslation('teacherWorkspace');

  const facts: ProfileFact[] = [
    {
      icon: CalendarDays,
      label: t('dashboard.facts.date'),
      value: <time dateTime={now.date}>{formatCalendarDate(now.date, language)}</time>,
    },
    ...(schoolName
      ? [
          {
            icon: School,
            label: t('dashboard.facts.school'),
            value: <span className="min-w-0 break-words">{schoolName}</span>,
          },
        ]
      : []),
  ];

  return (
    <ProfileHeader
      name={name}
      role={t(`dashboard.greeting.${partOfDay(now.time)}`)}
      badges={teachingNow ? <LiveBadge label={t('profile.live', { ns: 'teachers' })} /> : null}
      facts={facts}
      actions={
        <Button variant="secondary" size="sm" onClick={onRefresh} loading={refreshing}>
          {refreshing ? null : <RefreshCw aria-hidden className="size-3.5" />}
          {t('dashboard.refresh')}
        </Button>
      }
    />
  );
}
