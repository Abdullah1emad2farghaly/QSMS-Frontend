import { Info, KeyRound, Pencil, RotateCw, Unlink } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';

import {
  DangerZone,
  DetailRow,
  DetailSection,
  PageContainer,
  TemporaryPasswordDialog,
  UnavailableRecord,
} from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { EditAccountDialog } from '@/features/auth';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { TeacherGroupsSection } from '../components/TeacherGroupsSection';
import { TeacherProfileHeader } from '../components/TeacherProfileHeader';
import { UnlinkTeacherDialog } from '../components/UnlinkTeacherDialog';
import {
  useResetTeacherPassword,
  useTeacher,
  useTeacherGroups,
  useUpdateTeacher,
} from '../hooks/useTeachers';
import type { Teacher } from '../types/teacher.types';
import { isTeacherUnavailable, UPDATE_CODE_FIELDS } from '../utils/teacher-errors';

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
  const [dialog, setDialog] = useState<'edit' | 'password' | 'unlink' | null>(null);
  const update = useUpdateTeacher(teacher.id);
  const reset = useResetTeacherPassword(teacher.id);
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
        <DetailSection
          headingId="teacher-record"
          title={t('details.recordTitle')}
          aside={
            <Button variant="secondary" size="sm" onClick={() => setDialog('edit')}>
              <Pencil aria-hidden className="size-3.5" />
              {t('account.edit')}
            </Button>
          }
        >
          <dl className="divide-y divide-border">
            <DetailRow label={t('fields.name')}>{teacher.name}</DetailRow>
            <DetailRow label={t('fields.phone')}>
              <bdi dir="ltr">{teacher.phone}</bdi>
            </DetailRow>
            <DetailRow label={t('details.registeredAt')}>
              {formatDateTime(teacher.createdAt, language)}
            </DetailRow>
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
            <p className="flex min-w-0 flex-1 basis-56 gap-2 text-xs text-pretty text-muted-foreground">
              <Info aria-hidden className="mt-px size-3.5 shrink-0" />
              {t('details.accountNote')}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                reset.reset();
                setDialog('password');
              }}
            >
              <KeyRound aria-hidden className="size-3.5" />
              {t('account.password')}
            </Button>
          </div>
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
            <Button variant="danger-outline" onClick={() => setDialog('unlink')}>
              <Unlink aria-hidden className="size-4" />
              {t('unlink.open')}
            </Button>
          }
        />
      </div>

      <TeacherGroupsSection teacherId={teacher.id} language={language} />

      <EditAccountDialog
        open={dialog === 'edit'}
        onOpenChange={(open) => setDialog(open ? 'edit' : null)}
        title={t('account.editTitle')}
        name={teacher.name}
        phone={teacher.phone}
        save={update}
        codeFields={UPDATE_CODE_FIELDS}
      />
      <TemporaryPasswordDialog
        open={dialog === 'password'}
        onOpenChange={(open) => {
          setDialog(open ? 'password' : null);
          // The password is shown once: it is dropped from memory when the dialog closes.
          if (!open) reset.reset();
        }}
        name={teacher.name}
        password={reset.data?.temporaryPassword ?? null}
        pending={reset.isPending}
        error={reset.error}
        onIssue={() => reset.mutate()}
      />
      <UnlinkTeacherDialog
        teacher={teacher}
        open={dialog === 'unlink'}
        onOpenChange={(open) => setDialog(open ? 'unlink' : null)}
      />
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
