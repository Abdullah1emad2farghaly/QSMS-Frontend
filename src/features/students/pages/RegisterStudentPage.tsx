import { Info, Phone } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, FormField, Input } from '@/components/ui';
import { useParent } from '@/features/parents';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { GenderChoice } from '../components/GenderChoice';
import { useRegisterStudent } from '../hooks/useStudents';
import {
  registerStudentSchema,
  type RegisterStudentInput,
  type RegisterStudentValues,
} from '../schemas/student.schema';
import type { RegistrationOutcome } from '../types/student.types';
import { REGISTER_CODE_FIELDS } from '../utils/student-errors';

/** The request body's fields, as the API names them in its field errors. */
const SERVER_FIELDS = [
  'fullName',
  'nationalId',
  'gender',
  'joinDate',
  'parentPhone',
  'villageName',
] as const;

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * `POST /students` (0.88.0) in the active school, field for field: the
 * student's full name (four parts: the student's own name, then the Parent's
 * three-part name; a compound name such as «عبد الله» is one part, and the API
 * counts them), the National ID (14 digits, unique system-wide), the gender
 * (required, never preselected), an optional join date (empty = today,
 * Cairo), the Parent's phone and an optional village. The API finds the Parent
 * by the phone, links a Parent of the organization to the school, or creates
 * the Parent's account (the village is used only then); the student's page
 * then says which happened. `?parent=` (from a Parent's page) fills in that
 * Parent's phone.
 */
export default function RegisterStudentPage() {
  const { t } = useTranslation('students');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const schoolId = useActiveSchoolId();
  const register = useRegisterStudent();
  const form = useForm<RegisterStudentInput, unknown, RegisterStudentValues>({
    resolver: zodResolver(registerStudentSchema),
    defaultValues: {
      fullName: '',
      nationalId: '',
      gender: '',
      joinDate: '',
      parentPhone: '',
      villageName: '',
    },
  });
  const errors = form.formState.errors;

  // `?parent=` only fills in the phone of that Parent (one the caller may read).
  const requestedParent = searchParams.get('parent') ?? '';
  const requested = useParent(requestedParent, { enabled: requestedParent !== '' });
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current || !requested.data || form.getValues('parentPhone') !== '') return;
    filled.current = true;
    form.setValue('parentPhone', requested.data.phone);
  }, [requested.data, form]);

  const onSubmit = form.handleSubmit((values) => {
    if (schoolId === null || register.isPending) return;
    register.mutate(
      {
        schoolId,
        fullName: values.fullName,
        nationalId: values.nationalId,
        gender: values.gender,
        joinDate: values.joinDate === '' ? null : values.joinDate,
        parentPhone: values.parentPhone,
        ...(values.villageName === '' ? {} : { villageName: values.villageName }),
      },
      {
        onSuccess: (student) => {
          toast.success(t('register.done', { name: student.fullName }));
          const outcome: RegistrationOutcome = {
            parentAccountCreated: student.parentAccountCreated,
            parentLinkedToSchool: student.parentLinkedToSchool,
          };
          void navigate(SCHOOL_AREA_ROUTES.student(student.id), {
            replace: true,
            state: { registration: outcome },
          });
        },
        onError: (error) => {
          applyServerFieldErrors(error, form.setError, {
            fields: SERVER_FIELDS,
            codeFields: REGISTER_CODE_FIELDS,
          });
        },
      },
    );
  });

  const showBanner = register.isError && Object.keys(errors).length === 0;

  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title={t('register.title')} description={t('register.description')} />

      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-6">
        <DetailSection headingId="register-student-identity" title={t('register.identityTitle')}>
          <div className="space-y-5 px-5 py-5">
            <FormField
              label={t('register.fullNameLabel')}
              hint={t('register.fullNameHint')}
              error={fieldErrorMessage(errors.fullName)}
              required
            >
              {(control) => (
                <Input
                  {...control}
                  {...form.register('fullName')}
                  maxLength={1000}
                  autoComplete="off"
                />
              )}
            </FormField>
            <Controller
              control={form.control}
              name="gender"
              render={({ field, fieldState }) => (
                <GenderChoice
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={fieldErrorMessage(fieldState.error)}
                />
              )}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                label={t('fields.nationalId')}
                hint={t('register.nationalIdHint')}
                error={fieldErrorMessage(errors.nationalId)}
                required
              >
                {(control) => (
                  <Input
                    {...control}
                    {...form.register('nationalId')}
                    inputMode="numeric"
                    dir="ltr"
                    maxLength={40}
                    autoComplete="off"
                    className="text-start tabular-nums"
                  />
                )}
              </FormField>
              <FormField
                label={t('fields.joinDate')}
                hint={t('register.joinDateHint')}
                error={fieldErrorMessage(errors.joinDate)}
                optional
              >
                {(control) => <Input {...control} {...form.register('joinDate')} type="date" />}
              </FormField>
            </div>
          </div>
        </DetailSection>

        <DetailSection
          headingId="register-student-parent"
          title={t('register.parentTitle')}
          description={t('register.parentDescription')}
        >
          <div className="space-y-5 px-5 py-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                label={t('fields.parentPhone')}
                hint={t('register.phoneHint')}
                error={fieldErrorMessage(errors.parentPhone)}
                required
              >
                {(control) => (
                  <div className="relative">
                    <Phone
                      aria-hidden
                      className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      {...control}
                      {...form.register('parentPhone')}
                      type="tel"
                      inputMode="tel"
                      dir="ltr"
                      maxLength={40}
                      autoComplete="off"
                      className="ps-9 text-start tabular-nums"
                    />
                  </div>
                )}
              </FormField>
              <FormField
                label={t('fields.villageName')}
                hint={t('register.villageHint')}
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
            <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t('register.accountRules')}
            </p>
          </div>
        </DetailSection>

        {showBanner ? <Alert tone="danger">{getErrorMessage(register.error)}</Alert> : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to={SCHOOL_AREA_ROUTES.STUDENTS} className={cancelClassName}>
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
