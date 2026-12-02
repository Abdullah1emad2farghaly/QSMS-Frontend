import { IdCard, RotateCw, UserRound, UsersRound } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { PageContainer, ProfileHeader, UnavailableRecord } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  FormField,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type ComboboxOption,
} from '@/components/ui';
import { StudentExamHistory } from '@/features/exams';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { StudentStatusBadge, useStudent, type StudentWithGroup } from '@/features/students';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatNumber } from '@/lib/utils/format-number';

import { AttendanceHistory, EvaluationHistory, StudyHistory } from '../components/HistoryLists';
import {
  useStudentAttendance,
  useStudentEvaluations,
  useStudentStudy,
} from '../hooks/useAcademics';
import { HISTORY_SORTS, type HistoryParams, type HistorySort } from '../types/academics.types';

const TABS = ['attendance', 'memorization', 'revision', 'evaluations', 'exams'] as const;
type Tab = (typeof TABS)[number];
const isTab = (value: string | null): value is Tab =>
  value !== null && (TABS as readonly string[]).includes(value);
const PAGE_SIZE = 20;

const outlineLinkClassName =
  'inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function StudentRecord({ student, schoolId }: { student: StudentWithGroup; schoolId: string }) {
  const { t, i18n } = useTranslation('academics');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, get, update } = useListSearchParams<HistorySort>({
    sorts: HISTORY_SORTS,
    defaultSort: '-scheduledStart',
  });
  const requested = get('tab');
  const tab: Tab = isTab(requested) ? requested : 'attendance';
  const params = useMemo<HistoryParams>(() => ({ page, pageSize: PAGE_SIZE, sort }), [page, sort]);

  // Only the open tab is read; each keeps the API's pagination and sort.
  const attendance = useStudentAttendance(student.id, params, { enabled: tab === 'attendance' });
  const memorization = useStudentStudy('memorization', student.id, params, {
    enabled: tab === 'memorization',
  });
  const revision = useStudentStudy('revision', student.id, params, {
    enabled: tab === 'revision',
  });
  const evaluations = useStudentEvaluations(student.id, params, {
    enabled: tab === 'evaluations',
  });
  const current = tab === 'exams' ? null : { attendance, memorization, revision, evaluations }[tab];
  // The exams history counts its own pages.
  const total = current?.data?.meta.total;

  const sortOptions = useMemo<ComboboxOption[]>(
    () => HISTORY_SORTS.map((value) => ({ value, label: t(`history.sort.${value}`) })),
    [t],
  );
  const onPageChange = (next: number) => update({ page: next });
  const listProps = { schoolId, language, page, onPageChange };

  return (
    <PageContainer>
      <ProfileHeader
        name={student.fullName}
        role={t('record.role')}
        badges={<StudentStatusBadge status={student.status} />}
        facts={[
          {
            icon: IdCard,
            label: t('record.nationalId'),
            value: (
              <bdi dir="ltr" className="tabular-nums">
                {student.nationalId}
              </bdi>
            ),
          },
          {
            icon: UsersRound,
            label: t('record.group'),
            value:
              student.groupId === null ? (
                t('record.noGroup')
              ) : (
                <Link
                  to={SCHOOL_AREA_ROUTES.group(student.groupId)}
                  className="font-medium text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {student.groupName ?? t('record.unnamedGroup')}
                </Link>
              ),
          },
        ]}
        actions={
          <Link to={SCHOOL_AREA_ROUTES.student(student.id)} className={outlineLinkClassName}>
            <UserRound aria-hidden className="size-4" />
            {t('record.profile')}
          </Link>
        }
      />

      <Tabs
        value={tab}
        onValueChange={(value) => update({ extra: { tab: value === 'attendance' ? null : value } })}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <TabsList aria-label={t('record.tabsLabel')} className="lg:flex-1">
            {TABS.map((value) => (
              <TabsTrigger key={value} value={value}>
                {t(`record.tabs.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="w-full sm:max-w-60">
            <FormField label={t('history.sortLabel')}>
              {(control) => (
                <Combobox
                  {...control}
                  value={sort}
                  onChange={(value) =>
                    update({
                      sort:
                        HISTORY_SORTS.find((candidate) => candidate === value) ?? '-scheduledStart',
                    })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
          </div>
        </div>

        <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t('history.count', { count: total, formatted: formatNumber(total, language) })}
        </p>

        <TabsContent value="attendance" className="pt-3">
          <AttendanceHistory query={attendance} {...listProps} />
        </TabsContent>
        <TabsContent value="memorization" className="pt-3">
          <StudyHistory kind="memorization" query={memorization} {...listProps} />
        </TabsContent>
        <TabsContent value="revision" className="pt-3">
          <StudyHistory kind="revision" query={revision} {...listProps} />
        </TabsContent>
        <TabsContent value="evaluations" className="pt-3">
          <EvaluationHistory query={evaluations} {...listProps} />
        </TabsContent>
        <TabsContent value="exams" className="pt-3">
          <StudentExamHistory
            studentId={student.id}
            schoolId={schoolId}
            page={page}
            sort={sort === 'scheduledStart' ? 'startAt' : '-startAt'}
            onPageChange={onPageChange}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

/**
 * A student's attendance and academic record (`/school/students/:id/record`):
 * attendance, memorization, revision and evaluations, newest session first,
 * each page as the API returns it. Read-only: records are made in sessions. A
 * student of another school, or one the API refuses, is not shown.
 */
export default function StudentRecordPage() {
  const { t } = useTranslation('academics');
  const { studentId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const student = useStudent(studentId);

  const unavailable = (
    <UnavailableRecord
      title={t('record.unavailableTitle')}
      description={t('record.unavailableDescription')}
      backTo={SCHOOL_AREA_ROUTES.STUDENTS}
      backLabel={t('record.backToStudents')}
    />
  );

  if (
    schoolId === null ||
    hasErrorCode(student.error, 'STUDENT_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED')
  ) {
    return unavailable;
  }
  if (student.data && student.data.schoolId !== schoolId) return unavailable;
  if (student.data) return <StudentRecord student={student.data} schoolId={schoolId} />;

  if (student.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('record.error')}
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
        <Skeleton className="h-11 w-full max-w-md" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
