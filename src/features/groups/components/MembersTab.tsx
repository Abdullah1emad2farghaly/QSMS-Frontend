import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowRightLeft,
  History,
  MoreHorizontal,
  RotateCw,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import {
  Alert,
  Button,
  Combobox,
  ConfirmDialog,
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  FormField,
  Pagination,
  type ComboboxOption,
  type DataTableColumnMeta,
} from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { STUDENT_STATUSES, StudentStatusBadge, type StudentStatus } from '@/features/students';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGroupMembers, useRemoveMember } from '../hooks/useGroupMembers';
import type { Group, GroupMember, MemberSort } from '../types/group.types';
import { AddMemberDialog, AssignmentsDialog, MoveMemberDialog } from './MemberDialogs';

const MEMBER_PAGE_SIZE = 20;
const cellClass = (className: string): DataTableColumnMeta => ({ className });
const MEMBER_SORTS: readonly MemberSort[] = ['assignedAt', '-assignedAt'];

const isStudentStatus = (value: string): value is StudentStatus =>
  (STUDENT_STATUSES as readonly string[]).includes(value);

type MemberDialog =
  | { kind: 'move' | 'remove' | 'periods'; member: GroupMember }
  | { kind: 'add' }
  | null;

/**
 * The students in the group now (`GET /groups/{id}/students`), and what the
 * API lets the School Manager do with them: add an ACTIVE student of the
 * school, move one to another ACTIVE group, take one out, and read a student's
 * periods in groups. An ARCHIVED group has no students and offers nothing.
 */
export function MembersTab({ group }: { group: Group }) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<MemberSort>('assignedAt');
  const params = useMemo(() => ({ page, pageSize: MEMBER_PAGE_SIZE, sort }), [page, sort]);
  const members = useGroupMembers(group.id, params);
  const remove = useRemoveMember(group.id);
  const [dialog, setDialog] = useState<MemberDialog>(null);
  const editable = group.status === 'ACTIVE';
  const data = members.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!members.isPlaceholderData && lastPage > 0 && page > lastPage) setPage(lastPage);
  }, [lastPage, page, members.isPlaceholderData]);

  const sortOptions = useMemo<ComboboxOption[]>(
    () => MEMBER_SORTS.map((value) => ({ value, label: t(`members.sort.${value}`) })),
    [t],
  );

  const columns = useMemo<ColumnDef<GroupMember, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('members.columns.student'),
        cell: ({ row }) => (
          <Link
            to={SCHOOL_AREA_ROUTES.student(row.original.studentId)}
            className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {row.original.fullName}
          </Link>
        ),
      },
      {
        id: 'status',
        header: t('members.columns.status'),
        cell: ({ row }) =>
          isStudentStatus(row.original.status) ? (
            <StudentStatusBadge status={row.original.status} />
          ) : (
            row.original.status
          ),
      },
      {
        id: 'assignedAt',
        header: t('members.columns.assignedAt'),
        meta: cellClass('whitespace-nowrap text-muted-foreground'),
        cell: ({ row }) => (
          <time dateTime={row.original.assignedAt}>
            {formatDate(row.original.assignedAt, language)}
          </time>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">{t('members.columns.actions')}</span>,
        meta: cellClass('w-12 text-end'),
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('members.actionsFor', { student: row.original.fullName })}
              className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <MoreHorizontal aria-hidden className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {editable ? (
                <DropdownMenuItem
                  icon={<ArrowRightLeft className="size-4" />}
                  onSelect={() => setDialog({ kind: 'move', member: row.original })}
                >
                  {t('members.move')}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                icon={<History className="size-4" />}
                onSelect={() => setDialog({ kind: 'periods', member: row.original })}
              >
                {t('members.periods')}
              </DropdownMenuItem>
              {editable ? (
                <DropdownMenuItem
                  icon={<UserMinus className="size-4" />}
                  onSelect={() => setDialog({ kind: 'remove', member: row.original })}
                >
                  {t('members.remove')}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, language, editable],
  );

  const total = data?.meta.total;
  const memberIds = (data?.items ?? []).map((member) => member.studentId);
  const selected = dialog && dialog.kind !== 'add' ? dialog.member : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t('members.count', { count: total, formatted: formatNumber(total, language) })}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <FormField label={t('members.sortLabel')} className="sm:w-56">
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) => {
                  setSort(MEMBER_SORTS.find((candidate) => candidate === value) ?? 'assignedAt');
                  setPage(1);
                }}
                options={sortOptions}
              />
            )}
          </FormField>
          {editable ? (
            <Button onClick={() => setDialog({ kind: 'add' })}>
              <UserPlus aria-hidden className="size-4" />
              {t('members.add')}
            </Button>
          ) : null}
        </div>
      </div>

      {members.isError && !data ? (
        <Alert
          tone="danger"
          title={t('members.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={members.isFetching}
              onClick={() => void members.refetch()}
            >
              {members.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(members.error)}
        </Alert>
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          getRowId={(member) => member.studentId}
          caption={t('members.caption', { name: group.name })}
          loading={members.isPending}
          className={members.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
          empty={
            <EmptyState
              icon={Users}
              title={editable ? t('members.emptyTitle') : t('members.archivedEmptyTitle')}
              description={
                editable ? t('members.emptyDescription') : t('members.archivedEmptyDescription')
              }
            />
          }
        />
      )}

      {data ? (
        <Pagination
          page={page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          disabled={members.isFetching}
          onPageChange={setPage}
        />
      ) : null}

      {editable ? (
        <AddMemberDialog
          group={group}
          memberIds={memberIds}
          open={dialog?.kind === 'add'}
          onOpenChange={(open) => setDialog(open ? { kind: 'add' } : null)}
        />
      ) : null}
      {editable && selected && dialog?.kind === 'move' ? (
        <MoveMemberDialog
          group={group}
          member={selected}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        />
      ) : null}
      <AssignmentsDialog
        member={selected}
        open={dialog?.kind === 'periods'}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
      />
      {editable && selected ? (
        <ConfirmDialog
          open={dialog?.kind === 'remove'}
          onOpenChange={(open) => {
            if (!open) {
              remove.reset();
              setDialog(null);
            }
          }}
          title={t('members.removeTitle', { student: selected.fullName })}
          description={t('members.removeDescription')}
          confirmLabel={t('members.remove')}
          tone="danger"
          loading={remove.isPending}
          onConfirm={() =>
            remove.mutate(selected.studentId, {
              onSuccess: () => {
                setDialog(null);
                toast.success(
                  t('members.removed', { student: selected.fullName, name: group.name }),
                );
              },
            })
          }
        >
          {remove.isError ? <Alert tone="danger">{getErrorMessage(remove.error)}</Alert> : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
