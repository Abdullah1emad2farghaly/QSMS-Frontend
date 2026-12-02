import { useId, useMemo, useState, type FormEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import {
  Alert,
  Button,
  Combobox,
  Dialog,
  FormField,
  Skeleton,
  type ComboboxOption,
} from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { StudentPicker } from '@/features/students';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useActiveGroups } from '../hooks/useGroups';
import { useAddMember, useMoveMember, useStudentAssignments } from '../hooks/useGroupMembers';
import { moveFormSchema, type MoveFormInput, type MoveFormValues } from '../schemas/group.schema';
import type { Group, GroupMember } from '../types/group.types';
import { ReasonField } from './ReasonField';

interface DialogProps {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /groups/{id}/students`: an ACTIVE student of this school who is in no
 * group yet. A student in another group must be moved from there (the API
 * answers `GROUP_STUDENT_ALREADY_ASSIGNED`); the dialog says so and links to
 * the student's group periods.
 */
export function AddMemberDialog({
  group,
  open,
  onOpenChange,
  memberIds,
}: DialogProps & { memberIds: readonly string[] }) {
  const { t } = useTranslation('groups');
  const formId = useId();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const add = useAddMember(group.id);
  const alreadyAssigned = hasErrorCode(add.error, 'GROUP_STUDENT_ALREADY_ASSIGNED');

  function close(next: boolean) {
    if (add.isPending) return;
    if (!next) {
      setStudentId(null);
      setSubmitted(false);
      add.reset();
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (studentId === null || add.isPending) return;
    add.mutate(studentId, {
      onSuccess: (member) => {
        close(false);
        toast.success(t('members.added', { student: member.fullName, name: group.name }));
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('members.addTitle', { name: group.name })}
      description={t('members.addDescription')}
      footer={
        <>
          <Button variant="secondary" disabled={add.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={add.isPending}>
            {t('members.add')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <FormField
          label={t('fields.student')}
          error={submitted && studentId === null ? t('validation.studentRequired') : undefined}
          required
        >
          {(control) => (
            <StudentPicker
              {...control}
              value={studentId}
              onChange={(id) => {
                setStudentId(id);
                add.reset();
              }}
              excludeIds={memberIds}
              onlyWithoutGroup
            />
          )}
        </FormField>
        {add.isError ? (
          <Alert
            tone="danger"
            action={
              alreadyAssigned && studentId ? (
                <Link
                  to={SCHOOL_AREA_ROUTES.student(studentId)}
                  className="inline-flex h-9 items-center rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {t('members.openStudent')}
                </Link>
              ) : undefined
            }
          >
            {getErrorMessage(add.error)}
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}

/**
 * `POST /groups/{id}/students/{studentId}/move`: ONE API operation that ends
 * the period here and starts one in ANOTHER ACTIVE group of this school. The
 * reason is required (the student's Parents are notified with it).
 */
export function MoveMemberDialog({
  group,
  member,
  open,
  onOpenChange,
}: DialogProps & { member: GroupMember }) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const formId = useId();
  const move = useMoveMember(group.id);
  const targets = useActiveGroups({ enabled: open });
  const form = useForm<MoveFormInput, unknown, MoveFormValues>({
    resolver: zodResolver(moveFormSchema),
    defaultValues: { targetGroupId: '', reason: '' },
  });
  const errors = form.formState.errors;

  const options = useMemo<ComboboxOption[]>(
    () =>
      (targets.data ?? [])
        .filter((candidate) => candidate.id !== group.id && candidate.schoolId === group.schoolId)
        .map((candidate) => ({
          value: candidate.id,
          label: candidate.name,
          description: [
            candidate.teacher?.name ?? t('teacher.none'),
            t('members.targetStudents', {
              count: candidate.studentsCount,
              formatted: formatNumber(candidate.studentsCount, language),
            }),
            ...(candidate.sessionState === 'OPEN' ? [t('sessionState.OPEN')] : []),
          ].join(t('list.separator')),
        })),
    [targets.data, group.id, group.schoolId, t, language],
  );

  function close(next: boolean) {
    if (move.isPending) return;
    if (!next) {
      move.reset();
      form.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit(({ targetGroupId, reason }) => {
    if (move.isPending) return;
    move.mutate(
      { studentId: member.studentId, targetGroupId, reason },
      {
        onSuccess: () => {
          const target = targets.data?.find((candidate) => candidate.id === targetGroupId);
          close(false);
          toast.success(t('members.moved', { student: member.fullName, name: target?.name ?? '' }));
        },
        onError: (error) => {
          applyServerFieldErrors(error, form.setError, {
            fields: ['targetGroupId', 'reason'],
            codeFields: {
              GROUP_MOVE_TARGET_INVALID: 'targetGroupId',
              GROUP_MOVE_REASON_REQUIRED: 'reason',
            },
          });
        },
      },
    );
  });

  const showBanner = move.isError && Object.keys(errors).length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('members.moveTitle', { student: member.fullName })}
      description={t('members.moveDescription', { name: group.name })}
      footer={
        <>
          <Button variant="secondary" disabled={move.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={move.isPending}>
            {t('members.move')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-4 pb-2"
      >
        <Controller
          control={form.control}
          name="targetGroupId"
          render={({ field, fieldState }) => (
            <FormField
              label={t('fields.targetGroup')}
              error={fieldErrorMessage(fieldState.error)}
              required
            >
              {(control) => (
                <Combobox
                  {...control}
                  value={field.value === '' ? null : field.value}
                  onChange={(value) => field.onChange(value ?? '')}
                  onBlur={field.onBlur}
                  options={options}
                  loading={targets.isLoading}
                  error={targets.isError ? getErrorMessage(targets.error) : null}
                  onRetry={() => void targets.refetch()}
                  placeholder={t('members.targetPlaceholder')}
                  emptyMessage={t('members.noTargets')}
                />
              )}
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="reason"
          render={({ field, fieldState }) => (
            <ReasonField
              label={t('members.moveReason')}
              hint={t('members.moveReasonHint')}
              value={field.value}
              onChange={field.onChange}
              error={fieldErrorMessage(fieldState.error)}
              required
            />
          )}
        />
        {showBanner ? <Alert tone="danger">{getErrorMessage(move.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}

/**
 * `GET /groups/students/{studentId}/assignments`: every period of the student
 * in a group, newest first, with how each ended. Only periods are shown; the
 * API gives the actor as an id, so no name is shown for it.
 */
export function AssignmentsDialog({
  member,
  open,
  onOpenChange,
}: {
  member: GroupMember | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const assignments = useStudentAssignments(open && member ? member.studentId : null);
  const periods = assignments.data ? [...assignments.data].reverse() : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('members.periodsTitle', { student: member?.fullName ?? '' })}
      description={t('members.periodsDescription')}
      footer={
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          {t('actions.close', { ns: 'common' })}
        </Button>
      }
    >
      <div className="pb-2">
        {periods ? (
          periods.length === 0 ? (
            <EmptyState className="py-6" title={t('members.noPeriods')} />
          ) : (
            <ol className="divide-y divide-border rounded-xl border border-border">
              {periods.map((period) => (
                <li key={period.id} className="space-y-1 px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link
                      to={SCHOOL_AREA_ROUTES.group(period.groupId)}
                      className="font-medium hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {period.groupName ?? t('members.unnamedGroup')}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {period.endReason === null
                        ? t('members.current')
                        : t(`members.endReason.${period.endReason}`)}
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    {period.unassignedAt
                      ? t('members.periodRange', {
                          from: formatDateTime(period.assignedAt, language),
                          to: formatDateTime(period.unassignedAt, language),
                        })
                      : t('members.periodSince', {
                          from: formatDateTime(period.assignedAt, language),
                        })}
                  </p>
                </li>
              ))}
            </ol>
          )
        ) : assignments.isError ? (
          <Alert tone="danger">{getErrorMessage(assignments.error)}</Alert>
        ) : (
          <div role="status" className="space-y-2">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}
      </div>
    </Dialog>
  );
}
