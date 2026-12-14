import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PreferenceControls, QsmsMark, QsmsWordmark } from '@/components/shared';
import { SHARED_ROUTES } from '@/constants/routes';

import { CONTACT_PHONE, CONTACT_TEL_HREF, whatsappHref } from '../constants/contact';
import { LANDING_SECTIONS } from '../constants/sections';
import { LINK_ON_DEEP } from '../constants/styles';
import { ContactActions } from './ContactActions';

/** Arabic first, English too: with the real language and theme controls to try. */
export function LanguagesBand() {
  const { t } = useTranslation('landing');
  return (
    <section aria-labelledby="languages-title" className="bg-paper py-16 sm:py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <div>
          <h2 id="languages-title" className="text-2xl font-semibold sm:text-3xl">
            {t('languages.title')}
          </h2>
          <p className="mt-3 text-muted-foreground">{t('languages.body')}</p>
        </div>
        <PreferenceControls />
      </div>
    </section>
  );
}

/**
 * The closing section, on the binding: joining QSMS. Organizations are created by
 * the QSMS team, so the way in is a conversation: WhatsApp or a call, the number
 * shown large. Signing in and submitting a school to an existing organization stay
 * as quieter links.
 */
export function ContactSection() {
  const { t } = useTranslation('landing');
  return (
    <section
      id={LANDING_SECTIONS.CONTACT}
      aria-labelledby="contact-title"
      className="relative isolate scroll-mt-20 overflow-hidden bg-binding-deep pt-28 pb-24 text-binding-foreground sm:pt-36 sm:pb-32"
    >
      {/* The halqa's edge again, closing the page as the hero opened it. */}
      <svg
        aria-hidden
        viewBox="0 0 1200 80"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-10 w-full rotate-180 sm:h-16"
      >
        <path d="M0 80 Q600 -4 1200 80 Z" className="fill-paper" />
        <path
          d="M0 80 Q600 -4 1200 80"
          fill="none"
          className="stroke-gilt/70"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <QsmsMark className="pointer-events-none absolute -end-[14%] top-1/2 -z-10 size-[min(40rem,120vw)] -translate-y-1/2 text-binding-foreground opacity-[0.05]" />

      <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end lg:px-10">
        <div>
          <h2
            id="contact-title"
            className="max-w-2xl text-4xl leading-tight font-semibold text-balance sm:text-5xl rtl:leading-snug"
          >
            {t('contact.title')}
          </h2>
          <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-binding-foreground/75 rtl:leading-[1.9]">
            {t('contact.body')}
          </p>
          <ContactActions className="mt-10" />
        </div>

        <div className="border-t border-gilt/30 pt-8 lg:border-s lg:border-t-0 lg:ps-12 lg:pt-0">
          <p className="text-sm text-binding-foreground/60">{t('contact.numberLabel')}</p>
          <a
            href={CONTACT_TEL_HREF}
            className="mt-2 inline-block rounded-md text-4xl font-semibold tracking-wide text-gilt tabular-nums transition-colors hover:text-[#e3c077] focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none sm:text-5xl"
          >
            <bdi dir="ltr">{CONTACT_PHONE.display}</bdi>
          </a>
          <p className="mt-3 text-sm text-binding-foreground/60">{t('contact.numberHint')}</p>
          <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link to={SHARED_ROUTES.LOGIN} className={LINK_ON_DEEP}>
              {t('cta.signIn')}
            </Link>
            <Link to={SHARED_ROUTES.SUBMIT_SCHOOL} className={LINK_ON_DEEP}>
              {t('cta.submitSchool')}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  const { t } = useTranslation('landing');
  return (
    <footer className="bg-binding-deep text-binding-foreground">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 border-t border-binding-foreground/10 px-5 py-10 lg:flex-row lg:items-start lg:justify-between lg:px-10">
        <div className="flex items-center gap-4">
          <QsmsWordmark title="QSMS" className="h-7 w-auto" />
          <span className="text-sm text-binding-foreground/70">{t('footer.name')}</span>
        </div>
        <nav aria-label={t('footer.links')}>
          <ul className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <li>
              <a
                href={whatsappHref(t('contact.whatsappMessage'))}
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_ON_DEEP}
              >
                {t('contact.whatsapp')}
              </a>
            </li>
            <li>
              <a href={CONTACT_TEL_HREF} className={LINK_ON_DEEP}>
                <bdi dir="ltr">{CONTACT_PHONE.display}</bdi>
              </a>
            </li>
            <li>
              <Link to={SHARED_ROUTES.LOGIN} className={LINK_ON_DEEP}>
                {t('cta.signIn')}
              </Link>
            </li>
            <li>
              <Link to={SHARED_ROUTES.SUBMIT_SCHOOL} className={LINK_ON_DEEP}>
                {t('cta.submitSchool')}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="mx-auto max-w-7xl space-y-1 px-5 pb-10 text-xs leading-relaxed text-binding-foreground/55 lg:px-10">
        <p>{t('footer.mushafCredit')}</p>
        <p>{t('footer.credit')}</p>
      </div>
    </footer>
  );
}
