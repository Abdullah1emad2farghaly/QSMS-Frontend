import { ChevronRight, RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, Skeleton, StatusBadge } from '@/components/ui';
import { AUTH_ROUTES, useAuth } from '@/features/auth';
import { useAdministrativeUnits, useCountries } from '@/features/reference-data';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';

import { OrganizationUnavailable } from '../components/OrganizationUnavailable';
import { useActiveOrganization } from '../hooks/useActiveOrganization';
import type { Organization } from '../types/organization.types';
import { isOrganizationUnavailable } from '../utils/organization-errors';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-5 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

/** Country › … › unit › locality, flipping direction in RTL. */
function AddressPath({ organization }: { organization: Organization }) {
  const { t } = useTranslation('organization');
  const countries = useCountries();
  const unitId = organization.address.administrativeUnitId;
  const [unit] = useAdministrativeUnits(unitId ? [unitId] : []);

  const country = countries.data?.find((item) => item.id === organization.countryId)?.name;
  const details = unit?.data;
  const units = details
    ? [
        ...details.path.map((part) => part.name),
        ...(details.path.at(-1)?.id === details.id ? [] : [details.name]),
      ]
    : [];
  const parts = [country, ...units, organization.address.villageName].filter(
    (part): part is string => Boolean(part),
  );

  if (countries.isLoading || unit?.isLoading) return <Skeleton className="h-4 w-56" />;
  if (parts.length === 0)
    return <span className="text-muted-foreground">{t('profile.noAddress')}</span>;

  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
      {parts.map((part, index) => (
        <li key={`${part}-${index}`} className="flex items-center gap-1">
          {index > 0 ? (
            <ChevronRight aria-hidden className="size-3.5 text-muted-foreground rtl:rotate-180" />
          ) : null}
          {part}
        </li>
      ))}
    </ol>
  );
}

/**
 * Read-only profile of the ACTIVE organization (`GET /organizations/{id}`).
 * The API offers no way to edit an organization, so nothing here is editable.
 */
export default function OrganizationProfilePage() {
  const { t, i18n } = useTranslation('organization');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { session } = useAuth();
  const organization = useActiveOrganization();
  const canSwitch = (session?.availableEntities.length ?? 0) > 1;
  const switchLink = `${AUTH_ROUTES.SELECT_CONTEXT}?step=entity`;

  if (organization.isError && isOrganizationUnavailable(organization.error)) {
    return <OrganizationUnavailable />;
  }

  const data = organization.data;

  return (
    <PageContainer>
      <PageHeader
        title={data?.name ?? t('profile.title')}
        description={t('profile.description')}
        meta={
          data ? (
            <StatusBadge
              tone={data.status === 'ACTIVE' ? 'success' : 'neutral'}
              label={t(`status.${data.status}` as const)}
            />
          ) : null
        }
        actions={
          canSwitch ? (
            <Link
              to={switchLink}
              className="inline-flex h-10 items-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t('profile.switchOrganization')}
            </Link>
          ) : null
        }
      />

      {organization.isError ? (
        <Alert
          tone="danger"
          action={
            <Button variant="secondary" size="sm" onClick={() => void organization.refetch()}>
              <RotateCw aria-hidden className="size-3.5" />
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(organization.error)}
        </Alert>
      ) : (
        <section
          aria-labelledby="organization-details"
          aria-busy={organization.isPending || undefined}
          className="rounded-2xl border border-border bg-surface shadow-card"
        >
          <h2
            id="organization-details"
            className="border-b border-border px-5 py-4 text-base font-semibold"
          >
            {t('profile.detailsHeading')}
          </h2>
          {data ? (
            <dl className="divide-y divide-border">
              <Row label={t('profile.name')}>{data.name}</Row>
              <Row label={t('profile.code')}>
                <bdi dir="ltr">{data.code}</bdi>
              </Row>
              <Row label={t('profile.status')}>{t(`status.${data.status}` as const)}</Row>
              <Row label={t('profile.address')}>
                <AddressPath organization={data} />
              </Row>
              <Row label={t('profile.createdAt')}>{formatDateTime(data.createdAt, language)}</Row>
              <Row label={t('profile.updatedAt')}>{formatDateTime(data.updatedAt, language)}</Row>
            </dl>
          ) : (
            <div role="status" className="divide-y divide-border">
              <span className="sr-only">{t('profile.loading')}</span>
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="grid gap-2 px-5 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-48" />
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </PageContainer>
  );
}
