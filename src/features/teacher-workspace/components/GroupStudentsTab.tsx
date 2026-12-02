import type { ColumnDef } from '@tanstack/react-table';
import { RotateCw, UsersRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import {
  Alert,
  Button,
  Combobox,
  DataTable,
  FormField,
  Pagination,
  StatusBadge,
  type ComboboxOption,
} from '@/components/ui';
import type { GroupMember, GroupWithSessionState } from '@/features/groups';
import { STUDENT_STATUSES, StudentStatusBadge, type StudentStatus } from '@/features/students';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { GROUP_PAGE_SIZE } from '../constants/query-keys';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useGroupStudents } from '../hooks/useTeacherGroup';
import { GROUP_STUDENT_SORTS, type GroupStudentSort } from '../types/teacher-workspace.types';

const isStudentStatus = (value: string): value is StudentStatus =>
  STUDENT_STATUSES.some((status) => status === value);

/** `GroupStudent.status` is a plain string in Swagger: a known one gets its badge, anything else is shown as stored. */
function MemberStatus({ status }: { status: string }) {
  return isStudentStatus(status) ? (
    <StudentStatusBadge status={status} />
  ) : (
    <StatusBadge tone="neutral" label={status} />
  );
}

/**
 * The students in the group now (`GET /groups/{id}/students`), server-paged
 * and sorted by when they joined it. Each opens the Teacher's view of the
 * student. Read only: membership is managed by the School Manager.
 */
export function GroupStudentsTab({ group }: { group: GroupWithSessionState }) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<GroupStudentSort>('assignedAt');
  const params = useMemo(() => ({ page, pageSize: GROUP_PAGE_SIZE, sort }), [page, sort]);
  const students = useGroupStudents(group.id, params);
  const data = students.data;

  const sortOptions = useMemo<ComboboxOption[]>(
    () =>
      GROUP_STUDENT_SORTS.map((value) => ({
        value,
        label: t(`members.sort.${value}`, { ns: 'groups' }),
      })),
    [t],
  );

  const columns = useMemo<ColumnDef<GroupMember, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('members.columns.student', { ns: 'groups' }),
        cell: ({ row }) => (
          <Link
            to={TEACHER_AREA_ROUTES.student(group.id, row.original.studentId)}
            className="font-medium break-words text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {row.original.fullName}
          </Link>
        ),
      },
      {
        id: 'status',
        header: t('members.columns.status', { ns: 'groups' }),
        cell: ({ row }) => <MemberStatus status={row.original.status} />,
      },
      {
        id: 'assignedAt',
        header: t('members.columns.assignedAt', { ns: 'groups' }),
        cell: ({ row }) => (
          <time dateTime={row.original.assignedAt} className="tabular-nums">
            {formatDate(row.original.assignedAt, language)}
          </time>
        ),
      },
    ],
    [t, language, group.id],
  );

  const total = data?.meta.total;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t('members.count', {
                ns: 'groups',
                count: total,
                formatted: formatNumber(total, language),
              })}
        </p>
        <div className="sm:w-56">
          <FormField label={t('members.sortLabel', { ns: 'groups' })}>
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) => {
                  setSort(
                    GROUP_STUDENT_SORTS.find((candidate) => candidate === value) ?? 'assignedAt',
                  );
                  setPage(1);
                }}
                options={sortOptions}
              />
            )}
          </FormField>
        </div>
      </div>

      {students.isError && !data ? (
        <Alert
          tone="danger"
          title={t('members.error', { ns: 'groups' })}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={students.isFetching}
              onClick={() => void students.refetch()}
            >
              {students.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(students.error)}
        </Alert>
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          getRowId={(member) => member.studentId}
          getRowHref={(member) => TEACHER_AREA_ROUTES.student(group.id, member.studentId)}
          caption={t('members.caption', { ns: 'groups', name: group.name })}
          loading={students.isPending}
          className={students.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
          empty={
            <EmptyState
              icon={UsersRound}
              title={t('group.students.emptyTitle')}
              description={t('group.students.emptyDescription')}
            />
          }
        />
      )}

      {data ? (
        <Pagination
          page={page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          disabled={students.isFetching}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
