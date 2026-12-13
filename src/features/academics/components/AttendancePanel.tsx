import { BookOpenText, RotateCw, UserRoundX, Users } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Alert, Badge, Button, Skeleton } from '@/components/ui';
import { useAllGroupMembers, type ClassSession, type Group } from '@/features/groups';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { initialsOf } from '@/lib/utils/initials';
import { toast } from '@/stores/toast.store';

import { useMarkAttendance, useSessionAttendance } from '../hooks/useAcademics';
import type { AttendanceRecord, AttendanceStatus } from '../types/academics.types';
import { isCorrected } from '../utils/academics-display';
import { AttendanceStatusBadge } from './AttendanceStatusBadge';
import { AttendanceToggle } from './AttendanceToggle';
import { CorrectionDialog } from './CorrectionDialog';
import { FormerMemberName } from './StudentLabel';
import { SubstituteSection } from './SubstituteSection';

type Subject = { type: 'TEACHER' } | { type: 'STUDENT'; studentId: string };
type Filter = 'ALL' | AttendanceStatus | 'UNMARKED';
const FILTERS: readonly Filter[] = ['ALL', 'PRESENT', 'ABSENT', 'UNMARKED'];

interface RosterEntry {
  studentId: string;
  /** Known from the group's members; null for a student who has left the group since. */
  fullName: string | null;
  inGroup: boolean;
  record: AttendanceRecord | null;
}

interface Correction {
  subject: Subject;
  name: string;
  from: AttendanceStatus;
  to: AttendanceStatus;
}

const subjectKey = (subject: Subject) =>
  subject.type === 'TEACHER' ? 'teacher' : `student:${subject.studentId}`;

/** Who marked or last changed a record, and when (the API keeps both). */
function RecordMeta({ record, language }: { record: AttendanceRecord | null; language: string }) {
  const { t } = useTranslation('academics');
  if (!record) return <span>{t('attendance.notMarkedYet')}</span>;
  return isCorrected(record) ? (
    <span>
      {t('attendance.correctedBy', {
        role: t(`attendance.role.${record.updatedByRole}`),
        date: formatDateTime(record.updatedAt, language),
      })}
    </span>
  ) : (
    <span>
      {t('attendance.markedBy', {
        role: t(`attendance.role.${record.recordedByRole}`),
        date: formatDateTime(record.recordedAt, language),
      })}
    </span>
  );
}

function Avatar({ name, muted = false }: { name: string | null; muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
        muted ? 'bg-muted text-muted-foreground' : 'bg-primary-soft text-primary',
      )}
    >
      {name ? initialsOf(name) : <UserRoundX className="size-4" />}
    </span>
  );
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'success' | 'danger' | 'neutral';
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 bg-surface px-4 py-3">
      <span
        aria-hidden
        className={cn(
          'size-2.5 shrink-0 rounded-full',
          tone === 'success' && 'bg-success',
          tone === 'danger' && 'bg-destructive',
          tone === 'neutral' && 'bg-muted-foreground/50',
        )}
      />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-xl font-semibold tabular-nums">{value}</dd>
      </div>
    </div>
  );
}

/**
 * A session's attendance for the School Manager: a summary of the class, the
 * Teacher's record and every student's record. The roster is the group's
 * CURRENT students plus anyone who has a record here and has left since.
 * Under the Teacher, the session's substitute (0.82.0) is assigned or removed.
 * Each choice is sent at once for ONE subject (`PUT …/teacher` or
 * `PUT …/students/{id}`): a first marking needs nothing else, a change needs a
 * reason (asked in a dialog). Nothing is marked for a cancelled session.
 */
export function AttendancePanel({
  session,
  group,
  language,
  onSessionStale,
}: {
  session: ClassSession;
  group: Group;
  language: string;
  onSessionStale: () => void;
}) {
  const { t } = useTranslation('academics');
  const attendance = useSessionAttendance(session.id);
  const members = useAllGroupMembers(group.id);
  const teachers = useSchoolTeachers();
  const mark = useMarkAttendance(session.id, { onStale: onSessionStale });
  const [filter, setFilter] = useState<Filter>('ALL');
  const [correction, setCorrection] = useState<Correction | null>(null);

  const editable = session.status !== 'CANCELLED';
  const teacherName = teachers.data?.find((teacher) => teacher.id === session.teacherId)?.name;

  const roster = useMemo<RosterEntry[] | null>(() => {
    if (!attendance.data || !members.data) return null;
    const records = new Map(
      attendance.data.students
        .filter((record) => record.sessionId === session.id)
        .map((record) => [record.subjectId, record]),
    );
    const current: RosterEntry[] = members.data.map((member) => ({
      studentId: member.studentId,
      fullName: member.fullName,
      inGroup: true,
      record: records.get(member.studentId) ?? null,
    }));
    const inGroup = new Set(current.map((entry) => entry.studentId));
    const former: RosterEntry[] = [...records.values()]
      .filter((record) => !inGroup.has(record.subjectId))
      .map((record) => ({
        studentId: record.subjectId,
        fullName: null,
        inGroup: false,
        record,
      }));
    return [...current, ...former];
  }, [attendance.data, members.data, session.id]);

  const counts = useMemo(() => {
    const all = roster ?? [];
    return {
      ALL: all.length,
      PRESENT: all.filter((entry) => entry.record?.status === 'PRESENT').length,
      ABSENT: all.filter((entry) => entry.record?.status === 'ABSENT').length,
      UNMARKED: all.filter((entry) => entry.record === null).length,
    } satisfies Record<Filter, number>;
  }, [roster]);

  const pendingKey = mark.isPending && mark.variables ? subjectKey(mark.variables.subject) : null;

  function send(subject: Subject, name: string, status: AttendanceStatus, reason?: string) {
    mark.mutate(
      { subject, body: reason === undefined ? { status } : { status, reason } },
      {
        onSuccess: (result) => {
          setCorrection(null);
          const outcome = result.results[0]?.outcome;
          if (outcome === 'UNCHANGED') return;
          toast.success(
            t(outcome === 'CORRECTED' ? 'attendance.corrected' : 'attendance.recorded', {
              name,
              status: t(`attendance.status.${status}`),
            }),
          );
        },
        onError: (error) => {
          // A record that appeared meanwhile turns a first marking into a correction.
          if (reason === undefined) {
            toast.danger(t('attendance.failed', { name }), getErrorMessage(error));
          }
        },
      },
    );
  }

  function choose(
    subject: Subject,
    name: string,
    record: AttendanceRecord | null,
    status: AttendanceStatus,
  ) {
    if (!editable) return;
    if (record === null) {
      send(subject, name, status);
      return;
    }
    if (record.status === status) return;
    mark.reset();
    setCorrection({ subject, name, from: record.status, to: status });
  }

  const loadError = attendance.error ?? members.error;
  if (loadError) {
    return (
      <Alert
        tone="danger"
        title={t('attendance.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={attendance.isFetching || members.isFetching}
            onClick={() => {
              void attendance.refetch();
              void members.refetch();
            }}
          >
            {attendance.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(loadError)}
      </Alert>
    );
  }

  if (!roster || !attendance.data) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const visible = roster.filter((entry) =>
    filter === 'ALL'
      ? true
      : filter === 'UNMARKED'
        ? entry.record === null
        : entry.record?.status === filter,
  );
  const teacherRecord =
    attendance.data.teacher?.sessionId === session.id ? attendance.data.teacher : null;
  const teacherLabel = teacherName ?? t('attendance.teacherNotListed');
  const marked = counts.PRESENT + counts.ABSENT;
  const percent = (value: number) => (counts.ALL === 0 ? 0 : (value / counts.ALL) * 100);

  let rosterBody: ReactNode;
  if (roster.length === 0) {
    rosterBody = (
      <EmptyState
        icon={Users}
        className="py-10"
        title={t('attendance.emptyTitle')}
        description={t('attendance.emptyDescription')}
      />
    );
  } else if (visible.length === 0) {
    rosterBody = (
      <p className="px-5 py-8 text-center text-sm text-muted-foreground">
        {t('attendance.noMatch')}
      </p>
    );
  } else {
    rosterBody = (
      <ul className="divide-y divide-border">
        {visible.map((entry) => {
          const subject: Subject = { type: 'STUDENT', studentId: entry.studentId };
          const key = subjectKey(subject);
          const displayName = entry.fullName ?? t('attendance.thisStudent');
          return (
            <li
              key={entry.studentId}
              className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={entry.fullName} muted={!entry.inGroup} />
                <div className="min-w-0 space-y-0.5">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                      to={SCHOOL_AREA_ROUTES.studentRecord(entry.studentId)}
                      className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {entry.fullName ?? <FormerMemberName studentId={entry.studentId} />}
                    </Link>
                    {entry.inGroup ? null : <Badge>{t('attendance.leftGroup')}</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <RecordMeta record={entry.record} language={language} />
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:justify-end">
                <span className="sm:hidden">
                  <AttendanceStatusBadge status={entry.record?.status ?? null} />
                </span>
                <AttendanceToggle
                  value={entry.record?.status ?? null}
                  label={t('attendance.of', { name: displayName })}
                  // A first marking needs the student to be in the group now.
                  disabled={!editable || (!entry.inGroup && entry.record === null)}
                  pending={pendingKey === key}
                  onChoose={(status) => choose(subject, displayName, entry.record, status)}
                />
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="space-y-6">
      {editable ? null : <Alert tone="info">{t('attendance.cancelledNotice')}</Alert>}

      <section
        aria-labelledby="attendance-summary"
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
          <h2 id="attendance-summary" className="font-semibold">
            {t('attendance.summaryTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('attendance.markedOf', {
              marked: formatNumber(marked, language),
              total: formatNumber(counts.ALL, language),
            })}
          </p>
        </div>
        <div aria-hidden className="mx-5 mt-3 flex h-2 overflow-hidden rounded-full bg-muted">
          <span className="h-full bg-success" style={{ width: `${percent(counts.PRESENT)}%` }} />
          <span className="h-full bg-destructive" style={{ width: `${percent(counts.ABSENT)}%` }} />
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-px border-t border-border bg-border">
          <SummaryTile
            label={t('attendance.status.PRESENT')}
            value={formatNumber(counts.PRESENT, language)}
            tone="success"
          />
          <SummaryTile
            label={t('attendance.status.ABSENT')}
            value={formatNumber(counts.ABSENT, language)}
            tone="danger"
          />
          <SummaryTile
            label={t('attendance.status.UNMARKED')}
            value={formatNumber(counts.UNMARKED, language)}
            tone="neutral"
          />
        </dl>
      </section>

      <section
        aria-labelledby="attendance-teacher"
        className="rounded-2xl border border-border bg-surface shadow-card"
      >
        <h2 id="attendance-teacher" className="border-b border-border px-5 py-4 font-semibold">
          {t('attendance.teacherTitle')}
        </h2>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              {teacherName ? initialsOf(teacherName) : <BookOpenText className="size-4" />}
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium break-words">{teacherLabel}</p>
              <p className="text-xs text-muted-foreground">
                <RecordMeta record={teacherRecord} language={language} />
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 sm:justify-end">
            <span className="sm:hidden">
              <AttendanceStatusBadge status={teacherRecord?.status ?? null} />
            </span>
            <AttendanceToggle
              value={teacherRecord?.status ?? null}
              label={t('attendance.of', { name: teacherLabel })}
              disabled={!editable}
              pending={pendingKey === 'teacher'}
              onChoose={(status) =>
                choose({ type: 'TEACHER' }, teacherLabel, teacherRecord, status)
              }
            />
          </div>
        </div>
        <SubstituteSection
          session={session}
          // The attendance read is the freshest; a backend before 0.82.0 sends no field.
          substituteTeacherId={attendance.data.substituteTeacherId ?? null}
          groupTeacherName={teacherLabel}
          language={language}
          onStale={onSessionStale}
        />
      </section>

      <section
        aria-labelledby="attendance-students"
        className="rounded-2xl border border-border bg-surface shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0 space-y-1">
            <h2 id="attendance-students" className="font-semibold">
              {t('attendance.studentsTitle')}
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">
              {t('attendance.studentsDescription')}
            </p>
          </div>
          {roster.length > 0 ? (
            <div
              role="group"
              aria-label={t('attendance.filterLabel')}
              className="flex flex-wrap gap-1.5"
            >
              {FILTERS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                    filter === value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-input bg-surface text-muted-foreground hover:bg-muted',
                  )}
                >
                  {t(`attendance.filter.${value}`)}
                  <span className="tabular-nums">{formatNumber(counts[value], language)}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {rosterBody}
      </section>

      {correction ? (
        <CorrectionDialog
          open
          name={correction.name}
          from={correction.from}
          to={correction.to}
          pending={mark.isPending}
          error={mark.error}
          onOpenChange={(open) => {
            if (!open) setCorrection(null);
          }}
          onConfirm={(reason) => send(correction.subject, correction.name, correction.to, reason)}
        />
      ) : null}
    </div>
  );
}
