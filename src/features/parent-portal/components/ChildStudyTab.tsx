import { BookOpenCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';
import { MatchBadge, RangeView, type StudyKind, type StudyRecord } from '@/features/academics';
import type { StudentWithGroup } from '@/features/students';
import { formatDate } from '@/lib/utils/format-date';

import { HISTORY_PAGE_SIZE } from '../constants/query-keys';
import { useChildStudy } from '../hooks/useChildStudy';
import { ChildHistory, HistoryRow, type HistoryPaging } from './ChildHistory';
import { RecordGroupName } from './RecordGroupName';

/**
 * One memorization or revision record: when it was recorded and in which
 * group, the range as the API calculated it, whether it is exactly the
 * assignment (`matchesAssignment`, the API's), and "Corrected" when it changed
 * after it was recorded (`updatedAt` later than `recordedAt`).
 */
function StudyRow({
  record,
  child,
  language,
}: {
  record: StudyRecord;
  child: StudentWithGroup;
  language: string;
}) {
  const { t } = useTranslation('parentPortal');

  return (
    <HistoryRow
      badges={
        <>
          {record.updatedAt !== record.recordedAt ? (
            <Badge tone="warning">{t('child.study.corrected')}</Badge>
          ) : null}
          <MatchBadge value={record.matchesAssignment} />
        </>
      }
    >
      <div className="min-w-0 space-y-2">
        <p className="text-xs break-words text-muted-foreground">
          {t('history.recordedOn', {
            ns: 'academics',
            date: formatDate(record.recordedAt, language),
          })}
          {t('history.separator', { ns: 'academics' })}
          <RecordGroupName groupId={record.groupId} child={child} />
        </p>
        <RangeView range={record.range} language={language} />
      </div>
    </HistoryRow>
  );
}

/**
 * The child's memorization or revision records
 * (`GET /memorization|revision/students/{id}/records`), one page at a time as
 * the API returns them, newest session first by default. Read only.
 */
export function ChildStudyTab({
  kind,
  child,
  ...paging
}: HistoryPaging & { kind: StudyKind; child: StudentWithGroup }) {
  const { t, i18n } = useTranslation('parentPortal');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort } = paging;
  const params = useMemo(() => ({ page, pageSize: HISTORY_PAGE_SIZE, sort }), [page, sort]);
  const records = useChildStudy(kind, child.id, params);

  return (
    <ChildHistory
      {...paging}
      query={records}
      label={t(`child.tabs.${kind}`)}
      errorTitle={t(`history.${kind}.error`, { ns: 'academics' })}
      emptyIcon={BookOpenCheck}
      emptyTitle={t(`child.study.${kind}.emptyTitle`)}
      emptyDescription={t(`child.study.${kind}.emptyDescription`)}
      renderRow={(record) => (
        <StudyRow key={record.id} record={record} child={child} language={language} />
      )}
    />
  );
}
