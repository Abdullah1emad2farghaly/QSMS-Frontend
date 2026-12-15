import {
  Archive,
  CalendarDays,
  ClipboardList,
  IdCard,
  Pencil,
  Power,
  PowerOff,
  RotateCw,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams } from 'react-router';

import {
  DetailRow,
  DetailSection,
  PageContainer,
  ProfileHeader,
  ReportLink,
  UnavailableRecord,
} from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { AddressDetails } from '@/features/parents';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate, formatDateTime } from '@/lib/utils/format-date';

import { EditStudentDialog } from '../components/EditStudentDialog';
import { StudentGroupSection } from '../components/StudentGroupSection';
import { StudentHistorySection } from '../components/StudentHistorySection';
import { StudentParentSection } from '../components/StudentParentSection';
import { StudentStatusBadge } from '../components/StudentStatusBadge';
import { StudentTransitionDialog } from '../components/StudentTransitionDialog';
import { useStudent } from '../hooks/useStudents';
import type {
  RegistrationOutcome,
  StudentTransition,
  StudentWithGroup,
} from '../types/student.types';
import { canEditStudent, transitionsFor } from '../utils/student-display';
import { isStudentUnavailable } from '../utils/student-errors';

const TRANSITION_ICON = { deactivate: PowerOff, reactivate: Power, archive: Archive } as const;
const TRANSITION_VARIANT = {
  deactivate: 'danger-outline',
  reactivate: 'primary',
  archive: 'danger-outline',
} as const;

/** What the registration answered about the Parent (0.88.0), carried once in the navigation state. */
function registrationOutcome(state: unknown): RegistrationOutcome | null {
  if (typeof state !== 'object' || state === null || !('registration' in state)) return null;
  const { registration } = state;
  if (typeof registration !== 'object' || registration === null) return null;
  const created =
    'parentAccountCreated' in registration && registration.parentAccountCreated === true;
  const linked =
    'parentLinkedToSchool' in registration && registration.parentLinkedToSchool === true;
  return { parentAccountCreated: created, parentLinkedToSchool: linked };
}

function StudentDetails({ student }: { student: StudentWithGroup }) {
  const { t, i18n } = useTranslation('students');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [dialog, setDialog] = useState<StudentTransition | 'edit' | null>(null);
  const transitions = transitionsFor(student.status);
  // A new account says how the Parent signs in; a Parent linked from another school says so.
  const outcome = registrationOutcome(useLocation().state);
  const notice = outcome?.parentAccountCreated
    ? 'newAccount'
    : outcome?.parentLinkedToSchool
      ? 'linked'
      : null;

  return (
    <PageContainer>
      {notice ? (
        <Alert tone="success" title={t(`register.outcome.${notice}.title`)} className="mb-6">
          {t(`register.outcome.${notice}.body`)}
        </Alert>
      ) : null}
      <ProfileHeader
        name={student.fullName}
        role={t('profile.role')}
        badges={<StudentStatusBadge status={student.status} />}
        facts={[
          {
            icon: IdCard,
            label: t('fields.nationalId'),
            value: (
              <bdi dir="ltr" className="tabular-nums">
                {student.nationalId}
              </bdi>
            ),
          },
          {
            icon: CalendarDays,
            label: t('fields.joinDate'),
            value: t('profile.joinedOn', {
              date: formatCalendarDate(student.joinDate, language, 'medium'),
            }),
          },
          {
            icon: UsersRound,
            label: t('group.title'),
            value:
              student.groupId === null
                ? t('group.none')
                : (student.groupName ?? t('group.unnamed')),
          },
        ]}
        actions={
          <>
            <Link
              to={SCHOOL_AREA_ROUTES.studentRecord(student.id)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <ClipboardList aria-hidden className="size-4" />
              {t('record.open')}
            </Link>
            <ReportLink to={SCHOOL_AREA_ROUTES.reportOn('student', student.id)} />
            {canEditStudent(student.status) ? (
              <Button variant="secondary" onClick={() => setDialog('edit')}>
                <Pencil aria-hidden className="size-4" />
                {t('edit.open')}
              </Button>
            ) : null}
            {transitions.map((transition) => {
              const Icon = TRANSITION_ICON[transition];
              return (
                <Button
                  key={transition}
                  variant={TRANSITION_VARIANT[transition]}
                  onClick={() => setDialog(transition)}
                >
                  <Icon aria-hidden className="size-4" />
                  {t(`transition.${transition}.open`)}
                </Button>
              );
            })}
          </>
        }
      />

      <div className="space-y-6">
        {student.status === 'ARCHIVED' ? (
          <Alert tone="info">{t('details.archivedNotice')}</Alert>
        ) : null}
        {student.status === 'INACTIVE' ? (
          <Alert tone="warning">{t('details.inactiveNotice')}</Alert>
        ) : null}
        {student.gender === null && canEditStudent(student.status) ? (
          <Alert
            tone="info"
            action={
              <Button variant="secondary" size="sm" onClick={() => setDialog('edit')}>
                <Pencil aria-hidden className="size-3.5" />
                {t('details.setGender')}
              </Button>
            }
          >
            {t('details.genderMissing')}
          </Alert>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <DetailSection headingId="student-record" title={t('details.recordTitle')}>
              <dl className="divide-y divide-border">
                <DetailRow label={t('fields.fullName')}>{student.fullName}</DetailRow>
                <DetailRow label={t('fields.nationalId')}>
                  <bdi dir="ltr" className="tabular-nums">
                    {student.nationalId}
                  </bdi>
                </DetailRow>
                <DetailRow label={t('fields.gender')}>
                  {student.gender === null ? (
                    <span className="text-muted-foreground">{t('gender.unset')}</span>
                  ) : (
                    t(`gender.${student.gender}`)
                  )}
                </DetailRow>
                <DetailRow label={t('fields.joinDate')}>
                  <time dateTime={student.joinDate}>
                    {formatCalendarDate(student.joinDate, language)}
                  </time>
                </DetailRow>
                <DetailRow label={t('details.registeredAt')}>
                  {formatDateTime(student.createdAt, language)}
                </DetailRow>
                <DetailRow label={t('details.updatedAt')}>
                  {formatDateTime(student.updatedAt, language)}
                </DetailRow>
              </dl>
            </DetailSection>

            <StudentHistorySection studentId={student.id} language={language} />
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-4">
            <StudentGroupSection student={student} />
            <StudentParentSection parentId={student.parentId} />
            <DetailSection
              headingId="student-address"
              title={t('details.addressTitle')}
              description={t('details.addressDescription')}
              aside={
                <Link
                  to={SCHOOL_AREA_ROUTES.parent(student.parentId)}
                  className="inline-flex h-9 items-center rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {t('details.changeAtParent')}
                </Link>
              }
            >
              <dl className="divide-y divide-border">
                <AddressDetails address={student.address} language={language} />
              </dl>
            </DetailSection>
          </div>
        </div>
      </div>

      {canEditStudent(student.status) ? (
        <EditStudentDialog
          student={student}
          open={dialog === 'edit'}
          onOpenChange={(open) => setDialog(open ? 'edit' : null)}
        />
      ) : null}
      {transitions.map((transition) => (
        <StudentTransitionDialog
          key={transition}
          student={student}
          transition={transition}
          open={dialog === transition}
          onOpenChange={(open) => setDialog(open ? transition : null)}
        />
      ))}
    </PageContainer>
  );
}

/**
 * One student of the active school (`GET /students/{id}`). A student the API
 * refuses, or of another school (the API also serves the caller's other
 * schools), is not shown.
 */
export default function StudentDetailsPage() {
  const { t } = useTranslation('students');
  const { studentId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const student = useStudent(studentId);

  const unavailable = (
    <UnavailableRecord
      title={t('details.unavailableTitle')}
      description={t('details.unavailableDescription')}
      backTo={SCHOOL_AREA_ROUTES.STUDENTS}
      backLabel={t('details.backToList')}
    />
  );

  if (schoolId === null || isStudentUnavailable(student.error)) return unavailable;
  if (student.data && student.data.schoolId !== schoolId) return unavailable;
  if (student.data) return <StudentDetails student={student.data} />;

  if (student.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('details.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={student.isFetching}
              onClick={() => void student.refetch()}
            >
              {student.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(student.error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-48 rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 rounded-2xl lg:col-span-8" />
          <Skeleton className="h-72 rounded-2xl lg:col-span-4" />
        </div>
      </div>
    </PageContainer>
  );
}
