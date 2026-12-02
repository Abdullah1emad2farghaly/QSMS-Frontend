import { useTranslation } from 'react-i18next';

import { LiveBadge, StatusBadge } from '@/components/ui';

import type { ClassSessionStatus, GroupStatus, SessionState } from '../types/group.types';
import { SESSION_STATUS_TONE } from '../utils/group-display';

export function GroupStatusBadge({ status }: { status: GroupStatus }) {
  const { t } = useTranslation('groups');
  return (
    <StatusBadge tone={status === 'ACTIVE' ? 'success' : 'neutral'} label={t(`status.${status}`)} />
  );
}

/** `sessionState` as read by the API at request time: OPEN while a session is open or in progress. */
export function SessionStateBadge({ state }: { state: SessionState }) {
  const { t } = useTranslation('groups');
  if (state === 'CLOSED') return null;
  return <LiveBadge label={t('sessionState.OPEN')} />;
}

export function ClassSessionBadge({ status }: { status: ClassSessionStatus }) {
  const { t } = useTranslation('groups');
  return <StatusBadge tone={SESSION_STATUS_TONE[status]} label={t(`sessions.status.${status}`)} />;
}
