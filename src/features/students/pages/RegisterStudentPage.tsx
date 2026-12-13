import { UserPlus } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, FormField, Input } from '@/components/ui';
import { AddressDetails, ParentPicker, useSchoolParents } from '@/features/parents';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { GenderChoice } from '../components/GenderChoice';
import { StudentNameFields } from '../components/StudentNameFields';
import { useRegisterStudent } from '../hooks/useStudents';
import {
  registerStudentSchema,
  type RegisterStudentInput,
  type RegisterStudentValues,
} from '../schemas/student.schema';
import { MAX_STUDENT_NAME_LENGTH } from '../types/student.types';
import { REGISTER_CODE_FIELDS, STUDENT_FIELD_ALIASES } from '../utils/student-errors';
import { composeStudentName, familyNamesOf } from '../utils/student-name';

const SERVER_FIELDS = ['parentId', 'ownName', 'nationalId', 'gender', 'joinDate'] as const;

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const secondaryLinkClassName =
  'inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * `POST /students` in the active school. The student is registered under ONE
 * Parent actively linked to this school (chosen from this school's Parents
 * only); that link is made here and never changes. The name carries the
 * Parent's first and second names as parts 2 and 3; the National ID has 14
 * digits and is unique system-wide; the gender is required (0.80.0) and never
 * preselected; an empty join date lets the API use today
 * (Africa/Cairo). The student has no address of their own: it is the Parent's.
 */
export default function RegisterStudentPage() {
  const { t, i18n } = useTranslation('students');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const schoolId = useActiveSchoolId();
  const parents = useSchoolParents();
  const register = useRegisterStudent();
  const form = useForm<RegisterStudentInput, unknown, RegisterStudentValues>({
    resolver: zodResolver(registerStudentSchema),
    defaultValues: {
      parentId: '',
      ownName: '',
      restOfName: '',
      nationalId: '',
      gender: '',
      joinDate: '',
    },
  });
  const errors = form.formState.errors;
  const [parentId, ownName, restOfName] = useWatch({
    control: form.control,
    name: ['parentId', 'ownName', 'restOfName'],
  });

  // `?parent=` (from a Parent's page) only preselects a Parent of THIS school's list; anything else is ignored.
  const requestedParent = searchParams.get('parent');
  useEffect(() => {
    if (!requestedParent || form.getValues('parentId') !== '') return;
    if (parents.data?.some((parent) => parent.id === requestedParent))
      form.setValue('parentId', requestedParent);
  }, [requestedParent, parents.data, form]);

  const parent = parents.data?.find((candidate) => candidate.id === parentId) ?? null;
  const family = parent ? familyNamesOf(parent.name) : null;
  const preview =
    family && ownName.trim()
      ? composeStudentName({ own: ownName, family, rest: restOfName })
      : null;

  const onSubmit = form.handleSubmit((values) => {
    if (schoolId === null || register.isPending) return;
    const chosen = parents.data?.find((candidate) => candidate.id === values.parentId);
    const names = chosen ? familyNamesOf(chosen.name) : null;
    if (!names) {
      form.setError('parentId', { message: 'students:validation.parentRequired' });
      return;
    }
    const fullName = composeStudentName({
      own: values.ownName,
      family: names,
      rest: values.restOfName,
    });
    if (fullName.length > MAX_STUDENT_NAME_LENGTH) {
      form.setError('restOfName', { message: 'students:validation.nameTooLong' });
      return;
    }
    register.mutate(
      {
        schoolId,
        parentId: values.parentId,
        fullName,
        nationalId: values.nationalId,
        gender: values.gender,
        joinDate: values.joinDate === '' ? null : values.joinDate,
      },
      {
        onSuccess: (student) => {
          toast.success(t('register.done', { name: student.fullName }));
          void navigate(SCHOOL_AREA_ROUTES.student(student.id), { replace: true });
        },
        onError: (error) => {
          applyServerFieldErrors(error, form.setError, {
            fields: SERVER_FIELDS,
            fieldAliases: STUDENT_FIELD_ALIASES,
            codeFields: REGISTER_CODE_FIELDS,
          });
        },
      },
    );
  });

  const showBanner = register.isError && Object.keys(errors).length === 0;
  const noParents = parents.data?.length === 0;

  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title={t('register.title')} description={t('register.description')} />

      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-6">
        <DetailSection
          headingId="register-student-parent"
          title={t('register.parentTitle')}
          description={t('register.parentDescription')}
        >
          <div className="space-y-4 px-5 py-5">
            <Controller
              control={form.control}
              name="parentId"
              render={({ field, fieldState }) => (
                <FormField
                  label={t('fields.parent')}
                  error={fieldErrorMessage(fieldState.error)}
                  required
                >
                  {(control) => (
                    <ParentPicker
                      {...control}
                      value={field.value === '' ? null : field.value}
                      onChange={(chosen) => {
                        field.onChange(chosen?.id ?? '');
                        if (form.formState.isSubmitted) void form.trigger(['parentId', 'ownName']);
                      }}
                      onBlur={field.onBlur}
                    />
                  )}
                </FormField>
              )}
            />
            {noParents ? (
              <Alert
                tone="info"
                action={
                  <Link to={SCHOOL_AREA_ROUTES.PARENT_NEW} className={secondaryLinkClassName}>
                    <UserPlus aria-hidden className="size-4" />
                    {t('register.registerParent')}
                  </Link>
                }
              >
                {t('register.noParents')}
              </Alert>
            ) : null}
            {parent ? (
              <div className="rounded-xl border border-border">
                <p className="border-b border-border px-5 py-3 text-sm text-muted-foreground">
                  {t('register.addressFromParent')}
                </p>
                <dl className="divide-y divide-border">
                  <AddressDetails address={parent.address} language={language} />
                </dl>
              </div>
            ) : null}
            {parent && !family ? (
              <Alert tone="warning">{t('register.parentNameUnreadable')}</Alert>
            ) : null}
          </div>
        </DetailSection>

        <DetailSection headingId="register-student-identity" title={t('register.identityTitle')}>
          <div className="space-y-5 px-5 py-5">
            <StudentNameFields
              family={family}
              ownInput={form.register('ownName')}
              restInput={form.register('restOfName')}
              ownError={fieldErrorMessage(errors.ownName)}
              restError={fieldErrorMessage(errors.restOfName)}
              preview={preview}
            />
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
