import { useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Combobox,
  FormField,
  Input,
  type ComboboxOption,
  type FieldControlProps,
} from '@/components/ui';
import { ReasonField } from '@/features/groups';
import { QURAN_PAGES, SurahPicker, useQuarters, useSurahs } from '@/features/quran';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import type { StudyRangeFormProps } from '../types/study-kit.types';
import {
  QURAN_QUARTERS,
  RANGE_DIRECTIONS,
  REVISION_UNITS,
  type RevisionRangeRequest,
} from '../types/teacher-workspace.types';
import { positiveInteger } from '../utils/memorization';
import {
  draftFromRevisionRange,
  validateRevisionRange,
  type RevisionDraft,
  type RevisionErrors,
  type RevisionForm,
} from '../utils/revision';
import { useAyahCount } from './RangeFields';
import { PagePreview, StartPreview } from './RangePreviews';
import { StartFromText } from './StartFromText';

const FORMS: readonly RevisionForm[] = ['START_UNIT_AMOUNT', 'FROM_SURAH_TO_SURAH'];

const QUARTER_KEYS = [
  'mushaf.marks.quarter1',
  'mushaf.marks.quarter2',
  'mushaf.marks.quarter3',
  'mushaf.marks.quarter4',
] as const;

/**
 * The quarter a revision starts at, chosen from the 240 quarters of
 * `GET /quran/quarters` (hizb and quarter, and the ayah each starts at), or
 * typed while the list is not available.
 */
function QuarterField({
  control,
  value,
  onChange,
  disabled,
}: {
  control: FieldControlProps;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const quarters = useQuarters();
  const surahs = useSurahs();
  const options = useMemo<ComboboxOption[]>(
    () =>
      (quarters.data ?? []).map((quarter) => {
        const name =
          surahs.data?.find((surah) => surah.number === quarter.start.surah)?.nameAr ??
          formatNumber(quarter.start.surah, language);
        return {
          value: String(quarter.quarter),
          label: `${formatNumber(quarter.quarter, language)} · ${t(
            QUARTER_KEYS[(quarter.quarter - 1) % 4] ?? QUARTER_KEYS[0],
            { number: formatNumber(quarter.hizb, language) },
          )}`,
          description: t('mushaf.index.startsAt', {
            at: t('mushaf.index.at', {
              surah: name,
              ayah: formatNumber(quarter.start.ayah, language),
            }),
          }),
          keywords: [String(quarter.quarter), String(quarter.hizb), name],
        };
      }),
    [quarters.data, surahs.data, t, language],
  );
  if (!quarters.data) {
    return (
      <Input
        {...control}
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    );
  }
  return (
    <Combobox
      {...control}
      value={options.some((option) => option.value === value) ? value : null}
      onChange={(next) => onChange(next ?? '')}
      options={options}
      placeholder={t('preview.chooseQuarter')}
      disabled={disabled}
    />
  );
}

/** The two input forms, as a pair of radio buttons. */
function FormChoice({
  value,
  onChange,
  disabled,
}: {
  value: RevisionForm;
  onChange: (form: RevisionForm) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const name = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{t('revision.range.form')}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {FORMS.map((form) => (
          <label
            key={form}
            className={cn(
              'flex cursor-pointer items-start gap-2 rounded-lg border border-input bg-surface px-3 py-2.5 text-sm',
              'has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
              disabled && 'cursor-not-allowed opacity-60',
            )}
          >
            <input
              type="radio"
              name={name}
              value={form}
              checked={value === form}
              onChange={() => onChange(form)}
              disabled={disabled}
              className="mt-0.5 size-4 shrink-0 accent-current"
            />
            <span className="min-w-0">
              <span className="block font-medium">{t(`revision.range.forms.${form}.label`)}</span>
              <span className="block text-xs text-pretty text-muted-foreground">
                {t(`revision.range.forms.${form}.hint`)}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * A revision range as the API takes it, in exactly one of two forms: a start,
 * a unit (ayahs, pages, quarters or surahs: no lines for revision), an amount
 * and a direction; or complete surahs from one to another. The start depends
 * on the unit: an ayah inside a surah, a page, a quarter (1–240) or a surah.
 * The ayahs covered are the Quran Range Engine's to calculate.
 */
export function RevisionRangeFields({
  value,
  onChange,
  errors,
  disabled = false,
}: {
  value: RevisionDraft;
  onChange: (next: RevisionDraft) => void;
  errors: RevisionErrors;
  disabled?: boolean;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const ayahCount = useAyahCount(value.unit === 'AYAHS' ? value.surah : null);

  const unitOptions = useMemo<ComboboxOption[]>(
    () =>
      REVISION_UNITS.map((unit) => ({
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
  const quarters = useQuarters();
  const startMax =
    value.unit === 'AYAHS'
      ? ayahCount
      : value.unit === 'QUARTERS'
        ? QURAN_QUARTERS
        : value.unit === 'PAGES'
          ? QURAN_PAGES
          : null;
  const typedStart = positiveInteger(value.start);
  const validStart =
    typedStart !== null && startMax !== null && typedStart <= startMax ? typedStart : null;
  const quarterStart =
    value.unit === 'QUARTERS' && validStart !== null
      ? (quarters.data?.find((quarter) => quarter.quarter === validStart)?.start ?? null)
      : null;
  const message = (field: keyof RevisionErrors) => {
    const error = errors[field];
    if (!error) return undefined;
    if (error !== 'outOfRange') return t(`memorization.range.errors.${error}`);
    if (value.unit === 'AYAHS') {
      return t('memorization.range.errors.outOfRange', {
        max: formatNumber(ayahCount ?? 0, language),
      });
    }
    return value.unit === 'PAGES'
      ? t('revision.range.errors.pageOutOfRange', { max: formatNumber(QURAN_PAGES, language) })
      : t('revision.range.errors.quarterOutOfRange', {
          max: formatNumber(QURAN_QUARTERS, language),
        });
  };

  return (
    <div className="space-y-4">
      <FormChoice
        value={value.form}
        onChange={(form) => onChange({ ...value, form })}
        disabled={disabled}
      />

      {value.form === 'FROM_SURAH_TO_SURAH' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('revision.range.fromSurah')} error={message('fromSurah')} required>
            {(control) => (
              <SurahPicker
                {...control}
                value={value.fromSurah}
                onChange={(fromSurah) => onChange({ ...value, fromSurah })}
              />
            )}
          </FormField>
          <FormField label={t('revision.range.toSurah')} error={message('toSurah')} required>
            {(control) => (
              <SurahPicker
                {...control}
                value={value.toSurah}
                onChange={(toSurah) => onChange({ ...value, toSurah })}
              />
            )}
          </FormField>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('memorization.range.unit')} required>
            {(control) => (
              <Combobox
                {...control}
                value={value.unit}
                onChange={(unit) => {
                  const next = REVISION_UNITS.find((candidate) => candidate === unit);
                  // A typed start means something else in another unit (ayah, page, quarter).
                  if (next && next !== value.unit) onChange({ ...value, unit: next, start: '' });
                }}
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
          {value.unit === 'AYAHS' || value.unit === 'SURAHS' ? (
            <FormField
              label={
                value.unit === 'AYAHS'
                  ? t('memorization.range.surah')
                  : t('revision.range.startSurah')
              }
              error={message('surah')}
              required
            >
              {(control) => (
                <SurahPicker
                  {...control}
                  value={value.surah}
                  onChange={(surah) => onChange({ ...value, surah })}
                />
              )}
            </FormField>
          ) : null}
          {value.unit === 'SURAHS' ? null : (
            <FormField
              label={t(`revision.range.start.${value.unit}`)}
              error={message('start')}
              hint={
                startMax === null
                  ? undefined
                  : t('memorization.range.ayahHint', { max: formatNumber(startMax, language) })
              }
              required
            >
              {(control) =>
                value.unit === 'QUARTERS' ? (
                  <QuarterField
                    control={control}
                    value={value.start}
                    onChange={(start) => onChange({ ...value, start })}
                    disabled={disabled}
                  />
                ) : (
                  <Input
                    {...control}
                    inputMode="numeric"
                    value={value.start}
                    onChange={(event) => onChange({ ...value, start: event.target.value })}
                    disabled={disabled}
                  />
                )
              }
            </FormField>
          )}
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
        </div>
      )}
      {value.form === 'START_UNIT_AMOUNT' ? (
        value.unit === 'AYAHS' ? (
          <StartFromText
            kind="revision"
            start={
              value.surah !== null && validStart !== null
                ? { surah: value.surah, ayah: validStart }
                : null
            }
            onPick={(point) =>
              onChange({ ...value, surah: point.surah, start: String(point.ayah) })
            }
            disabled={disabled}
          />
        ) : value.unit === 'SURAHS' ? (
          <StartPreview point={value.surah === null ? null : { surah: value.surah, ayah: 1 }} />
        ) : value.unit === 'PAGES' ? (
          <PagePreview page={validStart} />
        ) : (
          <StartPreview
            point={quarterStart ? { surah: quarterStart.surah, ayah: quarterStart.ayah } : null}
          />
        )
      ) : null}
      <p className="text-xs text-pretty text-muted-foreground">{t('revision.range.note')}</p>
    </div>
  );
}

/** The revision range form of the range dialog: it validates, then hands over the request. */
export function RevisionRangeForm({
  formId,
  initial,
  direction,
  withReason,
  pending,
  onSubmit,
}: StudyRangeFormProps<RevisionRangeRequest>) {
  const { t } = useTranslation('teacherWorkspace');
  const [draft, setDraft] = useState<RevisionDraft>(() =>
    draftFromRevisionRange(initial, direction),
  );
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<RevisionErrors>({});
  const ayahCount = useAyahCount(draft.unit === 'AYAHS' ? draft.surah : null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const checked = validateRevisionRange(draft, ayahCount);
    setErrors(checked.errors);
    if (!checked.request) return;
    const trimmed = reason.trim();
    onSubmit(checked.request, trimmed === '' ? undefined : trimmed);
  }

  return (
    <form id={formId} noValidate onSubmit={submit} className="space-y-4">
      <RevisionRangeFields
        value={draft}
        onChange={(next) => {
          setDraft(next);
          if (Object.keys(errors).length > 0) setErrors(validateRevisionRange(next, null).errors);
        }}
        errors={errors}
        disabled={pending}
      />
      {withReason ? (
        <ReasonField label={t('revision.dialog.reason')} value={reason} onChange={setReason} />
      ) : null}
    </form>
  );
}
