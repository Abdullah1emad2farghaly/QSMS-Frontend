import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, FormField, type ComboboxOption } from '@/components/ui';
import {
  useChildUnits,
  useRootUnits,
  type AdministrativeUnit,
  type AdministrativeUnitList,
} from '@/features/reference-data';
import { getErrorMessage } from '@/lib/api';

interface UnitOption extends ComboboxOption {
  unit: AdministrativeUnit;
}

interface AreaPickerProps {
  /** The organization's country: areas are its units. */
  countryId: string;
  /** Chosen units, root first; the managed area is the last one. */
  value: AdministrativeUnit[];
  onChange: (value: AdministrativeUnit[]) => void;
  error?: string | undefined;
  /**
   * Terminal units cannot be management areas (default: disabled). Reports
   * accept any unit of the country, so they pass `false`.
   */
  disableTerminal?: boolean;
  /** `false` makes the first level optional too (an area filter). */
  required?: boolean;
  /** Hints under the first level and under the narrowing levels. */
  hint?: string;
  narrowHint?: string;
}

function levelLabel(list: AdministrativeUnitList | undefined, fallback: string): string {
  const types = list?.childTypes.filter((type) => type.hasUnits) ?? [];
  return types.length > 0 ? types.map((type) => type.name).join(' / ') : fallback;
}

/**
 * Picks the area a Region Manager oversees: any unit of the organization's
 * country, from the top level down as far as needed (everything below it is
 * included). Terminal units cannot be management areas, so they are disabled;
 * the API checks the rule itself (`ADMINISTRATIVE_UNIT_NOT_ASSIGNABLE`).
 */
export function AreaPicker({
  countryId,
  value,
  onChange,
  error,
  disableTerminal = true,
  required = true,
  hint,
  narrowHint,
}: AreaPickerProps) {
  const last = value.at(-1);
  const canNarrow = last !== undefined && last.nextStep === 'SELECT_UNIT' && last.hasChildren;
  const levels = value.length === 0 ? 1 : value.length + (canNarrow ? 1 : 0);

  return (
    <div className="space-y-4">
      {Array.from({ length: levels }, (_, index) => (
        <AreaLevel
          key={`${countryId}-${index}`}
          countryId={countryId}
          parentId={index === 0 ? null : (value[index - 1]?.id ?? null)}
          selected={value[index] ?? null}
          optional={index > 0 || !required}
          error={index === 0 ? error : undefined}
          disableTerminal={disableTerminal}
          hint={index === 0 ? hint : narrowHint}
          onSelect={(unit) =>
            onChange(unit ? [...value.slice(0, index), unit] : value.slice(0, index))
          }
        />
      ))}
    </div>
  );
}

interface AreaLevelProps {
  countryId: string;
  parentId: string | null;
  selected: AdministrativeUnit | null;
  optional: boolean;
  error: string | undefined;
  disableTerminal: boolean;
  hint: string | undefined;
  onSelect: (unit: AdministrativeUnit | null) => void;
}

function AreaLevel({
  countryId,
  parentId,
  selected,
  optional,
  error,
  disableTerminal,
  hint,
  onSelect,
}: AreaLevelProps) {
  const { t } = useTranslation('managers');
  const isRoot = parentId === null;
  const roots = useRootUnits(isRoot ? countryId : null);
  const children = useChildUnits(isRoot ? null : parentId);
  const query = isRoot ? roots : children;

  const options = useMemo<UnitOption[]>(
    () =>
      (query.data?.items ?? []).map((unit) => ({
        value: unit.id,
        label: unit.name,
        keywords: unit.code ? [unit.code] : [],
        disabled: disableTerminal && unit.isTerminal,
        description: disableTerminal && unit.isTerminal ? t('area.notAssignable') : undefined,
        unit,
      })),
    [query.data, t, disableTerminal],
  );
  const label = levelLabel(query.data, t('area.fallback'));

  return (
    <FormField
      label={label}
      hint={hint ?? (parentId === null ? t('area.hint') : t('area.narrowHint'))}
      error={error}
      optional={optional}
      required={!optional}
    >
      {(control) => (
        <Combobox<UnitOption>
          {...control}
          value={selected?.id ?? null}
          onChange={(_, option) => onSelect(option?.unit ?? null)}
          options={options}
          clearable={optional}
          loading={query.isLoading}
          error={query.isError ? getErrorMessage(query.error) : null}
          onRetry={() => void query.refetch()}
          placeholder={t('area.placeholder', { type: label })}
          emptyMessage={t('area.none')}
        />
      )}
    </FormField>
  );
}
