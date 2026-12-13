import { CalendarDays, Info, KeyRound, Pencil, Phone, RotateCw, Unlink } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';

import {
  CallLink,
  DangerZone,
  DetailRow,
  DetailSection,
  PageContainer,
  ProfileHeader,
  ReportLink,
  TemporaryPasswordDialog,
  UnavailableRecord,
} from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { EditAccountDialog } from '@/features/auth';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { AddressDetails } from '../components/AddressDetails';
import { EditLocalityDialog } from '../components/EditLocalityDialog';
import { ParentChildrenSection } from '../components/ParentChildrenSection';
import { UnlinkParentDialog } from '../components/UnlinkParentDialog';
import {
  useParent,
  useParentChildren,
  useResetParentPassword,
  useUpdateParentAccount,
} from '../hooks/useParents';
import type { Parent } from '../types/parent.types';
import { ACCOUNT_CODE_FIELDS, isParentUnavailable } from '../utils/parent-errors';

/** What the registration answered (`accountCreated`), carried once in the navigation state. */
function registrationOutcome(state: unknown): 'new-account' | 'existing-account' | null {
  if (typeof state !== 'object' || state === null || !('registered' in state)) return null;
  const { registered } = state;
  return registered === 'new-account' || registered === 'existing-account' ? registered : null;
}

function ParentDetails({ parent }: { parent: Parent }) {
  const { t, i18n } = useTranslation('parents');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const location = useLocation();
  const outcome = registrationOutcome(location.state);
  const [dialog, setDialog] = useState<'account' | 'password' | 'locality' | 'unlink' | null>(null);
  const updateAccount = useUpdateParentAccount(parent.id);
  const reset = useResetParentPassword(parent.id);
  // The same query as the children section (one request), kept to this school:
  // the removal is refused while the Parent has students here.
  const children = useParentChildren(parent.id);
  const kids = children.data;

  return (
    <PageContainer>
      {outcome ? (
        <Alert tone="success" title={t(`register.outcome.${outcome}.title`)} className="mb-6">
          {t(`register.outcome.${outcome}.body`)}
        </Alert>
      ) : null}

      <ProfileHeader
        name={parent.name}
        role={t('profile.role')}
        facts={[
          {
            icon: Phone,
            label: t('fields.phone'),
            value: (
              <bdi dir="ltr" className="tabular-nums">
                {parent.phone}
              </bdi>
            ),
          },
          {
            icon: CalendarDays,
            label: t('details.registeredAt'),
            value: t('profile.registeredOn', { date: formatDate(parent.createdAt, language) }),
          },
        ]}
        actions={
          <>
            <CallLink phone={parent.phone} label={t('profile.call')} />
            <ReportLink to={SCHOOL_AREA_ROUTES.reportOn('parent', parent.id)} />
          </>
        }
      />

      <div className="mb-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <DetailSection
          headingId="parent-record"
          title={t('details.recordTitle')}
          aside={
            <Button variant="secondary" size="sm" onClick={() => setDialog('account')}>
              <Pencil aria-hidden className="size-3.5" />
              {t('account.edit')}
            </Button>
          }
        >
          <dl className="divide-y divide-border">
            <DetailRow label={t('fields.name')}>{parent.name}</DetailRow>
            <DetailRow label={t('fields.phone')}>
              <bdi dir="ltr">{parent.phone}</bdi>
            </DetailRow>
            <DetailRow label={t('details.registeredAt')}>
              {formatDateTime(parent.createdAt, language)}
            </DetailRow>
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
            <p className="flex min-w-0 flex-1 basis-56 gap-2 text-xs text-pretty text-muted-foreground">
              <Info aria-hidden className="mt-px size-3.5 shrink-0" />
              {t('details.accountNote')}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                reset.reset();
                setDialog('password');
              }}
            >
              <KeyRound aria-hidden className="size-3.5" />
              {t('account.password')}
            </Button>
          </div>
        </DetailSection>

        <DetailSection
          headingId="parent-address"
          title={t('details.addressTitle')}
          description={t('details.addressDescription')}
          aside={
            <Button variant="secondary" size="sm" onClick={() => setDialog('locality')}>
              <Pencil aria-hidden className="size-3.5" />
              {t('locality.open')}
            </Button>
          }
        >
          <dl className="divide-y divide-border">
            <AddressDetails address={parent.address} language={language} />
          </dl>
        </DetailSection>

        <DangerZone
          headingId="parent-unlink"
          title={t('unlink.sectionTitle')}
          description={t('unlink.sectionDescription')}
          warning={
            kids && kids.length > 0
              ? t('unlink.blocked', {
                  count: kids.length,
                  formatted: formatNumber(kids.length, language),
                })
              : null
          }
          action={
            <Button variant="danger-outline" onClick={() => setDialog('unlink')}>
              <Unlink aria-hidden className="size-4" />
              {t('unlink.open')}
            </Button>
          }
        />
      </div>

      <ParentChildrenSection parent={parent} language={language} />

      <EditAccountDialog
        open={dialog === 'account'}
        onOpenChange={(open) => setDialog(open ? 'account' : null)}
        title={t('account.editTitle')}
        name={parent.name}
        phone={parent.phone}
        save={updateAccount}
        codeFields={ACCOUNT_CODE_FIELDS}
        note={t('account.childrenNote')}
      />
      <TemporaryPasswordDialog
        open={dialog === 'password'}
        onOpenChange={(open) => {
          setDialog(open ? 'password' : null);
          // The password is shown once: it is dropped from memory when the dialog closes.
          if (!open) reset.reset();
        }}
        name={parent.name}
        password={reset.data?.temporaryPassword ?? null}
        pending={reset.isPending}
        error={reset.error}
        onIssue={() => reset.mutate()}
      />
      <EditLocalityDialog
        parent={parent}
        open={dialog === 'locality'}
        onOpenChange={(open) => setDialog(open ? 'locality' : null)}
      />
      <UnlinkParentDialog
        parent={parent}
        open={dialog === 'unlink'}
        onOpenChange={(open) => setDialog(open ? 'unlink' : null)}
      />
    </PageContainer>
  );
}

/**
 * One Parent of the active school (`GET /parents/{id}`). A Parent the API
 * refuses, or one not linked to the ACTIVE school (the API also serves the
 * caller's other schools), is not shown.
 */
export default function ParentDetailsPage() {
  const { t } = useTranslation('parents');
  const { parentId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const parent = useParent(parentId);

  const unavailable = (
    <UnavailableRecord
      title={t('details.unavailableTitle')}
      description={t('details.unavailableDescription')}
      backTo={SCHOOL_AREA_ROUTES.PARENTS}
      backLabel={t('details.backToList')}
    />
  );

  if (schoolId === null || isParentUnavailable(parent.error)) return unavailable;
  if (parent.data && !parent.data.schoolIds.includes(schoolId)) return unavailable;
  if (parent.data) return <ParentDetails parent={parent.data} />;

  if (parent.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('details.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={parent.isFetching}
              onClick={() => void parent.refetch()}
            >
              {parent.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(parent.error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-48 rounded-2xl" />
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
