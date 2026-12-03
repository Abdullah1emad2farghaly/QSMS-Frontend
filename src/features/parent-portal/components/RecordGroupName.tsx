import { useTranslation } from 'react-i18next';

import type { StudentWithGroup } from '@/features/students';

import { recordGroup } from '../utils/record-group';

/** The group of one of the child's records, in words (see `recordGroup`). */
export function RecordGroupName({ groupId, child }: { groupId: string; child: StudentWithGroup }) {
  const { t } = useTranslation('parentPortal');
  const group = recordGroup(groupId, child);
  return (
    <>
      {group.kind === 'current'
        ? (group.name ?? t('child.history.currentGroup'))
        : t('child.history.earlierGroup')}
    </>
  );
}
