import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth';
import type { ClassSession } from '@/features/groups';
import { cn } from '@/lib/utils/cn';

/**
 * Why a cancelled session was cancelled, from the API's own fields only:
 * the Teacher's reason (said as "you" when the signed-in account cancelled it,
 * `cancelledBy` being the Teacher's user id), or the system's, because the
 * slot was retired before the session started.
 */
export function SessionCancellationNote({
  session,
  className,
}: {
  session: ClassSession;
  className?: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const { session: auth } = useAuth();
  if (session.status !== 'CANCELLED') return null;

  let note: string;
  if (session.cancelSource === 'TEACHER') {
    const reason = session.cancelReason ?? '';
    note =
      session.cancelledBy !== null && session.cancelledBy === auth?.user.id
        ? t('session.cancelledByYou', { reason })
        : t('sessions.cancelledByTeacher', { ns: 'groups', reason });
  } else if (session.cancelSource === 'SCHEDULE_SLOT_RETIRED' && session.slotRetireReason) {
    note = t(`sessions.cancelledBySlot.${session.slotRetireReason}`, { ns: 'groups' });
  } else {
    note = t('sessions.cancelledBySystem', { ns: 'groups' });
  }

  return (
    <p className={cn('text-xs text-pretty break-words text-muted-foreground', className)}>{note}</p>
  );
}
