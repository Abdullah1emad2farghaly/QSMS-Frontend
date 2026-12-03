import { useTranslation } from 'react-i18next';

import { DateTile } from '@/components/shared';
import { BUSINESS_TIME_ZONE } from '@/features/groups';
import type { StudentWithGroup } from '@/features/students';
import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';

import { RecordGroupName } from './RecordGroupName';

/**
 * When a record's session took place, as the API gives it: the calendar date
 * (`occurrenceDate`, business zone) as a tile and in words, the start time in
 * the business zone, and the record's group.
 */
export function SessionWhen({
  record,
  child,
  language,
}: {
  record: { occurrenceDate: string; scheduledStart: string; groupId: string };
  child: StudentWithGroup;
  language: string;
}) {
  const { t } = useTranslation('academics');
  const date = formatCalendarDate(record.occurrenceDate, language, 'medium');

  return (
    <div className="flex min-w-0 items-center gap-3">
      <DateTile date={record.occurrenceDate} language={language} label={date} />
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">{date}</p>
        <p className="text-xs break-words text-muted-foreground">
          <span className="tabular-nums">
            {formatTimeInZone(record.scheduledStart, language, BUSINESS_TIME_ZONE, {
              zoneName: false,
            })}
          </span>
          {t('history.separator')}
          <RecordGroupName groupId={record.groupId} child={child} />
        </p>
      </div>
    </div>
  );
}
