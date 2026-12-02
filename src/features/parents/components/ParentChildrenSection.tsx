import { GraduationCap, Plus, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { DetailSection } from '@/components/shared';
import { Alert, Button, Skeleton, StatusBadge, type StatusTone } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { initialsOf } from '@/lib/utils/initials';

import { useParentChildren } from '../hooks/useParents';
import type { ChildStatus, Parent } from '../types/parent.types';

const CHILD_TONE: Record<ChildStatus, StatusTone> = {
  ACTIVE: 'success',
  INACTIVE: 'warning',
  ARCHIVED: 'neutral',
};

const addLinkClassName =
  'inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

/**
 * The Parent's children in the ACTIVE school (`GET /students/parents/{id}`,
 * other schools left out), each linking to the student's page and to the
 * group they are in now, and the way to register another child under this Parent.
 */
export function ParentChildrenSection({ parent, language }: { parent: Parent; language: string }) {
  const { t } = useTranslation('parents');
  const children = useParentChildren(parent.id);
  const count = children.data?.length;

  const addChild = (
    <Link to={SCHOOL_AREA_ROUTES.studentNewForParent(parent.id)} className={addLinkClassName}>
      <Plus aria-hidden className="size-4" />
      {t('children.add')}
    </Link>
  );

  return (
    <DetailSection
      headingId="parent-children"
      title={t('children.title')}
      description={
        count === undefined
          ? t('children.description')
          : t('children.count', { count, formatted: formatNumber(count, language) })
      }
      aside={addChild}
    >
      {children.data ? (
        children.data.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            className="py-10"
            title={t('children.emptyTitle')}
            description={t('children.emptyDescription')}
          />
        ) : (
          <ul className="divide-y divide-border">
            {children.data.map((child) => (
              <li key={child.id} className="flex items-center gap-3 px-5 py-3.5">
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary"
                >
                  {initialsOf(child.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    to={SCHOOL_AREA_ROUTES.student(child.id)}
                    className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {child.fullName}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {t('children.joined', {
                      date: formatCalendarDate(child.joinDate, language, 'medium'),
                    })}
                    {t('children.separator')}
                    {child.groupId === null ? (
                      t('children.noGroup')
                    ) : (
                      <Link
                        to={SCHOOL_AREA_ROUTES.group(child.groupId)}
                        className="hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {child.groupName ?? t('children.unnamedGroup')}
                      </Link>
                    )}
                  </p>
                </div>
                <StatusBadge
                  tone={CHILD_TONE[child.status]}
                  label={t(`status.${child.status}`, { ns: 'students' })}
                />
              </li>
            ))}
          </ul>
        )
      ) : children.isError ? (
        <div className="p-5">
          <Alert
            tone="danger"
            title={t('children.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={children.isFetching}
                onClick={() => void children.refetch()}
              >
                {children.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(children.error)}
          </Alert>
        </div>
      ) : (
        <div role="status" className="space-y-3 p-5">
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      )}
    </DetailSection>
  );
}
