import {
  ArrowLeftRight,
  BellRing,
  UserRoundCheck,
  UserRoundMinus,
  UserRoundPlus,
  UserRoundX,
} from 'lucide-react';
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Badge, Button, Dialog, FormField, fieldControlClassName } from '@/components/ui';
import { BUSINESS_TIME_ZONE, type ClassSession } from '@/features/groups';
import { TeacherPicker, useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { cn } from '@/lib/utils/cn';
import { formatTimeInZone } from '@/lib/utils/format-date';
import { initialsOf } from '@/lib/utils/initials';
import { toast } from '@/stores/toast.store';

import { useSessionSubstitute } from '../hooks/useAcademics';
import { MAX_ATTENDANCE_REASON_LENGTH } from '../types/academics.types';
import { substituteWindow } from '../utils/academics-display';

/** Refusals that are about the chosen Teacher, shown on the picker. */
const TEACHER_CODES = [
  'CLASS_SESSION_SUBSTITUTE_BUSY',
  'CLASS_SESSION_SUBSTITUTE_NOT_ELIGIBLE',
] as const;

/** Re-renders every 30 seconds, so the window opens and closes on screen without a reload. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function Point({ icon: Icon, children }: { icon: typeof BellRing; children: ReactNode }) {
  return (
    <li className="flex gap-2.5 text-sm text-pretty">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span>{children}</span>
    </li>
  );
}

function ReasonField({
  value,
  onChange,
  placeholder,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  error: string | undefined;
}) {
  const { t, i18n } = useTranslation('academics');
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);
  return (
    <FormField
      label={t('substitute.reason')}
      hint={t('substitute.reasonHint', {
        used: count.format(value.length),
        max: count.format(MAX_ATTENDANCE_REASON_LENGTH),
      })}
      error={error}
      optional
    >
      {(control) => (
        <textarea
          {...control}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_ATTENDANCE_REASON_LENGTH}
          rows={2}
          placeholder={placeholder}
          className={cn(fieldControlClassName, 'h-auto min-h-20 resize-y py-2.5')}
        />
      )}
    </FormField>
  );
}

const reasonError = (error: unknown) =>
  hasErrorCode(error, 'CLASS_SESSION_SUBSTITUTE_REASON_TOO_LONG', 'ATTENDANCE_REASON_TOO_LONG')
    ? getErrorMessage(error)
    : undefined;

/** `POST /attendance/sessions/{id}/substitute`: choose another Teacher of the school for THIS session. */
function AssignDialog({
  session,
  groupTeacherName,
  open,
  onOpenChange,
  onStale,
}: {
  session: ClassSession;
  groupTeacherName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStale: () => void;
}) {
  const { t } = useTranslation('academics');
  const formId = useId();
  const change = useSessionSubstitute(session.id, { onStale });
  const teachers = useSchoolTeachers();
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);

  function close(next: boolean) {
    if (change.isPending) return;
    if (!next) {
      change.reset();
      setTeacherId(null);
      setReason('');
      setMissing(false);
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (teacherId === null) {
      setMissing(true);
      return;
    }
    const name = teachers.data?.find((teacher) => teacher.id === teacherId)?.name ?? '';
    change.mutate(
      { teacherId, reason: reason.trim() === '' ? null : reason.trim() },
      {
        onSuccess: () => {
          close(false);
          toast.success(t('substitute.assigned', { name }));
        },
      },
    );
  }

  const teacherError = missing
    ? t('substitute.chooseTeacher')
    : hasErrorCode(change.error, ...TEACHER_CODES)
      ? getErrorMessage(change.error)
      : undefined;
  const banner =
    change.isError && !teacherError && !reasonError(change.error)
      ? getErrorMessage(change.error)
      : null;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('substitute.assignTitle')}
      description={t('substitute.assignDescription', { name: groupTeacherName })}
      footer={
        <>
          <Button variant="secondary" disabled={change.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={change.isPending}>
            {t('substitute.assignConfirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-5 pb-2">
        <FormField label={t('substitute.teacher')} error={teacherError} required>
          {(control) => (
            <TeacherPicker
              {...control}
              value={teacherId}
              onChange={(next) => {
                setTeacherId(next);
                setMissing(false);
                if (change.isError) change.reset();
              }}
              excludeIds={[session.teacherId]}
              placeholder={t('substitute.teacherPlaceholder')}
            />
          )}
        </FormField>
        <ul className="space-y-2.5 rounded-xl bg-muted/60 p-4">
          <Point icon={UserRoundX}>
            {t('substitute.points.absent', { name: groupTeacherName })}
          </Point>
          <Point icon={ArrowLeftRight}>{t('substitute.points.takesOver')}</Point>
          <Point icon={UserRoundCheck}>{t('substitute.points.noCheckIn')}</Point>
          <Point icon={BellRing}>{t('substitute.points.notified')}</Point>
        </ul>
        <ReasonField
          value={reason}
          onChange={setReason}
          placeholder={t('substitute.assignReasonPlaceholder')}
          error={reasonError(change.error)}
        />
        {banner ? <Alert tone="danger">{banner}</Alert> : null}
      </form>
    </Dialog>
  );
}

/** `POST /attendance/sessions/{id}/substitute/remove`: the group's Teacher arrived and takes the session back. */
function RemoveDialog({
  session,
  groupTeacherName,
  substituteName,
  open,
  onOpenChange,
  onStale,
}: {
  session: ClassSession;
  groupTeacherName: string;
  substituteName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStale: () => void;
}) {
  const { t } = useTranslation('academics');
  const formId = useId();
  const change = useSessionSubstitute(session.id, { onStale });
  const [reason, setReason] = useState('');

  function close(next: boolean) {
    if (change.isPending) return;
    if (!next) {
      change.reset();
      setReason('');
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    change.mutate(
      { teacherId: null, reason: reason.trim() === '' ? null : reason.trim() },
      {
        onSuccess: () => {
          close(false);
          toast.success(t('substitute.removed', { name: groupTeacherName }));
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('substitute.removeTitle', { name: substituteName })}
      description={t('substitute.removeDescription', {
        teacher: groupTeacherName,
        substitute: substituteName,
      })}
      footer={
        <>
          <Button variant="secondary" disabled={change.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} variant="danger" loading={change.isPending}>
            {t('substitute.removeConfirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-5 pb-2">
        <Alert tone="info">{t('substitute.removeNote', { name: substituteName })}</Alert>
        <ReasonField
          value={reason}
          onChange={setReason}
          placeholder={t('substitute.removeReasonPlaceholder')}
          error={reasonError(change.error)}
        />
        {change.isError && !reasonError(change.error) ? (
          <Alert tone="danger">{getErrorMessage(change.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}

/**
 * The session's substitute, under the group Teacher's attendance: who covers
 * the session now, or an invitation to assign one. Assigning and removing are
 * offered while the API allows them (from the opening until 30 minutes after
 * the scheduled end, never for a cancelled session).
 */
export function SubstituteSection({
  session,
  substituteTeacherId,
  groupTeacherName,
  language,
  onStale,
}: {
  session: ClassSession;
  /** From the session's attendance (the freshest read), or the session. */
  substituteTeacherId: string | null;
  groupTeacherName: string;
  language: string;
  onStale: () => void;
}) {
  const { t } = useTranslation('academics');
  const teachers = useSchoolTeachers();
  const now = useNow();
  const [dialog, setDialog] = useState<'assign' | 'remove' | null>(null);
  const allowed = substituteWindow(session, now);
  const time = (date: Date) =>
    formatTimeInZone(date.toISOString(), language, BUSINESS_TIME_ZONE, { zoneName: false });

  const substituteName =
    substituteTeacherId === null
      ? null
      : (teachers.data?.find((teacher) => teacher.id === substituteTeacherId)?.name ??
        t('substitute.notListed'));

  const windowNote =
    allowed.state === 'open' || allowed.state === 'cancelled'
      ? null
      : t(allowed.state === 'notYet' ? 'substitute.window.notYet' : 'substitute.window.closed', {
          from: time(allowed.from),
          until: time(allowed.until),
        });

  if (session.status === 'CANCELLED' && substituteName === null) return null;

  return (
    <div className="border-t border-border px-5 py-4">
      {substituteName === null ? (
        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4 sm:flex-row sm:items-center">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
          >
            <UserRoundPlus className="size-4" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-medium">{t('substitute.noneTitle')}</p>
            <p className="text-sm text-pretty text-muted-foreground">
              {windowNote ?? t('substitute.noneDescription')}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={allowed.state !== 'open'}
            onClick={() => setDialog('assign')}
          >
            <UserRoundPlus aria-hidden className="size-3.5" />
            {t('substitute.assign')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary-soft/50 p-4 sm:flex-row sm:items-center">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
          >
            {initialsOf(substituteName)}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium break-words">{substituteName}</span>
              <Badge tone="primary">{t('substitute.badge')}</Badge>
            </p>
            <p className="text-sm text-pretty text-muted-foreground">
              {windowNote ?? t('substitute.covering', { name: groupTeacherName })}
            </p>
          </div>
          {session.status === 'CANCELLED' ? null : (
            <Button
              variant="danger-outline"
              size="sm"
              disabled={allowed.state !== 'open'}
              onClick={() => setDialog('remove')}
            >
              <UserRoundMinus aria-hidden className="size-3.5" />
              {t('substitute.remove')}
            </Button>
          )}
        </div>
      )}

      <AssignDialog
        session={session}
        groupTeacherName={groupTeacherName}
        open={dialog === 'assign'}
        onOpenChange={(open) => setDialog(open ? 'assign' : null)}
        onStale={onStale}
      />
      {substituteName === null ? null : (
        <RemoveDialog
          session={session}
          groupTeacherName={groupTeacherName}
          substituteName={substituteName}
          open={dialog === 'remove'}
          onOpenChange={(open) => setDialog(open ? 'remove' : null)}
          onStale={onStale}
        />
      )}
    </div>
  );
}
