import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, FormField, Input, type ComboboxOption } from '@/components/ui';
import { ReasonField } from '@/features/groups';
import { SurahPicker, useSurahs } from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import type { StudyRangeFormProps } from '../types/study-kit.types';
import {
  MEMORIZATION_UNITS,
  RANGE_DIRECTIONS,
  type RangeRequest,
} from '../types/teacher-workspace.types';
import {
  draftFromRange,
  emptyRangeDraft,
  positiveInteger,
  validateRange,
  type RangeDraft,
  type RangeErrors,
} from '../utils/memorization';
import { StartFromText } from './StartFromText';

/** The number of ayahs of the chosen surah, from the Quran structure (`GET /quran/surahs`), when loaded. */
export function useAyahCount(surah: number | null): number | null {
  const surahs = useSurahs();
  if (surah === null) return null;
  return surahs.data?.find((item) => item.number === surah)?.ayahCount ?? null;
}

/**
 * A memorization range as the API takes it: the starting surah and ayah, a
 * unit, an amount and a direction. The ayahs covered are the Quran Range
 * Engine's to calculate; the form only checks what it can know.
 */
export function RangeFields({
  value,
  onChange,
  errors,
  disabled = false,
}: {
  value: RangeDraft;
  onChange: (next: RangeDraft) => void;
  errors: RangeErrors;
  disabled?: boolean;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const ayahCount = useAyahCount(value.surah);

  const unitOptions = useMemo<ComboboxOption[]>(
    () =>
      MEMORIZATION_UNITS.map((unit) => ({
        value: unit,
        label: t(`memorization.range.units.${unit}`),
      })),
    [t],
  );
  const directionOptions = useMemo<ComboboxOption[]>(
    () =>
      RANGE_DIRECTIONS.map((direction) => ({
        value: direction,
        label: t(`progression.${direction}.label`, { ns: 'groups' }),
      })),
    [t],
  );
  const message = (field: keyof RangeErrors) => {
    const error = errors[field];
    if (!error) return undefined;
    return error === 'outOfRange'
      ? t('memorization.range.errors.outOfRange', { max: formatNumber(ayahCount ?? 0, language) })
      : t(`memorization.range.errors.${error}`);
  };

  const typedAyah = positiveInteger(value.ayah);
  const start =
    value.surah !== null && typedAyah !== null && ayahCount !== null && typedAyah <= ayahCount
      ? { surah: value.surah, ayah: typedAyah }
      : null;

  return (
    <div className="space-y-4">
      <FormField label={t('memorization.range.surah')} error={message('surah')} required>
        {(control) => (
          <SurahPicker
            {...control}
            value={value.surah}
            onChange={(surah) => onChange({ ...value, surah })}
          />
        )}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={t('memorization.range.ayah')}
          error={message('ayah')}
          hint={
            ayahCount === null
              ? undefined
              : t('memorization.range.ayahHint', { max: formatNumber(ayahCount, language) })
          }
          required
        >
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              value={value.ayah}
              onChange={(event) => onChange({ ...value, ayah: event.target.value })}
              disabled={disabled}
            />
          )}
        </FormField>
        <FormField label={t('memorization.range.amount')} error={message('amount')} required>
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              value={value.amount}
              onChange={(event) => onChange({ ...value, amount: event.target.value })}
              disabled={disabled}
            />
          )}
        </FormField>
        <FormField label={t('memorization.range.unit')} required>
          {(control) => (
            <Combobox
              {...control}
              value={value.unit}
              onChange={(unit) =>
                onChange({
                  ...value,
                  unit: MEMORIZATION_UNITS.find((candidate) => candidate === unit) ?? value.unit,
                })
              }
              options={unitOptions}
              disabled={disabled}
            />
          )}
        </FormField>
        <FormField label={t('memorization.range.direction')} required>
          {(control) => (
            <Combobox
              {...control}
              value={value.direction}
              onChange={(direction) =>
                onChange({
                  ...value,
                  direction:
                    RANGE_DIRECTIONS.find((candidate) => candidate === direction) ??
                    value.direction,
                })
              }
              options={directionOptions}
              disabled={disabled}
            />
          )}
        </FormField>
      </div>
      <StartFromText
        kind="memorization"
        start={start}
        onPick={(point) => onChange({ ...value, surah: point.surah, ayah: String(point.ayah) })}
        disabled={disabled}
      />
      <p className="text-xs text-pretty text-muted-foreground">{t('memorization.range.note')}</p>
    </div>
  );
}

/** The memorization range form of the range dialog: it validates, then hands over the request. */
export function MemorizationRangeForm({
  formId,
  initial,
  direction,
  withReason,
  pending,
  onSubmit,
}: StudyRangeFormProps<RangeRequest>) {
  const { t } = useTranslation('teacherWorkspace');
  const [draft, setDraft] = useState<RangeDraft>(() =>
    initial ? draftFromRange(initial) : emptyRangeDraft(direction),
  );
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<RangeErrors>({});
  const ayahCount = useAyahCount(draft.surah);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const checked = validateRange(draft, ayahCount);
    setErrors(checked.errors);
    if (!checked.request) return;
    const trimmed = reason.trim();
    onSubmit(checked.request, trimmed === '' ? undefined : trimmed);
  }

  return (
    <form id={formId} noValidate onSubmit={submit} className="space-y-4">
      <RangeFields
        value={draft}
        onChange={(next) => {
          setDraft(next);
          if (Object.keys(errors).length > 0) setErrors(validateRange(next, null).errors);
        }}
        errors={errors}
        disabled={pending}
      />
      {withReason ? (
        <ReasonField label={t('memorization.dialog.reason')} value={reason} onChange={setReason} />
      ) : null}
    </form>
  );
}
