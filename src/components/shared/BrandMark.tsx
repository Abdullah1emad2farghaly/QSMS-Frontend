import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn } from '@/lib/utils/cn';

/** Logo glyph (an eight-point star) + product name. Links home. */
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
      <svg viewBox="0 0 32 32" aria-hidden className="size-8 shrink-0">
        <rect
          width="32"
          height="32"
          rx="9"
          className={inverted ? 'fill-brand-foreground' : 'fill-primary'}
        />
        <g
          fill="none"
          strokeWidth="1.75"
          strokeLinejoin="round"
          className={inverted ? 'stroke-brand' : 'stroke-primary-foreground'}
        >
          <rect x="10" y="10" width="12" height="12" />
          <rect x="10" y="10" width="12" height="12" transform="rotate(45 16 16)" />
        </g>
      </svg>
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
