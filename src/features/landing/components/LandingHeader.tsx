import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { QsmsWordmark } from '@/components/shared';
import { SHARED_ROUTES } from '@/constants/routes';
import { useLanguage } from '@/hooks/useLanguage';
import { LANGUAGE_NATIVE_NAMES } from '@/lib/i18n';
import { cn } from '@/lib/utils/cn';

import { LANDING_SECTIONS } from '../constants/sections';
import { CTA_SECONDARY } from '../constants/styles';
import { useScrolledPast } from '../hooks/useScrolledPast';

const NAV_LINK =
  'rounded-md px-1 py-2 text-sm text-binding-foreground/75 transition-colors hover:text-binding-foreground focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none';

/**
 * The wordmark, the page's sections and contact (from `md`), the language
 * switch and sign-in. Transparent over the hero; once the page scrolls it stays
 * pinned on the binding, compact. Phones keep the wordmark, the language and sign-in.
 */
export function LandingHeader() {
  const { t } = useTranslation('landing');
  const { t: tCommon } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const nextLanguage = language === 'ar' ? 'en' : 'ar';
  const pinned = useScrolledPast(48);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-300',
        pinned
          ? 'bg-binding-deep/92 shadow-[0_1px_0_rgb(212_171_88/0.18),0_12px_30px_-18px_rgb(0_0_0/0.8)] backdrop-blur-md'
          : 'bg-transparent',
      )}
    >
      <nav
        aria-label={t('nav.label')}
        className={cn(
          'mx-auto flex max-w-7xl items-center gap-3 px-5 transition-[height] duration-300 sm:gap-6 lg:px-10',
          pinned ? 'h-16' : 'h-20',
        )}
      >
        <Link
          to={SHARED_ROUTES.HOME}
          className="me-auto rounded-md text-binding-foreground focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none"
        >
          <QsmsWordmark title={t('nav.home')} className="h-7 w-auto sm:h-8" />
        </Link>

        <ul className="hidden items-center gap-6 md:flex">
          <li>
            <a href={`#${LANDING_SECTIONS.SYSTEM}`} className={NAV_LINK}>
              {t('nav.system')}
            </a>
          </li>
          <li>
            <a href={`#${LANDING_SECTIONS.SESSION}`} className={NAV_LINK}>
              {t('nav.session')}
            </a>
          </li>
          <li>
            <a href={`#${LANDING_SECTIONS.PRINCIPLES}`} className={NAV_LINK}>
              {t('nav.principles')}
            </a>
          </li>
          <li>
            <a
              href={`#${LANDING_SECTIONS.CONTACT}`}
              className={cn(NAV_LINK, 'text-gilt hover:text-gilt')}
            >
              {t('nav.contact')}
            </a>
          </li>
        </ul>

        <button
          type="button"
          onClick={() => void setLanguage(nextLanguage)}
          lang={nextLanguage}
          aria-label={tCommon('language.switchTo', {
            language: LANGUAGE_NATIVE_NAMES[nextLanguage],
          })}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-binding-foreground/85 transition-colors hover:bg-binding-foreground/8 hover:text-binding-foreground focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none"
        >
          <Languages aria-hidden className="size-4 text-gilt" />
          {/* The name hides on the narrowest phones; the button keeps its accessible name. */}
          <span className="max-[379px]:sr-only">{LANGUAGE_NATIVE_NAMES[nextLanguage]}</span>
        </button>

        <Link to={SHARED_ROUTES.LOGIN} className={cn(CTA_SECONDARY, 'h-10 px-4 text-sm')}>
          {t('nav.signIn')}
        </Link>
      </nav>
    </header>
  );
}
