import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth';

import { useAllCollectors } from '../hooks/useBilling';

/**
 * Who recorded or reversed a payment. The API gives an account id only: it is
 * named when it is the signed-in user or a Collector currently linked to the
 * school; otherwise it is described, never guessed.
 */
export function ActorName({ userId }: { userId: string }) {
  const { t } = useTranslation('billing');
  const { session } = useAuth();
  const collectors = useAllCollectors();
  if (session?.user.id === userId) return <>{t('actor.you')}</>;
  const collector = collectors.data?.find((candidate) => candidate.userId === userId);
  if (collector) return <>{t('actor.collector', { name: collector.name })}</>;
  return <>{t('actor.other')}</>;
}
