import { RotateCw } from 'lucide-react';
import { Controller, useForm, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';

import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, FormField, Input, Skeleton } from '@/components/ui';
import {
  isOrganizationUnavailable,
  ORGANIZATION_ROUTES,
  OrganizationUnavailable,
  useActiveOrganization,
  type Organization,
} from '@/features/organizations';
import {
  ADDRESS_ERROR_CODES,
  codesTo,
  GpsField,
  gpsSchema,
  LocationFields,
  locationSchema,
} from '@/features/public-creation';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { SchoolSection } from '../components/SchoolSection';
import { useCreateSchool } from '../hooks/useSchools';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'common:validation.required')
    .max(200, 'common:validation.tooLong'),
  location: locationSchema,
  gps: gpsSchema,
});
type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;
type FormPath = Path<FormInput>;

const SERVER_FIELDS: readonly FormPath[] = [
  'name',
  'location.units',
  'location.villageName',
  'gps',
];
const FIELD_ALIASES: Partial<Record<string, FormPath>> = {
  'school.name': 'name',
  'school.administrativeUnitId': 'location.units',
  'school.villageName': 'location.villageName',
  'school.gps': 'gps',
  'school.gps.latitude': 'gps',
  'school.gps.longitude': 'gps',
  'school.gps.accuracyMeters': 'gps',
};
const CODE_FIELDS: Partial<Record<string, FormPath>> = {
  INVALID_SCHOOL_NAME: 'name',
  SCHOOL_NAME_ALREADY_EXISTS: 'name',
  SCHOOL_ADMINISTRATIVE_UNIT_REQUIRED: 'location.units',
  ...codesTo(ADDRESS_ERROR_CODES, 'location.units'),
  INVALID_GPS_COORDINATES: 'gps',
  GPS_ACCURACY_EXCEEDS_LIMIT: 'gps',
};

const cancelClassName =
  'inline-flex h-11 items-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function CreateSchoolForm({ organization }: { organization: Organization }) {
  const { t } = useTranslation('schools');
  const navigate = useNavigate();
  const createSchool = useCreateSchool();
  const form = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      // The school always takes its organization's country: only the units are asked.
      location: { countryId: organization.countryId, countryName: '', units: [], villageName: '' },
      gps: null,
    },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((values) => {
    const lastUnit = values.location.units.at(-1);
    if (!lastUnit || !values.gps) return;
    createSchool.mutate(
      {
        organizationId: organization.id,
        school: {
          name: values.name,
          administrativeUnitId: lastUnit.id,
          villageName: values.location.villageName || null,
          gps: values.gps,
        },
      },
      {
        onSuccess: (school) => {
          toast.success(t('create.done', { name: school.name }), t('create.doneDetail'));
          void navigate(ORGANIZATION_ROUTES.school(school.id), { replace: true });
        },
        onError: (error) => {
          applyServerFieldErrors(error, form.setError, {
            fields: SERVER_FIELDS,
            fieldAliases: FIELD_ALIASES,
            codeFields: CODE_FIELDS,
          });
        },
      },
    );
  });

  const showBanner = createSchool.isError && Object.keys(errors).length === 0;

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-6">
      <Alert tone="info">{t('create.pendingNotice')}</Alert>

      <SchoolSection headingId="create-identity" title={t('create.identityTitle')}>
        <div className="px-5 py-5">
          <FormField label={t('create.name')} error={fieldErrorMessage(errors.name)} required>
            {(control) => (
              <Input {...control} {...form.register('name')} maxLength={200} autoComplete="off" />
            )}
          </FormField>
        </div>
      </SchoolSection>

      <SchoolSection
        headingId="create-address"
        title={t('create.addressTitle')}
        description={t('create.addressDescription')}
      >
        <div className="px-5 py-5">
          <Controller
            control={form.control}
            name="location"
            render={({ field }) => (
              <LocationFields
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                errors={errors.location}
                showCountry={false}
              />
            )}
          />
        </div>
      </SchoolSection>

      <SchoolSection
        headingId="create-gps"
        title={t('create.gpsTitle')}
        description={t('create.gpsDescription')}
      >
        <div className="px-5 py-5">
          <Controller
            control={form.control}
            name="gps"
            render={({ field, fieldState }) => (
              <GpsField
                value={field.value}
                onChange={(gps) => {
                  field.onChange(gps);
                  void form.trigger('gps');
                }}
                error={fieldErrorMessage(fieldState.error)}
              />
            )}
          />
        </div>
      </SchoolSection>

      {showBanner ? <Alert tone="danger">{getErrorMessage(createSchool.error)}</Alert> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link to={ORGANIZATION_ROUTES.SCHOOLS} className={cancelClassName}>
          {t('actions.cancel', { ns: 'common' })}
        </Link>
        <Button type="submit" size="lg" loading={createSchool.isPending}>
          {t('create.submit')}
        </Button>
      </div>
    </form>
  );
}

/** `POST /schools` in the ACTIVE organization. The new school starts PENDING. */
export default function CreateSchoolPage() {
  const { t } = useTranslation('schools');
  const organization = useActiveOrganization();

  if (isOrganizationUnavailable(organization.error)) return <OrganizationUnavailable />;

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title={t('create.title')} description={t('create.description')} />
      {organization.data ? (
        <CreateSchoolForm organization={organization.data} />
      ) : organization.isError ? (
        <Alert
          tone="danger"
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={organization.isFetching}
              onClick={() => void organization.refetch()}
            >
              {organization.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(organization.error)}
        </Alert>
      ) : (
        <div role="status" className="space-y-6">
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      )}
    </PageContainer>
  );
}
