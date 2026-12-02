import { isHttpError } from '@/lib/axios';
import { i18n, translate } from '@/lib/i18n';

/**
 * The message to show for a failed request, in the current UI language:
 * 1. our own wording for codes the UI explains specifically (`common:errors.codes.<CODE>`);
 * 2. otherwise the API's localized `error.message` (it follows `Accept-Language`);
 * 3. otherwise a message for the failure kind (offline, timeout, …).
 *
 * Call it while rendering (not once in a handler) so it follows language changes.
 */
export function getErrorMessage(error: unknown): string {
  if (isHttpError(error)) {
    const seconds = error.retryAfterSeconds ?? 0;

    if (error.code) {
      const key = `common:errors.codes.${error.code}`;
      if (i18n.exists(key)) return translate(key, { seconds });
    }

    if (error.status === 429) {
      return seconds > 0
        ? translate('common:errors.rateLimitedFor', { seconds })
        : translate('common:errors.rateLimited');
    }

    if (error.serverMessage) return error.serverMessage;
    if (error.kind === 'network') return translate('common:errors.network');
    if (error.kind === 'timeout') return translate('common:errors.timeout');
    if (error.isServerError) return translate('common:errors.server');
  }

  return translate('common:errors.unknown');
}
