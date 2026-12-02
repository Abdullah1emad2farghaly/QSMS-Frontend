/**
 * A business date of the API (`YYYY-MM-DD`, already in Africa/Cairo) shown as
 * written: formatted in UTC so no time-zone shift can move it to another day.
 */
export function formatBusinessDate(date: string, language: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed);
}

/** A billing month `YYYY-MM` as "November 2026". */
export function formatBillingMonth(month: string, language: string): string {
  const parsed = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return month;
  return new Intl.DateTimeFormat(language, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
