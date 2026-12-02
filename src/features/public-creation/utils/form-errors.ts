import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

/** Index of the first step that holds a field error, or `null`. */
export function firstStepWithError<TValues extends FieldValues>(
  form: Pick<UseFormReturn<TValues>, 'getFieldState'>,
  stepFields: readonly (readonly Path<TValues>[])[],
): number | null {
  const index = stepFields.findIndex((fields) =>
    fields.some((field) => form.getFieldState(field).invalid),
  );
  return index >= 0 ? index : null;
}

/** Codes the backend uses for every kind of invalid administrative address. */
export const ADDRESS_ERROR_CODES = [
  'ADMINISTRATIVE_UNIT_NOT_FOUND',
  'ADMINISTRATIVE_UNIT_INACTIVE',
  'ADMINISTRATIVE_UNIT_SCHEME_NOT_ACTIVE',
  'ADMINISTRATIVE_UNIT_COUNTRY_MISMATCH',
  'INVALID_PARENT_ADDRESS',
] as const;

/** Maps each code to the same form path. */
export function codesTo<TPath extends string>(
  codes: readonly string[],
  path: TPath,
): Record<string, TPath> {
  return Object.fromEntries(codes.map((code) => [code, path]));
}
