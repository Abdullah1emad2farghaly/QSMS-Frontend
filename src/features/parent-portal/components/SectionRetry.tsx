import { RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

/** "Try again" for a section whose request failed. */
export function SectionRetry({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const { t } = useTranslation('common');
  return (
    <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying}>
      {retrying ? null : <RotateCw aria-hidden className="size-3.5" />}
      {t('actions.retry')}
    </Button>
  );
}
