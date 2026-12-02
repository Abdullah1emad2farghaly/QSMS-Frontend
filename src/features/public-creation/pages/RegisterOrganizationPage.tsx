import { useEffect, useMemo, useState } from 'react';
import { Controller, FormProvider, useForm, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Alert, Badge, FormField, Input } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';
import { AccountChip, AUTH_ROUTES, refreshSession, useAuth } from '@/features/auth';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';

import { ApplicantFields } from '../components/ApplicantFields';
import { LocationFields } from '../components/LocationFields';
import { LocationPath, ReviewList } from '../components/ReviewList';
import { SubmissionResult } from '../components/SubmissionResult';
import { WizardFrame } from '../components/WizardFrame';
import { useRegisterOrganization } from '../hooks/usePublicCreation';
import {
  createOrganizationSchema,
  EMPTY_APPLICANT,
  EMPTY_LOCATION,
  type OrganizationFormInput,
  type OrganizationFormValues,
} from '../schemas/registration.schema';
import type { OrganizationRegistration } from '../types/public-creation.types';
import { ADDRESS_ERROR_CODES, codesTo, firstStepWithError } from '../utils/form-errors';

type FormPath = Path<OrganizationFormInput>;

const STEP_FIELDS: readonly (readonly FormPath[])[] = [
  ['applicant'],
  ['organization.name', 'organization.location'],
  [],
];

const SERVER_FIELDS: readonly FormPath[] = [
  'applicant.name',
  'applicant.phone',
  'applicant.password',
  'organization.name',
  'organization.location.units',
  'organization.location.villageName',
];

const FIELD_ALIASES: Partial<Record<string, FormPath>> = {
  'organization.administrativeUnitId': 'organization.location.units',
  'organization.villageName': 'organization.location.villageName',
};

const CODE_FIELDS: Partial<Record<string, FormPath>> = {
  INVALID_APPLICANT_NAME: 'applicant.name',
  INVALID_PHONE_NUMBER: 'applicant.phone',
  USER_PHONE_ALREADY_EXISTS: 'applicant.phone',
  SCHOOL_APPLICANT_IDENTITY_MISMATCH: 'applicant.phone',
  INVALID_PASSWORD: 'applicant.password',
  INVALID_ORGANIZATION_NAME: 'organization.name',
  ORGANIZATION_NAME_ALREADY_EXISTS: 'organization.name',
  ORGANIZATION_COUNTRY_INVALID: 'organization.location.units',
  INVALID_ORGANIZATION_ADDRESS: 'organization.location.units',
  ...codesTo(ADDRESS_ERROR_CODES, 'organization.location.units'),
};

/**
 * Public organization registration (`POST /organizations`).
 * Signed out: creates the applicant's account and the organization in one call.
 * Signed in: the current account becomes ORGANIZATION_MANAGER of the new organization.
 */
export default function RegisterOrganizationPage() {
  const { t } = useTranslation('registration');
  const location = useLocation();
  const { isAuthenticated, session } = useAuth();
  const isGuest = !isAuthenticated;
  const register = useRegisterOrganization();
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<{ data: OrganizationRegistration; asGuest: boolean } | null>(
    null,
  );

  const schema = useMemo(() => createOrganizationSchema(isGuest), [isGuest]);
  const form = useForm<OrganizationFormInput, unknown, OrganizationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      applicant: { ...EMPTY_APPLICANT, phone: session?.user.phone ?? '' },
      organization: { name: '', location: EMPTY_LOCATION },
    },
    mode: 'onTouched',
  });

  // Signed in (here or in another tab): the applicant is the account itself.
  useEffect(() => {
    if (session?.user.phone) form.setValue('applicant.phone', session.user.phone);
  }, [form, session?.user.phone]);

  const steps = [
    { id: 'applicant', label: t('steps.applicant') },
    { id: 'organization', label: t('steps.organization') },
    { id: 'review', label: t('steps.review') },
  ];

  async function next() {
    const fields = STEP_FIELDS[step] ?? [];
    if (fields.length > 0 && !(await form.trigger([...fields], { shouldFocus: true }))) return;
    register.reset();
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  const submit = form.handleSubmit((values) => {
    if (register.isPending) return;
    const { applicant, organization } = values;
    const lastUnit = organization.location.units.at(-1);
    if (!lastUnit) return;

    register.mutate(
      {
        applicant: {
          name: applicant.name,
          phone: applicant.phone,
          ...(isGuest && applicant.password ? { password: applicant.password } : {}),
        },
        organization: {
          name: organization.name,
          administrativeUnitId: lastUnit.id,
          villageName: organization.location.villageName || null,
        },
      },
      {
        onSuccess: (data) => {
          setResult({ data, asGuest: isGuest });
          // The account just gained the ORGANIZATION_MANAGER role: reload roles and entities.
          if (!isGuest) void refreshSession().catch(() => undefined);
        },
        onError: (error) => {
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
    const { organization, applicant } = result.data;
    return (
      <AuthShell headerExtra={<AccountChip />}>
        <SubmissionResult
          tone="success"
          title={t('organizationResult.title')}
          description={
            result.asGuest && applicant.accountCreated
              ? t('organizationResult.guestDescription', { name: organization.name })
              : t('organizationResult.memberDescription', { name: organization.name })
          }
          details={[
            { label: t('organizationResult.name'), value: organization.name },
            {
              label: t('organizationResult.code'),
              value: <bdi dir="ltr">{organization.code}</bdi>,
            },
            {
              label: t('organizationResult.status'),
              value: (
                <Badge tone="success">
                  {t(`organizationStatus.${organization.status}` as const)}
                </Badge>
              ),
            },
          ]}
          actions={
            result.asGuest ? (
              <Link to={AUTH_ROUTES.LOGIN} className={primaryLinkClass}>
                {t('organizationResult.signIn')}
              </Link>
            ) : (
              <Link to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=role`} className={primaryLinkClass}>
                {t('organizationResult.switchToManager')}
              </Link>
            )
          }
        />
      </AuthShell>
    );
  }

  const { errors } = form.formState;
  const error = register.error;
  const phoneTaken = isGuest && hasErrorCode(error, 'USER_PHONE_ALREADY_EXISTS');
  const fieldLevel =
    hasErrorCode(error, ...Object.keys(CODE_FIELDS)) || (error !== null && step < 2);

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
          title={t('organization.title')}
          description={t('organization.description')}
          steps={steps}
          current={step}
          banner={banner}
          onBack={() => setStep((current) => Math.max(current - 1, 0))}
          onSubmit={(event) => {
            event.preventDefault();
            if (step < steps.length - 1) void next();
            else void submit(event);
          }}
          submitting={register.isPending}
          submitLabel={t('organization.submit')}
        >
          {step === 0 ? <ApplicantFields isGuest={isGuest} /> : null}

          {step === 1 ? (
            <>
              <FormField
                label={t('organization.name')}
                hint={t('organization.nameHint')}
                error={fieldErrorMessage(errors.organization?.name)}
                required
              >
                {(control) => (
                  <Input {...control} {...form.register('organization.name')} maxLength={200} />
                )}
              </FormField>
              <Controller
                control={form.control}
                name="organization.location"
                render={({ field }) => (
                  <LocationFields
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    errors={errors.organization?.location}
                  />
                )}
              />
            </>
          ) : null}

          {step === 2 ? (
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
                  title: t('steps.organization'),
                  step: 1,
                  rows: [
                    { label: t('organization.name'), value: values.organization.name },
                    {
                      label: t('review.address'),
                      value: <LocationPath location={values.organization.location} />,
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
