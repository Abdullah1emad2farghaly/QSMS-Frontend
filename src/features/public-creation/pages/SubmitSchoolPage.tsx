import { useEffect, useMemo, useState } from 'react';
import { Controller, FormProvider, useForm, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Alert, Badge, Combobox, FormField, Input, type ComboboxOption } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';
import { AccountChip, AUTH_ROUTES, useAuth } from '@/features/auth';
import { useOrganizationLookup } from '@/features/reference-data';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';

import { ApplicantFields } from '../components/ApplicantFields';
import { GpsField } from '../components/GpsField';
import { LocationFields } from '../components/LocationFields';
import { LocationPath, ReviewList } from '../components/ReviewList';
import { SubmissionResult } from '../components/SubmissionResult';
import { WizardFrame } from '../components/WizardFrame';
import { useSubmitSchool } from '../hooks/usePublicCreation';
import {
  createSchoolSchema,
  EMPTY_APPLICANT,
  EMPTY_LOCATION,
  type SchoolFormInput,
  type SchoolFormValues,
} from '../schemas/registration.schema';
import type { SchoolSubmission } from '../types/public-creation.types';
import { ADDRESS_ERROR_CODES, codesTo, firstStepWithError } from '../utils/form-errors';

type FormPath = Path<SchoolFormInput>;

const STEP_FIELDS: readonly (readonly FormPath[])[] = [
  ['applicant'],
  ['organizationId', 'school.name'],
  ['school.location', 'school.gps'],
  [],
];

const SERVER_FIELDS: readonly FormPath[] = [
  'applicant.name',
  'applicant.phone',
  'applicant.password',
  'organizationId',
  'school.name',
  'school.location.countryId',
  'school.location.units',
  'school.location.villageName',
  'school.gps',
];

const FIELD_ALIASES: Partial<Record<string, FormPath>> = {
  'school.countryId': 'school.location.countryId',
  'school.administrativeUnitId': 'school.location.units',
  'school.villageName': 'school.location.villageName',
  'school.gps.latitude': 'school.gps',
  'school.gps.longitude': 'school.gps',
  'school.gps.accuracyMeters': 'school.gps',
};

const CODE_FIELDS: Partial<Record<string, FormPath>> = {
  INVALID_APPLICANT_NAME: 'applicant.name',
  INVALID_PHONE_NUMBER: 'applicant.phone',
  USER_PHONE_ALREADY_EXISTS: 'applicant.phone',
  SCHOOL_APPLICANT_IDENTITY_MISMATCH: 'applicant.phone',
  INVALID_PASSWORD: 'applicant.password',
  ORGANIZATION_NOT_FOUND: 'organizationId',
  SCHOOL_ORGANIZATION_INACTIVE: 'organizationId',
  INVALID_SCHOOL_NAME: 'school.name',
  SCHOOL_NAME_ALREADY_EXISTS: 'school.name',
  SCHOOL_COUNTRY_MISMATCH: 'school.location.countryId',
  PARENT_ADDRESS_COUNTRY_MISMATCH: 'school.location.units',
  INVALID_GEOGRAPHY_HIERARCHY: 'school.location.units',
  GEOGRAPHY_NODE_INACTIVE: 'school.location.units',
  GEOGRAPHY_NODE_NOT_FOUND: 'school.location.units',
  ...codesTo(ADDRESS_ERROR_CODES, 'school.location.units'),
  INVALID_GPS_COORDINATES: 'school.gps',
  GPS_ACCURACY_EXCEEDS_LIMIT: 'school.gps',
};

/**
 * Public school submission (`POST /schools/submissions`).
 * The school is created PENDING and grants no role or access until the
 * organization's manager approves it; the success screen says exactly that.
 */
export default function SubmitSchoolPage() {
  const { t } = useTranslation('registration');
  const location = useLocation();
  const { isAuthenticated, session } = useAuth();
  const isGuest = !isAuthenticated;
  const submitSchool = useSubmitSchool();
  const organizations = useOrganizationLookup();
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<{
    data: SchoolSubmission;
    asGuest: boolean;
    organizationName: string;
  } | null>(null);

  const schema = useMemo(() => createSchoolSchema(isGuest), [isGuest]);
  const form = useForm<SchoolFormInput, unknown, SchoolFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      applicant: { ...EMPTY_APPLICANT, phone: session?.user.phone ?? '' },
      organizationId: '',
      organizationName: '',
      school: { name: '', location: EMPTY_LOCATION, gps: null },
    },
    mode: 'onTouched',
  });

  useEffect(() => {
    if (session?.user.phone) form.setValue('applicant.phone', session.user.phone);
  }, [form, session?.user.phone]);

  const organizationOptions = useMemo<ComboboxOption[]>(
    () => (organizations.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [organizations.data],
  );

  const steps = [
    { id: 'applicant', label: t('steps.applicant') },
    { id: 'school', label: t('steps.school') },
    { id: 'location', label: t('steps.location') },
    { id: 'review', label: t('steps.review') },
  ];

  async function next() {
    const fields = STEP_FIELDS[step] ?? [];
    if (fields.length > 0 && !(await form.trigger([...fields], { shouldFocus: true }))) return;
    submitSchool.reset();
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  const submit = form.handleSubmit((values) => {
    if (submitSchool.isPending) return;
    const { applicant, school } = values;
    const lastUnit = school.location.units.at(-1);
    if (!lastUnit || !school.gps) return;

    submitSchool.mutate(
      {
        applicant: {
          name: applicant.name,
          phone: applicant.phone,
          ...(isGuest && applicant.password ? { password: applicant.password } : {}),
        },
        organizationId: values.organizationId,
        school: {
          name: school.name,
          // Sent so a wrong country is reported explicitly (SCHOOL_COUNTRY_MISMATCH).
          countryId: school.location.countryId,
          administrativeUnitId: lastUnit.id,
          villageName: school.location.villageName || null,
          gps: school.gps,
        },
      },
      {
        onSuccess: (data) =>
          setResult({ data, asGuest: isGuest, organizationName: values.organizationName }),
        onError: (error) => {
          if (hasErrorCode(error, 'ORGANIZATION_NOT_FOUND', 'SCHOOL_ORGANIZATION_INACTIVE')) {
            void organizations.refetch();
          }
          const applied = applyServerFieldErrors(error, form.setError, {
            fields: SERVER_FIELDS,
            fieldAliases: FIELD_ALIASES,
            codeFields: CODE_FIELDS,
          });
          if (applied) {
            const target = firstStepWithError(form, STEP_FIELDS);
            if (target !== null) setStep(target);
          }
        },
      },
    );
  });

  if (result) {
    const { school, applicant } = result.data;
    return (
      <AuthShell headerExtra={<AccountChip />}>
        <SubmissionResult
          tone="pending"
          title={t('schoolResult.title')}
          description={
            <>
              <p>{t('schoolResult.description', { organization: result.organizationName })}</p>
              {result.asGuest && applicant.accountCreated ? (
                <p className="mt-2">{t('schoolResult.accountCreated')}</p>
              ) : null}
            </>
          }
          details={[
            { label: t('schoolResult.name'), value: school.name },
            { label: t('schoolResult.code'), value: <bdi dir="ltr">{school.code}</bdi> },
            {
              label: t('schoolResult.status'),
              value: (
                <Badge tone={school.status === 'PENDING' ? 'warning' : 'neutral'}>
                  {t(`schoolStatus.${school.status}` as const)}
                </Badge>
              ),
            },
          ]}
          actions={
            <>
              <Link
                to={result.asGuest ? AUTH_ROUTES.LOGIN : AUTH_ROUTES.ACCOUNT}
                className={primaryLinkClass}
              >
                {result.asGuest ? t('schoolResult.signIn') : t('schoolResult.backToAccount')}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setStep(isGuest ? 0 : 1);
                  form.reset({
                    ...form.getValues(),
                    school: { name: '', location: EMPTY_LOCATION, gps: null },
                  });
                  submitSchool.reset();
                }}
                className={secondaryLinkClass}
              >
                {t('schoolResult.submitAnother')}
              </button>
            </>
          }
        />
      </AuthShell>
    );
  }

  const { errors } = form.formState;
  const error = submitSchool.error;
  const phoneTaken = isGuest && hasErrorCode(error, 'USER_PHONE_ALREADY_EXISTS');
  const fieldLevel =
    hasErrorCode(error, ...Object.keys(CODE_FIELDS)) || (error !== null && step < 3);

  const banner = phoneTaken ? (
    <Alert
      tone="warning"
      action={
        <Link
          to={`${AUTH_ROUTES.LOGIN}?redirect=${encodeURIComponent(location.pathname)}`}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t('applicant.signInInstead')}
        </Link>
      }
    >
      {t('applicant.phoneTakenHelp')}
    </Alert>
  ) : error && !fieldLevel ? (
    <Alert tone="danger">{getErrorMessage(error)}</Alert>
  ) : null;

  const values = form.getValues();

  return (
    <AuthShell width="wide" headerExtra={<AccountChip />}>
      <FormProvider {...form}>
        <WizardFrame
          title={t('school.title')}
          description={t('school.description')}
          steps={steps}
          current={step}
          banner={banner}
          onBack={() => setStep((current) => Math.max(current - 1, 0))}
          onSubmit={(event) => {
            event.preventDefault();
            if (step < steps.length - 1) void next();
            else void submit(event);
          }}
          submitting={submitSchool.isPending}
          submitLabel={t('school.submit')}
        >
          {step === 0 ? <ApplicantFields isGuest={isGuest} /> : null}

          {step === 1 ? (
            <>
              <Alert tone="info">{t('school.approvalNote')}</Alert>
              <Controller
                control={form.control}
                name="organizationId"
                render={({ field, fieldState }) => (
                  <FormField
                    label={t('school.organization')}
                    hint={t('school.organizationHint')}
                    error={fieldErrorMessage(fieldState.error)}
                    required
                  >
                    {(control) => (
                      <Combobox
                        {...control}
                        value={field.value || null}
                        onChange={(value, option) => {
                          field.onChange(value ?? '');
                          form.setValue('organizationName', option?.label ?? '');
                        }}
                        onBlur={field.onBlur}
                        options={organizationOptions}
                        loading={organizations.isLoading}
                        error={organizations.isError ? getErrorMessage(organizations.error) : null}
                        onRetry={() => void organizations.refetch()}
                        placeholder={t('school.organizationPlaceholder')}
                        emptyMessage={t('school.noOrganizations')}
                        clearable
                      />
                    )}
                  </FormField>
                )}
              />
              <FormField
                label={t('school.name')}
                error={fieldErrorMessage(errors.school?.name)}
                required
              >
                {(control) => (
                  <Input {...control} {...form.register('school.name')} maxLength={200} />
                )}
              </FormField>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <Controller
                control={form.control}
                name="school.location"
                render={({ field }) => (
                  <LocationFields
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    errors={errors.school?.location}
                    countryHint={t('school.countryHint')}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="school.gps"
                render={({ field, fieldState }) => (
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium">{t('gps.label')}</p>
                    <GpsField
                      value={field.value}
                      onChange={(gps) => {
                        field.onChange(gps);
                        void form.trigger('school.gps');
                      }}
                      error={fieldErrorMessage(fieldState.error)}
                    />
                  </div>
                )}
              />
            </>
          ) : null}

          {step === 3 ? (
            <ReviewList
              onEdit={setStep}
              sections={[
                {
                  title: t('steps.applicant'),
                  step: 0,
                  rows: [
                    { label: t('applicant.name'), value: values.applicant.name },
                    {
                      label: t('applicant.phone'),
                      value: <bdi dir="ltr">{values.applicant.phone}</bdi>,
                    },
                    {
                      label: t('review.account'),
                      value: isGuest ? t('review.newAccount') : t('review.existingAccount'),
                    },
                  ],
                },
                {
                  title: t('steps.school'),
                  step: 1,
                  rows: [
                    { label: t('school.organization'), value: values.organizationName },
                    { label: t('school.name'), value: values.school.name },
                  ],
                },
                {
                  title: t('steps.location'),
                  step: 2,
                  rows: [
                    {
                      label: t('review.address'),
                      value: <LocationPath location={values.school.location} />,
                    },
                    {
                      label: t('gps.label'),
                      value: values.school.gps ? (
                        <>
                          <bdi dir="ltr" className="block">
                            {values.school.gps.latitude}, {values.school.gps.longitude}
                          </bdi>
                          <span className="block font-normal text-muted-foreground">
                            {t('gps.accuracy', { meters: values.school.gps.accuracyMeters })}
                          </span>
                        </>
                      ) : (
                        '—'
                      ),
                    },
                  ],
                },
              ]}
            />
          ) : null}
        </WizardFrame>
      </FormProvider>

      {isGuest ? (
        <p className="mt-8 text-sm text-muted-foreground">
          {t('applicant.haveAccount')}{' '}
          <Link
            to={`${SHARED_ROUTES.LOGIN}?redirect=${encodeURIComponent(location.pathname)}`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('applicant.signIn')}
          </Link>
        </p>
      ) : null}
    </AuthShell>
  );
}

const primaryLinkClass =
  'inline-flex h-12 items-center justify-center rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';
const secondaryLinkClass =
  'inline-flex h-12 items-center justify-center rounded-lg border border-input bg-surface px-5 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';
