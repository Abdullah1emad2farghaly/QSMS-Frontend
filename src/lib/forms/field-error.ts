import { i18n, translate } from '@/lib/i18n';

/**
 * Message for a field error, resolved while rendering so it follows language
 * changes. Zod schemas use translation keys as messages (`common:validation.required`);
 * server errors already carry localized text and are shown as-is.
 * Accepts any React Hook Form error node (field, object or array level).
 */
export function fieldErrorMessage(
  error: { message?: string | undefined } | undefined,
): string | undefined {
  const message = error?.message;
  if (!message) return undefined;
  return i18n.exists(message) ? translate(message) : message;
}
