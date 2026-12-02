import type { TFunction } from 'i18next';

import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';

const PERIOD_CODES = [
  'INVALID_REPORT_PERIOD',
  'REPORT_CUSTOM_DATES_REQUIRED',
  'REPORT_PERIOD_DATES_NOT_ALLOWED',
  'INVALID_REPORT_DATE',
  'REPORT_PERIOD_START_AFTER_END',
];

/** The report codes the API documents, in the School Manager's words; anything else as the API said it. */
export function schoolReportError(error: unknown, t: TFunction<'schoolReports'>): string {
  if (hasErrorCode(error, 'REPORT_SCOPE_FORBIDDEN')) return t('errors.scope');
  if (hasErrorCode(error, 'REPORT_NOT_ALLOWED')) return t('errors.notAllowed');
  if (hasErrorCode(error, ...PERIOD_CODES)) return t('errors.period');
  if (error instanceof Error && error.name === 'ReportTooLargeError') return t('errors.tooLarge');
  return getErrorMessage(error);
}
