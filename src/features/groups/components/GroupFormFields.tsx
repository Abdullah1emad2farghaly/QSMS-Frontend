import { Controller, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { FormField, Input } from '@/components/ui';
import { SurahPicker } from '@/features/quran';
import { TeacherPicker } from '@/features/teachers';
import { fieldErrorMessage } from '@/lib/forms';

import type { GroupFormInput, GroupFormValues } from '../schemas/group.schema';
import { LEARNING_MODES, MAX_GROUP_NAME_LENGTH, PROGRESSIONS } from '../types/group.types';
import { ChoiceCards } from './ChoiceCards';

interface GroupFormFieldsProps {
  form: UseFormReturn<GroupFormInput, unknown, GroupFormValues>;
  /** The Teacher is chosen at creation only; afterwards it has its own operation. */
  withTeacher: boolean;
}

/**
 * The fields of `POST /groups` / `PATCH /groups/{id}`: the name, the learning
 * mode, the progression and the starting surah (and, at creation, an optional
 * Teacher of the school). Each choice is required and starts unselected.
 */
export function GroupFormFields({ form, withTeacher }: GroupFormFieldsProps) {
  const { t } = useTranslation('groups');
  const errors = form.formState.errors;

  return (
    <div className="space-y-6">
      <FormField label={t('fields.name')} error={fieldErrorMessage(errors.name)} required>
        {(control) => (
          <Input
            {...control}
            {...form.register('name')}
            maxLength={MAX_GROUP_NAME_LENGTH}
            autoComplete="off"
          />
        )}
      </FormField>

      <Controller
        control={form.control}
        name="learningMode"
        render={({ field }) => (
          <ChoiceCards
            name="learningMode"
            legend={t('fields.learningMode')}
            value={field.value}
            onChange={field.onChange}
            error={fieldErrorMessage(errors.learningMode)}
            choices={LEARNING_MODES.map((mode) => ({
              value: mode,
              label: t(`learningMode.${mode}.label`),
              description: t(`learningMode.${mode}.description`),
            }))}
          />
        )}
      />

      <Controller
        control={form.control}
        name="progression"
        render={({ field }) => (
          <ChoiceCards
            name="progression"
            legend={t('fields.progression')}
            value={field.value}
            onChange={field.onChange}
            error={fieldErrorMessage(errors.progression)}
            choices={PROGRESSIONS.map((progression) => ({
              value: progression,
              label: t(`progression.${progression}.label`),
              description: t(`progression.${progression}.description`),
            }))}
          />
        )}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="startingSurah"
          render={({ field, fieldState }) => (
            <FormField
              label={t('fields.startingSurah')}
              hint={t('form.startingSurahHint')}
              error={fieldErrorMessage(fieldState.error)}
              required
            >
              {(control) => (
                <SurahPicker
                  {...control}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            </FormField>
          )}
        />

        {withTeacher ? (
          <Controller
            control={form.control}
            name="teacherId"
            render={({ field, fieldState }) => (
              <FormField
                label={t('fields.teacher')}
                hint={t('form.teacherHint')}
                error={fieldErrorMessage(fieldState.error)}
                optional
              >
                {(control) => (
                  <TeacherPicker
                    {...control}
                    clearable
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              </FormField>
            )}
          />
        ) : null}
      </div>
    </div>
  );
}
