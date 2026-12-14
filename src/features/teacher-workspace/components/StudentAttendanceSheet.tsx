import { CheckCheck, MapPin, UsersRound } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, fieldControlClassName, StatusBadge } from '@/components/ui';
import {
  AttendanceStatusBadge,
  AttendanceToggle,
  type AttendanceStatus,
} from '@/features/academics';
import { MAX_GROUP_REASON_LENGTH } from '@/features/groups';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { MAX_ATTENDANCE_RECORDS } from '../types/teacher-workspace.types';
import { useGpsAction } from '../hooks/useGpsAction';
import { useRecordStudents } from '../hooks/useSessionAttendance';
import {
  draftRestPresent,
  missingReasons,
  outcomeCounts,
  pendingWrites,
  toWriteRecords,
  type AttendanceDraft,
  type AttendanceReasons,
  type AttendanceRow,
} from '../utils/attendance-draft';
import { AttendanceRecordMeta } from './AttendanceRecordMeta';
import { GpsProblemAlert } from './GpsProblemAlert';

/**
 * The students' attendance for the session's Teacher. Choices are kept as a
 * draft and saved together (`POST /attendance/sessions/{id}/students`: one
 * atomic batch, ONE GPS reading, at most 200). A first marking needs nothing
 * more; changing a saved record is a correction and the API requires a reason
 * for that student. Nobody is marked by the client: "Mark the rest present"
 * is an explicit choice, and unmarked students stay unmarked.
 */
export function StudentAttendanceSheet({
  groupId,
  sessionId,
  rows,
  editable,
  language,
}: {
  groupId: string;
  sessionId: string;
  rows: AttendanceRow[];
  /** The session is OPEN or IN_PROGRESS (Smart Guard's window). */
  editable: boolean;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [draft, setDraft] = useState<AttendanceDraft>({});
  const [reasons, setReasons] = useState<AttendanceReasons>({});
  const [showMissing, setShowMissing] = useState(false);
  const record = useRecordStudents(groupId, sessionId);
  const gps = useGpsAction();
  const busy = gps.locating || record.isPending;

  const writes = useMemo(() => pendingWrites(rows, draft), [rows, draft]);
  const missing = useMemo(() => missingReasons(writes, reasons), [writes, reasons]);
  const corrections = new Set(
    writes.filter((write) => write.kind === 'correction').map((write) => write.studentId),
  );
  const members = rows.filter((row) => row.member);
  const marked = members.filter((row) => row.record !== null).length;
  const restUnmarked = members.some(
    (row) => row.record === null && draft[row.studentId] === undefined,
  );
  const tooMany = writes.length > MAX_ATTENDANCE_RECORDS;

  function choose(row: AttendanceRow, status: AttendanceStatus) {
    setDraft((current) => {
      const next: Record<string, AttendanceStatus> = { ...current };
      // Choosing the saved status again is no change.
      if (row.record?.status === status) delete next[row.studentId];
      else next[row.studentId] = status;
      return next;
    });
  }

  function discard() {
    setDraft({});
    setReasons({});
    setShowMissing(false);
    record.reset();
  }

  function save() {
    if (busy || writes.length === 0 || tooMany) return;
    if (missing.length > 0) {
      setShowMissing(true);
      return;
    }
    record.reset();
    const body = toWriteRecords(writes, reasons);
    gps.withGps((reading) => {
      record.mutate(
        { gps: reading, records: body },
        {
          onSuccess: (result) => {
            const counts = outcomeCounts(result);
            setDraft({});
            setReasons({});
            setShowMissing(false);
            toast.success(
              t('attendance.save.done', {
                recorded: formatNumber(counts.RECORDED, language),
                corrected: formatNumber(counts.CORRECTED, language),
              }),
            );
          },
        },
      );
    });
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 id={headingId} className="font-semibold">
            {t('attendance.students.heading')}
          </h3>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t('attendance.markedOf', {
              ns: 'academics',
              marked: formatNumber(marked, language),
              total: formatNumber(members.length, language),
            })}
          </p>
        </div>
        {editable && restUnmarked ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => setDraft((current) => draftRestPresent(rows, current))}
          >
            <CheckCheck aria-hidden className="size-4" />
            {t('attendance.students.markRest')}
          </Button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={t('attendance.students.empty')}
          className="rounded-xl border border-border py-10"
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {rows.map((row) => {
            const name = row.name ?? t('attendance.unknownStudent', { ns: 'academics' });
            const current = draft[row.studentId] ?? row.record?.status ?? null;
            const changed = draft[row.studentId] !== undefined;
            const correcting = corrections.has(row.studentId);
            const reasonMissing = showMissing && missing.includes(row.studentId);
            const reasonId = `attendance-reason-${row.studentId}`;
            return (
              <li key={row.studentId} className={cn('px-4 py-3', changed && 'bg-primary-soft/40')}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium break-words">
                      <span className="min-w-0">{name}</span>
                      {row.member ? null : (
                        <StatusBadge
                          tone="neutral"
                          label={t('attendance.leftGroup', { ns: 'academics' })}
                        />
                      )}
                      {correcting ? (
                        <StatusBadge tone="warning" label={t('attendance.students.correction')} />
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <AttendanceRecordMeta record={row.record} language={language} />
                    </p>
                  </div>
                  {editable && row.member ? (
                    <AttendanceToggle
                      value={current}
                      onChoose={(status) => choose(row, status)}
                      label={t('attendance.of', { ns: 'academics', name })}
                      disabled={busy}
                    />
                  ) : (
                    <AttendanceStatusBadge status={row.record?.status ?? null} />
                  )}
                </div>
                {correcting ? (
                  <div className="mt-3">
                    <label htmlFor={reasonId} className="mb-1.5 block text-sm font-medium">
                      {t('attendance.students.reasonLabel', { name })}
                    </label>
                    <input
                      id={reasonId}
                      value={reasons[row.studentId] ?? ''}
                      onChange={(event) =>
                        setReasons((currentReasons) => ({
                          ...currentReasons,
                          [row.studentId]: event.target.value,
                        }))
                      }
                      maxLength={MAX_GROUP_REASON_LENGTH}
                      aria-invalid={reasonMissing || undefined}
                      aria-describedby={reasonMissing ? `${reasonId}-error` : undefined}
                      disabled={busy}
                      className={fieldControlClassName}
                    />
                    {reasonMissing ? (
                      <p id={`${reasonId}-error`} className="mt-1.5 text-sm text-destructive">
                        {t('errors.codes.ATTENDANCE_CORRECTION_REASON_REQUIRED', { ns: 'common' })}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {editable && writes.length > 0 ? (
        <div className="sticky bottom-0 z-10 -mx-1 space-y-3 rounded-xl border border-border bg-surface p-4 shadow-overlay">
          {showMissing && missing.length > 0 ? (
            <Alert tone="warning">
              {t('attendance.save.missingReasons', {
                count: missing.length,
                formatted: formatNumber(missing.length, language),
              })}
            </Alert>
          ) : null}
          {tooMany ? (
            <Alert tone="warning">
              {t('attendance.save.tooMany', { max: MAX_ATTENDANCE_RECORDS })}
            </Alert>
          ) : null}
          <GpsProblemAlert problem={gps.problem} acquisition={gps.acquisition} />
          {record.isError ? <Alert tone="danger">{getErrorMessage(record.error)}</Alert> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium" aria-live="polite">
              {t('attendance.save.changes', {
                count: writes.length,
                formatted: formatNumber(writes.length, language),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={discard} disabled={busy}>
                {t('attendance.save.discard')}
              </Button>
              <Button onClick={save} loading={busy} disabled={tooMany}>
                {busy ? null : <MapPin aria-hidden className="size-4" />}
                {t('attendance.save.submit')}
              </Button>
            </div>
          </div>
          <p className="text-xs text-pretty text-muted-foreground">
            {t('attendance.save.gpsNote')}
          </p>
        </div>
      ) : null}
    </section>
  );
}
