import { School, Users } from 'lucide-react';
import { useId, useMemo } from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Combobox, FormField, Input, type ComboboxOption } from '@/components/ui';
import { useActiveGroups } from '@/features/groups';
import { useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { fieldErrorMessage } from '@/lib/forms';
import { cn } from '@/lib/utils/cn';

import type { ExamFormInput, ExamFormValues } from '../schemas/exam.schema';
import { MAX_QUESTION_COUNT, MAX_SCORE_LIMIT } from '../types/exam.types';

const TARGETS = [
  { whole: false, icon: Users },
  { whole: true, icon: School },
] as const;

/**
 * The configuration of an exam: who it is for (groups or the whole school),
 * when (Africa/Cairo; the end is optional), how many questions and the ONE
 * maximum score per question. On creation, examiners can be chosen too.
 */
export function ExamFormFields({
  form,
  withExaminers,
}: {
  form: UseFormReturn<ExamFormInput, unknown, ExamFormValues>;
  withExaminers: boolean;
}) {
  const { t } = useTranslation('exams');
  const targetName = useId();
  const errors = form.formState.errors;
  const wholeSchool = form.watch('wholeSchool');
  const groups = useActiveGroups({ enabled: !wholeSchool });
  const teachers = useSchoolTeachers();

  const groupOptions = useMemo<ComboboxOption[]>(
    () => (groups.data ?? []).map((group) => ({ value: group.id, label: group.name })),
    [groups.data],
  );
  const teacherOptions = useMemo<ComboboxOption[]>(
    () =>
      (teachers.data ?? []).map((teacher) => ({
        value: teacher.id,
        label: teacher.name,
        description: teacher.phone,
        keywords: [teacher.phone.replace(/\D/g, '')],
      })),
    [teachers.data],
  );

  return (
    <div className="space-y-6">
      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-2 text-sm font-medium">{t('fields.target')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {TARGETS.map(({ whole, icon: Icon }) => {
            const checked = wholeSchool === whole;
            return (
              <label
                key={String(whole)}
                className={cn(
                  'relative flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring motion-reduce:transition-none',
                  checked ? 'border-primary bg-primary-soft/60' : 'border-input hover:bg-muted',
                )}
              >
                <input
                  type="radio"
                  name={targetName}
                  checked={checked}
                  onChange={() => {
                    form.setValue('wholeSchool', whole, { shouldDirty: true });
                    if (whole) form.setValue('groupIds', [], { shouldDirty: true });
                    form.clearErrors('groupIds');
                  }}
                  className="sr-only"
                />
                <Icon
                  aria-hidden
                  className={cn(
                    'mt-0.5 size-5 shrink-0',
                    checked ? 'text-primary' : 'text-muted-foreground',
                  )}
                />
                <span className="min-w-0 space-y-0.5">
                  <span className="block font-medium">
                    {t(whole ? 'targets.wholeSchool' : 'targets.someGroups')}
                  </span>
                  <span className="block text-sm text-pretty text-muted-foreground">
                    {t(whole ? 'form.wholeSchoolHint' : 'form.groupsHint')}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {wholeSchool ? null : (
        <Controller
          control={form.control}
          name="groupIds"
          render={({ field, fieldState }) => (
            <FormField
              label={t('fields.groups')}
              hint={t('form.activeGroupsOnly')}
              error={fieldErrorMessage(fieldState.error)}
              required
            >
              {(control) => (
                <Combobox
                  {...control}
                  multiple
                  clearable
                  value={field.value}
                  onChange={(value) => field.onChange([...value])}
                  onBlur={field.onBlur}
                  options={groupOptions}
                  loading={groups.isLoading}
                  error={groups.isError ? getErrorMessage(groups.error) : null}
                  onRetry={() => void groups.refetch()}
                  placeholder={t('form.groupsPlaceholder')}
                  emptyMessage={t('form.noActiveGroups')}
                />
              )}
            </FormField>
          )}
        />
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label={t('fields.startAt')}
          hint={t('form.timeZoneHint')}
          error={fieldErrorMessage(errors.startAt)}
          required
        >
          {(control) => <Input {...control} type="datetime-local" {...form.register('startAt')} />}
        </FormField>
        <FormField
          label={t('fields.endAt')}
          hint={t('form.endHint')}
          error={fieldErrorMessage(errors.endAt)}
          optional
        >
          {(control) => <Input {...control} type="datetime-local" {...form.register('endAt')} />}
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label={t('fields.questionCount')}
          hint={t('form.questionCountHint', { max: MAX_QUESTION_COUNT })}
          error={fieldErrorMessage(errors.questionCount)}
          required
        >
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              autoComplete="off"
              {...form.register('questionCount')}
            />
          )}
        </FormField>
        <FormField
          label={t('fields.maxScore')}
          hint={t('form.maxScoreHint', { max: MAX_SCORE_LIMIT })}
          error={fieldErrorMessage(errors.maxScore)}
          required
        >
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              autoComplete="off"
              {...form.register('maxScore')}
            />
          )}
        </FormField>
      </div>

      {withExaminers ? (
        <Controller
          control={form.control}
          name="examinerTeacherIds"
          render={({ field, fieldState }) => (
            <FormField
              label={t('fields.examiners')}
              hint={t('form.examinersHint')}
              error={fieldErrorMessage(fieldState.error)}
              optional
            >
              {(control) => (
                <Combobox
                  {...control}
                  multiple
                  clearable
                  value={field.value}
                  onChange={(value) => field.onChange([...value])}
                  onBlur={field.onBlur}
                  options={teacherOptions}
                  loading={teachers.isLoading}
                  error={teachers.isError ? getErrorMessage(teachers.error) : null}
                  onRetry={() => void teachers.refetch()}
                  placeholder={t('form.examinersPlaceholder')}
                  searchPlaceholder={t('form.examinersSearch')}
                  emptyMessage={t('form.noTeachers')}
                />
              )}
            </FormField>
          )}
        />
      ) : null}
    </div>
  );
}
