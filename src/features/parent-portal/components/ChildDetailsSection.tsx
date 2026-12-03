import { useTranslation } from 'react-i18next';

import { DetailRow, DetailSection } from '@/components/shared';
import { StudentStatusBadge, type StudentWithGroup } from '@/features/students';
import { formatCalendarDate } from '@/lib/utils/format-date';

/** The child's record as `GET /students/{id}` returns it to their Parent. Read only. */
export function ChildDetailsSection({
  child,
  language,
}: {
  child: StudentWithGroup;
  language: string;
}) {
  const { t } = useTranslation('parentPortal');

  return (
    <DetailSection
      headingId="child-details"
      title={t('child.details.heading')}
      description={t('child.details.description')}
    >
      <dl className="divide-y divide-border">
        <DetailRow label={t('child.details.fullName')}>{child.fullName}</DetailRow>
        <DetailRow label={t('child.details.nationalId')}>
          <bdi dir="ltr" className="tabular-nums">
            {child.nationalId}
          </bdi>
        </DetailRow>
        <DetailRow label={t('child.details.status')}>
          <StudentStatusBadge status={child.status} />
        </DetailRow>
        <DetailRow label={t('child.details.joinDate')}>
          <time dateTime={child.joinDate}>{formatCalendarDate(child.joinDate, language)}</time>
        </DetailRow>
      </dl>
    </DetailSection>
  );
}
