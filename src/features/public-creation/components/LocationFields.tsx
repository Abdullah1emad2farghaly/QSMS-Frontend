import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Combobox, FormField, Input, type ComboboxOption } from '@/components/ui';
import {
  useChildUnits,
  useCountries,
  useRootUnits,
  type AdministrativeUnit,
  type AdministrativeUnitList,
} from '@/features/reference-data';
import { getErrorMessage } from '@/lib/api';
import { fieldErrorMessage } from '@/lib/forms';

import type { LocationValue, SelectedUnit } from '../schemas/registration.schema';

interface LocationErrors {
  countryId?: { message?: string | undefined } | undefined;
  units?: { message?: string | undefined } | undefined;
  villageName?: { message?: string | undefined } | undefined;
}

interface LocationFieldsProps {
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  onBlur: () => void;
  errors?: LocationErrors | undefined;
  /** Shown under the country field (e.g. "must be the organization's country"). */
  countryHint?: string;
  /**
   * `false` when the country is fixed by the caller (e.g. an organization's
   * country): `value.countryId` must then be set, and only the units are asked.
   */
  showCountry?: boolean;
  /** `false` when only the administrative unit is wanted (no free-text locality). */
  showLocality?: boolean;
}

interface UnitOption extends ComboboxOption {
  unit: AdministrativeUnit;
}

function toSelectedUnit(unit: AdministrativeUnit): SelectedUnit {
  return {
    id: unit.id,
    name: unit.name,
    divisionTypeName: unit.divisionType.name,
    nextStep: unit.nextStep,
  };
}

/** Label for a level, from the division types that really have units there. */
function levelLabel(list: AdministrativeUnitList | undefined, fallback: string): string {
  const types = list?.childTypes.filter((type) => type.hasUnits) ?? [];
  if (types.length > 0) return types.map((type) => type.name).join(' / ');
  return list?.items[0]?.divisionType.name ?? fallback;
}

/**
 * Cascading address picker driven entirely by the backend (Module 41):
 * country → root units → children … until a unit whose `nextStep` is
 * `ENTER_LOCALITY`, then an optional free-text locality. Division type names
 * and the number of levels come from the API; nothing is hardcoded per country.
 * Changing a level clears every level below it.
 */
export function LocationFields({
  value,
  onChange,
  onBlur,
  errors,
  countryHint,
  showCountry = true,
  showLocality = true,
}: LocationFieldsProps) {
  const { t } = useTranslation('registration');
  const countries = useCountries();

  const countryOptions = useMemo<ComboboxOption[]>(
    () =>
      (countries.data ?? []).map((country) => ({
        value: country.id,
        label: country.name,
        description:
          country.nativeName && country.nativeName !== country.name
            ? country.nativeName
            : undefined,
        keywords: [country.iso2, country.iso3, country.nativeName ?? ''],
      })),
    [countries.data],
  );

  // The next level to show is the root (after a country) or the children of the last chosen unit.
  const lastUnit = value.units.at(-1);
  const needsAnotherLevel =
    value.countryId !== '' && (!lastUnit || lastUnit.nextStep === 'SELECT_UNIT');
  const levels = needsAnotherLevel ? value.units.length + 1 : value.units.length;
  const complete = lastUnit?.nextStep === 'ENTER_LOCALITY';

  function setLevel(index: number, unit: AdministrativeUnit | null) {
    const kept = value.units.slice(0, index);
    onChange({
      ...value,
      units: unit ? [...kept, toSelectedUnit(unit)] : kept,
      villageName: '',
    });
  }

  return (
    <div className="space-y-5">
      {showCountry ? (
        <FormField
          label={t('location.country')}
          hint={countryHint}
          error={fieldErrorMessage(errors?.countryId)}
          required
        >
          {(control) => (
            <Combobox
              {...control}
              value={value.countryId || null}
              onChange={(countryId, option) =>
                onChange({
                  countryId: countryId ?? '',
                  countryName: option?.label ?? '',
                  units: [],
                  villageName: '',
                })
              }
              onBlur={onBlur}
              options={countryOptions}
              loading={countries.isLoading}
              error={countries.isError ? getErrorMessage(countries.error) : null}
              onRetry={() => void countries.refetch()}
              placeholder={t('location.countryPlaceholder')}
              emptyMessage={t('location.noCountries')}
            />
          )}
        </FormField>
      ) : null}

      {Array.from({ length: levels }, (_, index) => (
        <UnitLevel
          key={`${value.countryId}-${index}`}
          countryId={value.countryId}
          parentId={index === 0 ? null : (value.units[index - 1]?.id ?? null)}
          selected={value.units[index] ?? null}
          onSelect={(unit) => setLevel(index, unit)}
          onBlur={onBlur}
          error={index === levels - 1 && !complete ? fieldErrorMessage(errors?.units) : undefined}
        />
      ))}

      {complete && showLocality ? (
        <FormField
          label={t('location.locality')}
          hint={t('location.localityHint')}
          error={fieldErrorMessage(errors?.villageName)}
          optional
        >
          {(control) => (
            <Input
              {...control}
              value={value.villageName}
              onChange={(event) => onChange({ ...value, villageName: event.target.value })}
              onBlur={onBlur}
              maxLength={200}
            />
          )}
        </FormField>
      ) : null}
    </div>
  );
}

interface UnitLevelProps {
  countryId: string;
  /** `null` for the root level (units of the country). */
  parentId: string | null;
  selected: SelectedUnit | null;
  onSelect: (unit: AdministrativeUnit | null) => void;
  onBlur: () => void;
  error: string | undefined;
}

function UnitLevel({ countryId, parentId, selected, onSelect, onBlur, error }: UnitLevelProps) {
  const { t } = useTranslation('registration');
  const isRoot = parentId === null;
  const roots = useRootUnits(isRoot ? countryId : null);
  const children = useChildUnits(isRoot ? null : parentId);
  const query = isRoot ? roots : children;
  const list = query.data;

  const options = useMemo<UnitOption[]>(
    () =>
      (list?.items ?? []).map((unit) => ({
        value: unit.id,
        label: unit.name,
        keywords: unit.code ? [unit.code] : [],
        unit,
      })),
    [list],
  );

  // A previously chosen unit that the API no longer lists (deactivated, moved) is dropped.
  const selectedMissing = Boolean(
    selected && list && !list.items.some((unit) => unit.id === selected.id),
  );
  useEffect(() => {
    if (selectedMissing) onSelect(null);
  }, [selectedMissing, onSelect]);

  const label = levelLabel(
    list,
    query.isLoading ? t('location.loadingLevel') : t('location.unitFallback'),
  );
  const empty = list !== undefined && list.items.length === 0;

  return (
    <div className="space-y-2">
      <FormField label={label} error={error} required>
        {(control) => (
          <Combobox<UnitOption>
            {...control}
            value={selected?.id ?? null}
            onChange={(_, option) => onSelect(option?.unit ?? null)}
            onBlur={onBlur}
            options={options}
            loading={query.isLoading}
            error={query.isError ? getErrorMessage(query.error) : null}
            onRetry={() => void query.refetch()}
            disabled={empty}
            placeholder={t('location.unitPlaceholder', { type: label })}
            emptyMessage={t('location.noUnits')}
            renderOption={(option, { highlight }) => (
              <span className="flex items-center justify-between gap-3">
                <span className="truncate">{highlight(option.label)}</span>
                {option.unit.nextStep === 'SELECT_UNIT' ? (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t('location.hasSubdivisions')}
                  </span>
                ) : null}
              </span>
            )}
          />
        )}
      </FormField>
      {empty ? <Alert tone="warning">{t('location.noUnitsHere')}</Alert> : null}
    </div>
  );
}
