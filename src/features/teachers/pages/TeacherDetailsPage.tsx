import { Info, RotateCw, Unlink } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';

import {
  DangerZone,
  DetailRow,
  DetailSection,
  PageContainer,
  UnavailableRecord,
} from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { TeacherGroupsSection } from '../components/TeacherGroupsSection';
import { TeacherProfileHeader } from '../components/TeacherProfileHeader';
import { UnlinkTeacherDialog } from '../components/UnlinkTeacherDialog';
import { useTeacher, useTeacherGroups } from '../hooks/useTeachers';
import type { Teacher } from '../types/teacher.types';
import { isTeacherUnavailable } from '../utils/teacher-errors';

/** What the registration answered (`accountCreated`), carried once in the navigation state. */
function registrationOutcome(state: unknown): 'new-account' | 'existing-account' | null {
  if (typeof state !== 'object' || state === null || !('registered' in state)) return null;
  const { registered } = state;
  return registered === 'new-account' || registered === 'existing-account' ? registered : null;
}

function TeacherDetails({ teacher }: { teacher: Teacher }) {
  const { t, i18n } = useTranslation('teachers');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const outcome = registrationOutcome(useLocation().state);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  // The same query as the groups section (one request), kept to this school.
  const groups = useTeacherGroups(teacher.id);
  const activeGroups = groups.data?.filter((group) => group.status === 'ACTIVE') ?? [];
  const live = activeGroups.some((group) => group.sessionState === 'OPEN');

  return (
    <PageContainer>
      {outcome ? (
        <Alert tone="success" title={t(`register.outcome.${outcome}.title`)} className="mb-6">
          {t(`register.outcome.${outcome}.body`)}
        </Alert>
      ) : null}

      <TeacherProfileHeader teacher={teacher} language={language} live={live} />
      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <DetailSection headingId="teacher-record" title={t('details.recordTitle')}>
          <dl className="divide-y divide-border">
            <DetailRow label={t('fields.name')}>{teacher.name}</DetailRow>
            <DetailRow label={t('fields.phone')}>
              <bdi dir="ltr">{teacher.phone}</bdi>
            </DetailRow>
            <DetailRow label={t('details.registeredAt')}>
              {formatDateTime(teacher.createdAt, language)}
            </DetailRow>
          </dl>
          <p className="flex gap-2 border-t border-border px-5 py-3 text-xs text-pretty text-muted-foreground">
            <Info aria-hidden className="mt-px size-3.5 shrink-0" />
            {t('details.accountNote')}
          </p>
        </DetailSection>

        <DangerZone
          headingId="teacher-unlink"
          title={t('unlink.sectionTitle')}
          description={t('unlink.sectionDescription')}
          warning={
            activeGroups.length > 0
              ? t('unlink.blocked', {
                  count: activeGroups.length,
                  formatted: formatNumber(activeGroups.length, language),
                })
              : null
          }
          action={
            <Button variant="danger-outline" onClick={() => setUnlinkOpen(true)}>
              <Unlink aria-hidden className="size-4" />
              {t('unlink.open')}
            </Button>
          }
        />
      </div>

      <TeacherGroupsSection teacherId={teacher.id} language={language} />

      <UnlinkTeacherDialog teacher={teacher} open={unlinkOpen} onOpenChange={setUnlinkOpen} />
    </PageContainer>
  );
}

/**
 * One Teacher of the active school (`GET /teachers/{id}`). A Teacher the API
 * refuses, or one not linked to the ACTIVE school, is not shown.
 */
export default function TeacherDetailsPage() {
  const { t } = useTranslation('teachers');
  const { teacherId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const teacher = useTeacher(teacherId);

  const unavailable = (
    <UnavailableRecord
      title={t('details.unavailableTitle')}
      description={t('details.unavailableDescription')}
      backTo={SCHOOL_AREA_ROUTES.TEACHERS}
      backLabel={t('details.backToList')}
    />
  );

  if (schoolId === null || isTeacherUnavailable(teacher.error)) return unavailable;
  if (teacher.data && !teacher.data.schoolIds.includes(schoolId)) return unavailable;
  if (teacher.data) return <TeacherDetails teacher={teacher.data} />;

  if (teacher.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('details.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={teacher.isFetching}
              onClick={() => void teacher.refetch()}
            >
              {teacher.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(teacher.error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-52 rounded-2xl" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
