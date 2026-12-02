import { ArrowLeft, SearchX } from 'lucide-react';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback';

import { PageContainer } from './Page';

interface UnavailableRecordProps {
  title: string;
  description: string;
  backTo: string;
  backLabel: string;
}

/**
 * A record the user may not see here (unknown, of another school or
 * organization, or refused by the API): nothing of it is shown, with a way back.
 */
export function UnavailableRecord({
  title,
  description,
  backTo,
  backLabel,
}: UnavailableRecordProps) {
  return (
    <PageContainer>
      <ErrorState
        fullScreen={false}
        icon={SearchX}
        title={title}
        description={description}
        action={
          <Link
            to={backTo}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
            {backLabel}
          </Link>
        }
      />
    </PageContainer>
  );
}
