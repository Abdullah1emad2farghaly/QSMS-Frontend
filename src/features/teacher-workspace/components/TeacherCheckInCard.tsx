import { MapPin } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button } from '@/components/ui';
import { AttendanceStatusBadge, type AttendanceRecord } from '@/features/academics';
import { ReasonField } from '@/features/groups';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import { useCheckIn } from '../hooks/useSessionAttendance';
import { AttendanceRecordMeta } from './AttendanceRecordMeta';
import { GpsProblemAlert } from './GpsProblemAlert';

/**
 * The Teacher's own attendance in the session and the check-in
 * (`POST /attendance/sessions/{id}/teacher/check-in`, PRESENT only, one GPS
 * reading). Offered while the session is open and the Teacher is not already
 * PRESENT. When an ABSENT record exists (the system's or the School
 * Manager's), checking in corrects it and the API requires a reason.
 */
export function TeacherCheckInCard({
  groupId,
  sessionId,
  record,
  editable,
  language,
}: {
  groupId: string;
  sessionId: string;
  record: AttendanceRecord | null;
  /** The session is OPEN or IN_PROGRESS (Smart Guard's window). */
  editable: boolean;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [reason, setReason] = useState('');
  const [missingReason, setMissingReason] = useState(false);
  const checkIn = useCheckIn(groupId, sessionId);
  const gps = useGpsAction();
  const correcting = record?.status === 'ABSENT';
  const canCheckIn = editable && record?.status !== 'PRESENT';
  const busy = gps.locating || checkIn.isPending;

  // The common wording speaks of a student; the Teacher's own record gets its own.
  const reasonError =
    missingReason || hasErrorCode(checkIn.error, 'ATTENDANCE_CORRECTION_REASON_REQUIRED')
      ? t('attendance.teacher.reasonRequired')
      : hasErrorCode(checkIn.error, 'ATTENDANCE_REASON_TOO_LONG')
        ? getErrorMessage(checkIn.error)
        : undefined;

  function submit() {
    if (busy) return;
    const trimmed = reason.trim();
    if (correcting && trimmed === '') {
      setMissingReason(true);
      return;
    }
    checkIn.reset();
    gps.withGps((reading) => {
      checkIn.mutate(correcting ? { gps: reading, reason: trimmed } : { gps: reading }, {
        onSuccess: () => {
          setReason('');
          toast.success(t('attendance.teacher.done'));
        },
      });
    });
  }

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-border bg-background p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <h3 id={headingId} className="font-semibold">
            {t('attendance.teacher.heading')}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <AttendanceStatusBadge status={record?.status ?? null} />
            <span>
              <AttendanceRecordMeta record={record} language={language} />
            </span>
          </div>
        </div>
        {canCheckIn ? (
          <Button onClick={submit} loading={busy}>
            {busy ? null : <MapPin aria-hidden className="size-4" />}
            {t('attendance.teacher.checkIn')}
          </Button>
        ) : null}
      </div>

      {canCheckIn ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-pretty text-muted-foreground">
            {correcting ? t('attendance.teacher.absentNote') : t('attendance.teacher.notCheckedIn')}
          </p>
          {correcting ? (
            <ReasonField
              label={t('attendance.teacher.reason')}
              value={reason}
              onChange={(value) => {
                setReason(value);
                if (missingReason && value.trim() !== '') setMissingReason(false);
              }}
              required
              error={reasonError}
            />
          ) : null}
          <GpsProblemAlert problem={gps.problem} acquisition={gps.acquisition} />
          {checkIn.isError && reasonError === undefined ? (
            <Alert tone="danger">{getErrorMessage(checkIn.error)}</Alert>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
