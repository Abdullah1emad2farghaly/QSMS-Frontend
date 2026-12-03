import { ClipboardCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';
import { AttendanceStatusBadge, isCorrected, type AttendanceRecord } from '@/features/academics';
import type { StudentWithGroup } from '@/features/students';

import { HISTORY_PAGE_SIZE } from '../constants/query-keys';
import { useChildAttendance } from '../hooks/useChildAttendance';
import { ChildHistory, HistoryRow, type HistoryPaging } from './ChildHistory';
import { SessionWhen } from './SessionWhen';

/** One session of the child: its date and time (business zone), its group, and the status. */
function AttendanceRow({
  record,
  child,
  language,
}: {
  record: AttendanceRecord;
  child: StudentWithGroup;
  language: string;
}) {
  const { t } = useTranslation('academics');

  return (
    <HistoryRow
      badges={
        <>
          {isCorrected(record) ? (
            <Badge tone="warning">
              {t('history.attendance.corrected', {
                role: t(`attendance.role.${record.updatedByRole}`),
              })}
            </Badge>
          ) : null}
          <AttendanceStatusBadge status={record.status} />
        </>
      }
    >
      <SessionWhen record={record} child={child} language={language} />
    </HistoryRow>
  );
}

/**
 * The child's attendance (`GET /attendance/students/{id}`), one page at a
 * time as the API returns it, newest session first by default. Only what the
 * API recorded is listed: no rate or total is computed here.
 */
export function ChildAttendanceTab({
  child,
  ...paging
}: HistoryPaging & { child: StudentWithGroup }) {
  const { t, i18n } = useTranslation('parentPortal');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort } = paging;
  const params = useMemo(() => ({ page, pageSize: HISTORY_PAGE_SIZE, sort }), [page, sort]);
  const attendance = useChildAttendance(child.id, params);

  return (
    <ChildHistory
      {...paging}
      query={attendance}
      label={t('child.tabs.attendance')}
      errorTitle={t('history.attendance.error', { ns: 'academics' })}
      emptyIcon={ClipboardCheck}
      emptyTitle={t('child.attendance.emptyTitle')}
      emptyDescription={t('child.attendance.emptyDescription')}
      renderRow={(record) => (
        <AttendanceRow key={record.id} record={record} child={child} language={language} />
      )}
    />
  );
}
