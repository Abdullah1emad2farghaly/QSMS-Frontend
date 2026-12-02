import { ChartColumn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

/**
 * Opens the report of the record on screen (a group, student, teacher or
 * parent), styled as a secondary action. The path comes from the caller.
 */
export function ReportLink({ to }: { to: string }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <ChartColumn aria-hidden className="size-4" />
      {t('actions.viewReport')}
    </Link>
  );
}
