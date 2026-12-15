import { CircleCheck, Info, LoaderCircle, Phone, UserRound } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, FormField, Input } from '@/components/ui';
import { AddressDetails, useParent, useParentByPhone, type ParentLookup } from '@/features/parents';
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
import { MAX_STUDENT_NAME_LENGTH, type RegistrationOutcome } from '../types/student.types';
import { REGISTER_CODE_FIELDS, REGISTER_FIELD_ALIASES } from '../utils/student-errors';
import { registrationFullName } from '../utils/student-name';

const SERVER_FIELDS = [
  'parentPhone',
  'villageName',
  'ownName',
  'nationalId',
  'gender',
  'joinDate',
] as const;
const PARENT_NAME_FIELDS = [
  'parentFirstName',
  'parentFatherName',
  'parentGrandfatherName',
] as const;

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/** What the form knows of the Parent of the typed phone, said in one line. */
function LookupNote({ lookup, language }: { lookup: ParentLookup; language: string }) {
  const { t } = useTranslation('students');
  if (lookup.status === 'idle') return null;
  if (lookup.status === 'searching') {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
        {t('register.lookup.searching')}
      </p>
    );
  }
  if (lookup.status === 'found') {
    const { parent } = lookup;
    return (
      <div role="status" className="rounded-xl border border-success/40 bg-success-soft/40">
        <div className="flex items-start gap-3 px-4 py-3">
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{t('register.lookup.found')}</p>
            <p className="font-semibold break-words">{parent.name}</p>
            <p className="text-sm text-pretty text-muted-foreground">
              {t('register.lookup.foundDetail')}
            </p>
          </div>
        </div>
        <dl className="divide-y divide-border border-t border-success/30">
          <AddressDetails address={parent.address} language={language} />
        </dl>
      </div>
    );
  }
  return (
    <div role="status" className="space-y-2">
      <p className="flex items-start gap-2 text-sm text-pretty">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        {lookup.status === 'notFound'
          ? t('register.lookup.notFound')
          : t('register.lookup.unknown')}
      </p>
      <p className="text-sm text-pretty text-muted-foreground">
        {t('register.lookup.accountRules')}
      </p>
    </div>
  );
}

/**
 * `POST /students` (0.88.0) in the active school. The student is registered
 * with their Parent's PHONE: a Parent of this school is found by it as the
 * number is typed (`useParentByPhone`) and the student takes their name;
 * otherwise the Parent's three names (and an optional village) are entered,
 * and the API links a Parent of another school of the organization or creates
 * their account. The full name is the student's name followed by the Parent's
 * three names: four parts, a compound name such as «عبد الله» counting as one
 * (the API counts them, so the form does not). The National ID has 14 digits
 * and is unique system-wide; the gender is required and never preselected; an
 * empty join date lets the API use today (Africa/Cairo). `?parent=` (from a
 * Parent's page) fills in that Parent's phone.
 */
export default function RegisterStudentPage() {
  const { t, i18n } = useTranslation('students');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const schoolId = useActiveSchoolId();
  const register = useRegisterStudent();
  const form = useForm<RegisterStudentInput, unknown, RegisterStudentValues>({
    resolver: zodResolver(registerStudentSchema),
    defaultValues: {
      parentPhone: '',
      parentFirstName: '',
      parentFatherName: '',
      parentGrandfatherName: '',
      villageName: '',
      ownName: '',
      nationalId: '',
      gender: '',
      joinDate: '',
    },
  });
  const errors = form.formState.errors;
  const [parentPhone, ownName, first, father, grandfather] = useWatch({
    control: form.control,
    name: [
      'parentPhone',
      'ownName',
      'parentFirstName',
      'parentFatherName',
      'parentGrandfatherName',
    ],
  });
  const lookup = useParentByPhone(parentPhone);
  const known = lookup.status === 'found' ? lookup.parent : null;
  const asksParentName = lookup.status === 'notFound' || lookup.status === 'unknown';

  // `?parent=` only fills in the phone of that Parent (one the caller may read); the rest follows the lookup.
  const requestedParent = searchParams.get('parent') ?? '';
  const requested = useParent(requestedParent, { enabled: requestedParent !== '' });
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current || !requested.data || form.getValues('parentPhone') !== '') return;
    filled.current = true;
    form.setValue('parentPhone', requested.data.phone);
  }, [requested.data, form]);

  const parentName = known
    ? known.name
    : [first, father, grandfather].map((part) => part.trim()).every(Boolean)
      ? [first, father, grandfather].join(' ')
      : null;
  const preview = parentName && ownName.trim() ? registrationFullName(ownName, parentName) : null;

  const onSubmit = form.handleSubmit((values) => {
    if (schoolId === null || register.isPending) return;
    // The Parent's names are asked only once the number is checked: wait for it.
    if (lookup.status === 'idle' || lookup.status === 'searching') {
      form.setError(
        'parentPhone',
        {
          message:
            lookup.status === 'idle'
              ? 'students:validation.parentPhoneIncomplete'
              : 'students:validation.parentPhoneChecking',
        },
        { shouldFocus: true },
      );
      return;
    }
    let name = known?.name ?? null;
    if (!known) {
      const parts = PARENT_NAME_FIELDS.map((field) => values[field]);
      const missing = PARENT_NAME_FIELDS.filter((_, index) => parts[index] === '');
      for (const field of missing) {
        form.setError(field, { message: 'common:validation.required' }, { shouldFocus: true });
      }
      if (missing.length > 0) return;
      name = parts.join(' ');
    }
    const fullName = registrationFullName(values.ownName, name ?? '');
    if (fullName.length > MAX_STUDENT_NAME_LENGTH) {
      form.setError('ownName', { message: 'students:validation.nameTooLong' });
      return;
    }
    register.mutate(
      {
        schoolId,
        fullName,
        nationalId: values.nationalId,
        gender: values.gender,
        joinDate: values.joinDate === '' ? null : values.joinDate,
        parentPhone: values.parentPhone,
        // Only a NEW Parent takes the village; the API ignores it otherwise.
        ...(known || values.villageName === '' ? {} : { villageName: values.villageName }),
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
            fieldAliases: REGISTER_FIELD_ALIASES,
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
        <DetailSection
          headingId="register-student-parent"
          title={t('register.parentTitle')}
          description={t('register.parentDescription')}
        >
          <div className="space-y-5 px-5 py-5">
            <FormField
              label={t('fields.parentPhone')}
              hint={t('register.phoneHint')}
              error={fieldErrorMessage(errors.parentPhone)}
              required
              className="sm:max-w-sm"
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

            <LookupNote lookup={lookup} language={language} />

            {asksParentName ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  {PARENT_NAME_FIELDS.map((field) => (
                    <FormField
                      key={field}
                      label={t(`fields.${field}`)}
                      error={fieldErrorMessage(errors[field])}
                      required
                    >
                      {(control) => (
                        <Input
                          {...control}
                          {...form.register(field)}
                          maxLength={100}
                          autoComplete="off"
                        />
                      )}
                    </FormField>
                  ))}
                </div>
                <FormField
                  label={t('fields.villageName')}
                  hint={t('register.villageHint')}
                  error={fieldErrorMessage(errors.villageName)}
                  optional
                  className="sm:max-w-md"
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
            ) : null}
          </div>
        </DetailSection>

        <DetailSection headingId="register-student-identity" title={t('register.identityTitle')}>
          <div className="space-y-5 px-5 py-5">
            <div className="space-y-3">
              <FormField
                label={t('register.ownNameLabel')}
                hint={t('register.ownNameHint')}
                error={fieldErrorMessage(errors.ownName)}
                required
                className="sm:max-w-sm"
              >
                {(control) => (
                  <Input
                    {...control}
                    {...form.register('ownName')}
                    maxLength={100}
                    autoComplete="off"
                  />
                )}
              </FormField>
              <p className="text-sm text-pretty text-muted-foreground">{t('register.nameRule')}</p>
              {preview ? (
                <p className="flex items-start gap-2 rounded-lg bg-primary-soft/60 px-3 py-2 text-sm">
                  <UserRound aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>
                    <span className="text-muted-foreground">{t('register.preview')} </span>
                    <span className="font-semibold break-words">{preview}</span>
                  </span>
                </p>
              ) : null}
            </div>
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
