import { ArrowUpRight, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DetailSection } from '@/components/shared';
import { Skeleton } from '@/components/ui';
import { useParent } from '@/features/parents';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

/**
 * The student's ONE Parent (`GET /parents/{id}`): who they are and a way to
 * their page. The relationship is set at registration and never changes in
 * V1, so no action is offered here.
 */
export function StudentParentSection({ parentId }: { parentId: string }) {
  const { t } = useTranslation('students');
  const parent = useParent(parentId);

  return (
    <DetailSection
      headingId="student-parent"
      title={t('parent.title')}
      description={t('parent.description')}
    >
      <div className="flex items-start gap-3 px-5 py-4">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
        >
          <UsersRound className="size-5" />
        </span>
        {parent.data ? (
          <div className="min-w-0 flex-1">
            <Link
              to={SCHOOL_AREA_ROUTES.parent(parent.data.id)}
              className="inline-flex items-center gap-1 font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {parent.data.name}
              <ArrowUpRight aria-hidden className="size-3.5 shrink-0 rtl:-scale-x-100" />
            </Link>
            <bdi dir="ltr" className="block text-sm text-muted-foreground tabular-nums">
              {parent.data.phone}
            </bdi>
          </div>
        ) : parent.isError ? (
          <p className="pt-2 text-sm text-muted-foreground">{t('parent.unavailable')}</p>
        ) : (
          <div role="status" className="flex-1 space-y-2 pt-1">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-28" />
          </div>
        )}
      </div>
    </DetailSection>
  );
}
