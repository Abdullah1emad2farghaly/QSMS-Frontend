import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn } from '@/lib/utils/cn';

import { QsmsMark } from './QsmsLogo';

/** The QSMS mark (halqa, nuqta and qalam: see BRAND.md) + product name. Links home. */
export function BrandMark({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <Link
      to="/"
      className={cn(
        'inline-flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
        className,
      )}
    >
      <QsmsMark className={cn('size-8', inverted ? 'text-brand-foreground' : 'text-foreground')} />
      <span
        className={cn(
          'text-lg font-semibold tracking-tight',
          inverted ? 'text-brand-foreground' : 'text-foreground',
        )}
      >
        {t('app.name')}
      </span>
    </Link>
  );
}
