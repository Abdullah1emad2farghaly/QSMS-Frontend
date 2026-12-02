import { MapPin } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, FormField, Input, Skeleton } from '@/components/ui';
import {
  addressUnits,
  SCHOOL_AREA_ROUTES,
  useActiveSchool,
  useActiveSchoolId,
} from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useRegisterParent } from '../hooks/useParents';
import {
  registerParentSchema,
  type RegisterParentInput,
  type RegisterParentValues,
} from '../schemas/parent.schema';
import { REGISTER_CODE_FIELDS, REGISTER_FIELDS } from '../utils/parent-errors';

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/** The area every Parent of this school takes: the school's own unit (read from `GET /schools/{id}`). */
function SchoolArea() {
  const { t } = useTranslation('parents');
  const school = useActiveSchool();

  if (school.data) {
    const units = addressUnits(school.data);
    return units.length > 0 ? (
      <p className="flex items-start gap-2 text-sm">
        <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span>{units.join(t('address.pathSeparator'))}</span>
      </p>
    ) : (
      <Alert tone="warning">{t('register.schoolHasNoArea')}</Alert>
    );
  }
  if (school.isError)
    return <p className="text-sm text-muted-foreground">{t('address.areaUnavailable')}</p>;
  return (
    <>
      <Skeleton className="h-5 w-64" />
      <span className="sr-only">{t('loading')}</span>
    </>
  );
}

/**
 * `POST /parents` for the active school: a three-part name, a phone and an
 * optional locality. A new phone gets a new account; a known phone is reused
 * only when the account's name matches, and nothing of that account changes.
 * The password is never returned, so none is shown.
 */
export default function RegisterParentPage() {
  const { t } = useTranslation('parents');
  const navigate = useNavigate();
  const schoolId = useActiveSchoolId();
  const register = useRegisterParent();
  const form = useForm<RegisterParentInput, unknown, RegisterParentValues>({
    resolver: zodResolver(registerParentSchema),
    defaultValues: { name: '', phone: '', villageName: '' },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((values) => {
    if (schoolId === null || register.isPending) return;
    register.mutate(
      { schoolId, name: values.name, phone: values.phone, villageName: values.villageName || null },
      {
        onSuccess: ({ parent, accountCreated }) => {
          toast.success(t('register.done', { name: parent.name }));
          void navigate(SCHOOL_AREA_ROUTES.parent(parent.id), {
            replace: true,
            state: { registered: accountCreated ? 'new-account' : 'existing-account' },
          });
        },
        onError: (error) => {
          applyServerFieldErrors(error, form.setError, {
            fields: REGISTER_FIELDS,
            codeFields: REGISTER_CODE_FIELDS,
          });
        },
      },
    );
  });

  const showBanner = register.isError && Object.keys(errors).length === 0;

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title={t('register.title')} description={t('register.description')} />

      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-6">
        <DetailSection headingId="register-parent-identity" title={t('register.identityTitle')}>
          <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
            <FormField
              label={t('fields.name')}
              hint={t('register.nameHint')}
              error={fieldErrorMessage(errors.name)}
              required
              className="sm:col-span-2"
            >
              {(control) => (
                <Input {...control} {...form.register('name')} maxLength={200} autoComplete="off" />
              )}
            </FormField>
            <FormField
              label={t('fields.phone')}
              hint={t('register.phoneHint')}
              error={fieldErrorMessage(errors.phone)}
              required
              className="sm:col-span-2"
            >
              {(control) => (
                <Input
                  {...control}
                  {...form.register('phone')}
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  maxLength={40}
                  autoComplete="off"
                  className="text-start"
                />
              )}
            </FormField>
          </div>
        </DetailSection>

        <DetailSection
          headingId="register-parent-address"
          title={t('register.addressTitle')}
          description={t('register.addressDescription')}
        >
          <div className="space-y-5 px-5 py-5">
            <div className="space-y-1.5">
              <p className="text-sm font-medium">{t('address.area')}</p>
              <SchoolArea />
            </div>
            <FormField
              label={t('fields.locality')}
              hint={t('locality.hint')}
              error={fieldErrorMessage(errors.villageName)}
              optional
            >
              {(control) => (
                <Input
                  {...control}
                  {...form.register('villageName')}
                  maxLength={200}
                  autoComplete="off"
                />
              )}
            </FormField>
          </div>
        </DetailSection>

        <Alert tone="info" title={t('register.accountTitle')}>
          {t('register.accountRules')}
        </Alert>

        {showBanner ? <Alert tone="danger">{getErrorMessage(register.error)}</Alert> : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to={SCHOOL_AREA_ROUTES.PARENTS} className={cancelClassName}>
            {t('actions.cancel', { ns: 'common' })}
          </Link>
          <Button type="submit" size="lg" loading={register.isPending}>
            {t('register.submit')}
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
