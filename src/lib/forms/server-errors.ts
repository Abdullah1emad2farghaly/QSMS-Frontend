import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { getErrorMessage } from '@/lib/api';
import { isHttpError } from '@/lib/axios';

interface ApplyServerErrorsOptions<TValues extends FieldValues> {
  /** Form paths that may receive errors. API paths outside this list are ignored. */
  fields: readonly Path<TValues>[];
  /** API field path → form path, when they differ (e.g. `phone` → `applicant.phone`). */
  fieldAliases?: Partial<Record<string, Path<TValues>>>;
  /** Business error codes that belong to one field (e.g. a duplicate name). */
  codeFields?: Partial<Record<string, Path<TValues>>>;
}

/**
 * Puts API validation errors on the matching form fields, using the API's
 * localized messages. Returns `true` when at least one field received an error,
 * so the caller can skip a generic banner.
 */
export function applyServerFieldErrors<TValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TValues>,
  { fields, fieldAliases = {}, codeFields = {} }: ApplyServerErrorsOptions<TValues>,
): boolean {
  if (!isHttpError(error)) return false;

  const known = new Set<string>(fields);
  let applied = false;

  for (const fieldError of error.fieldErrors) {
    const path = fieldAliases[fieldError.field] ?? fieldError.field;
    if (!known.has(path)) continue;
    setError(path as Path<TValues>, {
      type: fieldError.code,
      message: fieldError.message ?? getErrorMessage(error),
    });
    applied = true;
  }

  const codePath = error.code ? codeFields[error.code] : undefined;
  if (codePath) {
    setError(
      codePath,
      { type: error.code ?? 'server', message: getErrorMessage(error) },
      { shouldFocus: true },
    );
    applied = true;
  }

  return applied;
}
