import { ArrowUpRight, BookOpenText, UserMinus, UserPlus, UserRoundPen } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Alert, Button, ConfirmDialog, Dialog, FormField } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { TeacherPicker } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useGroupTeacher } from '../hooks/useGroups';
import type { Group } from '../types/group.types';

/** `PUT /groups/{id}/teacher`: a Teacher of the school; a NEW one is checked against the group's schedule. */
function AssignTeacherDialog({
  group,
  open,
  onOpenChange,
}: {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation('groups');
  const formId = useId();
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const { assign } = useGroupTeacher(group.id);
  const changing = group.teacher !== null;

  function close(next: boolean) {
    if (assign.isPending) return;
    if (!next) {
      setTeacherId(null);
      setSubmitted(false);
      assign.reset();
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (teacherId === null || assign.isPending) return;
    assign.mutate(teacherId, {
      onSuccess: (updated) => {
        close(false);
        toast.success(
          t('teacher.assigned', { teacher: updated.teacher?.name ?? '', name: updated.name }),
        );
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={
        changing
          ? t('teacher.changeTitle', { name: group.name })
          : t('teacher.assignTitle', { name: group.name })
      }
      description={t('teacher.dialogDescription')}
      footer={
        <>
          <Button variant="secondary" disabled={assign.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={assign.isPending}>
            {changing ? t('teacher.change') : t('teacher.assign')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <FormField
          label={t('fields.teacher')}
          error={submitted && teacherId === null ? t('validation.teacherRequired') : undefined}
          required
        >
          {(control) => (
            <TeacherPicker
              {...control}
              value={teacherId}
              onChange={setTeacherId}
              excludeIds={group.teacher ? [group.teacher.id] : undefined}
            />
          )}
        </FormField>
        {assign.isError ? <Alert tone="danger">{getErrorMessage(assign.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}

/**
 * The group's ONE Teacher (or none), with the operations the API offers on an
 * ACTIVE group: assign or change (`PUT`) and remove (`DELETE`; a group may be
 * without a Teacher for a while). An ARCHIVED group is read-only.
 */
export function GroupTeacherCard({ group }: { group: Group }) {
  const { t } = useTranslation('groups');
  const [dialog, setDialog] = useState<'assign' | 'remove' | null>(null);
  const { remove } = useGroupTeacher(group.id);
  const editable = group.status === 'ACTIVE';

  return (
    <section
      aria-labelledby="group-teacher"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
        >
          <BookOpenText className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="group-teacher" className="text-sm text-muted-foreground">
            {t('fields.teacher')}
          </h2>
          {group.teacher ? (
            <Link
              to={SCHOOL_AREA_ROUTES.teacher(group.teacher.id)}
              className="inline-flex items-center gap-1 text-base font-semibold break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {group.teacher.name}
              <ArrowUpRight aria-hidden className="size-3.5 shrink-0 rtl:-scale-x-100" />
            </Link>
          ) : (
            <p className="text-base font-semibold text-muted-foreground">{t('teacher.none')}</p>
          )}
        </div>
      </div>

      {editable ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setDialog('assign')}>
            {group.teacher ? (
              <UserRoundPen aria-hidden className="size-4" />
            ) : (
              <UserPlus aria-hidden className="size-4" />
            )}
            {group.teacher ? t('teacher.change') : t('teacher.assign')}
          </Button>
          {group.teacher ? (
            <Button variant="ghost" size="sm" onClick={() => setDialog('remove')}>
              <UserMinus aria-hidden className="size-4" />
              {t('teacher.remove')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {editable ? (
        <AssignTeacherDialog
          group={group}
          open={dialog === 'assign'}
          onOpenChange={(open) => setDialog(open ? 'assign' : null)}
        />
      ) : null}
      {editable && group.teacher ? (
        <ConfirmDialog
          open={dialog === 'remove'}
          onOpenChange={(open) => {
            if (!open) remove.reset();
            setDialog(open ? 'remove' : null);
          }}
          title={t('teacher.removeTitle', { teacher: group.teacher.name })}
          description={t('teacher.removeDescription')}
          confirmLabel={t('teacher.remove')}
          tone="danger"
          loading={remove.isPending}
          onConfirm={() =>
            remove.mutate(undefined, {
              onSuccess: (updated) => {
                setDialog(null);
                toast.success(t('teacher.removed', { name: updated.name }));
              },
            })
          }
        >
          {remove.isError ? <Alert tone="danger">{getErrorMessage(remove.error)}</Alert> : null}
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
