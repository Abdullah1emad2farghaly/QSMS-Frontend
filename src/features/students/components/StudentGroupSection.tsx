import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DetailSection } from '@/components/shared';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

import type { StudentWithGroup } from '../types/student.types';

const outlineLinkClassName =
  'inline-flex h-9 items-center rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * The group the student is in now (`groupId` / `groupName` of
 * `GET /students/{id}`). Joining, moving and leaving happen on the group's
 * page, so this section links there.
 */
export function StudentGroupSection({ student }: { student: StudentWithGroup }) {
  const { t } = useTranslation('students');
  const inGroup = student.groupId !== null;

  const hint = inGroup
    ? t('group.manageHint')
    : student.status === 'ACTIVE'
      ? t('group.joinHint')
      : student.status === 'INACTIVE'
        ? t('group.inactiveHint')
        : t('group.archivedHint');

  return (
    <DetailSection
      headingId="student-group"
      title={t('group.title')}
      aside={
        student.groupId !== null ? (
          <Link to={SCHOOL_AREA_ROUTES.group(student.groupId)} className={outlineLinkClassName}>
            {t('group.open')}
          </Link>
        ) : student.status === 'ACTIVE' ? (
          <Link to={SCHOOL_AREA_ROUTES.GROUPS} className={outlineLinkClassName}>
            {t('group.goToGroups')}
          </Link>
        ) : null
      }
    >
      <div className="flex items-start gap-3 px-5 py-4">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
        >
          <Users className="size-4" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-medium break-words">
            {inGroup ? (student.groupName ?? t('group.unnamed')) : t('group.none')}
          </p>
          <p className="text-sm text-pretty text-muted-foreground">{hint}</p>
        </div>
      </div>
    </DetailSection>
  );
}
