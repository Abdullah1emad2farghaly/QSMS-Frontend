import { RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { SectionQuery } from '@/components/feedback';
import { PageContainer } from '@/components/shared';
import { Alert, Button } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

/** A record page whose record failed to load (not a refusal): the failure and a retry, nothing else. */
export function RecordLoadError({
  title,
  query,
}: {
  title: string;
  query: Pick<SectionQuery<unknown>, 'error' | 'isFetching' | 'refetch'>;
}) {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <PageContainer>
      <Alert
        tone="danger"
        title={title}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(query.error)}
      </Alert>
    </PageContainer>
  );
}
