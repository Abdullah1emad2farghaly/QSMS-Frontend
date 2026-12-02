import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, FormField, Input } from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useRegisterTeacher } from '../hooks/useTeachers';
import {
  registerTeacherSchema,
  type RegisterTeacherInput,
  type RegisterTeacherValues,
} from '../schemas/teacher.schema';
import { REGISTER_CODE_FIELDS, REGISTER_FIELDS } from '../utils/teacher-errors';

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * `POST /teachers` for the active school: a three-part name and a phone. A new
 * phone gets a new account; a known phone is reused only when the account's
 * name matches, and nothing of that account changes (not even a pending
 * password change). The password is never returned, so none is shown.
 */
export default function RegisterTeacherPage() {
  const { t } = useTranslation('teachers');
  const navigate = useNavigate();
  const schoolId = useActiveSchoolId();
  const register = useRegisterTeacher();
  const form = useForm<RegisterTeacherInput, unknown, RegisterTeacherValues>({
    resolver: zodResolver(registerTeacherSchema),
    defaultValues: { name: '', phone: '' },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((values) => {
    if (schoolId === null || register.isPending) return;
    register.mutate(
      { schoolId, name: values.name, phone: values.phone },
      {
        onSuccess: ({ teacher, accountCreated }) => {
          toast.success(t('register.done', { name: teacher.name }));
          void navigate(SCHOOL_AREA_ROUTES.teacher(teacher.id), {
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
        <DetailSection headingId="register-teacher-identity" title={t('register.identityTitle')}>
          <div className="grid gap-5 px-5 py-5">
            <FormField
              label={t('fields.name')}
              hint={t('register.nameHint')}
              error={fieldErrorMessage(errors.name)}
              required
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

        <Alert tone="info" title={t('register.accountTitle')}>
          {t('register.accountRules')}
        </Alert>

        {showBanner ? <Alert tone="danger">{getErrorMessage(register.error)}</Alert> : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to={SCHOOL_AREA_ROUTES.TEACHERS} className={cancelClassName}>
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
