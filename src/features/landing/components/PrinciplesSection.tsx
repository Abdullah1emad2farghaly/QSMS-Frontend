import { useTranslation } from 'react-i18next';

import { LANDING_SECTIONS } from '../constants/sections';

const PRINCIPLES = ['noGuessing', 'scope', 'trace'] as const;
const ACCESS = ['roles', 'firstSignIn', 'recovery', 'devices'] as const;

/** What the records can be trusted for, then how access is kept. */
export function PrinciplesSection() {
  const { t } = useTranslation('landing');

  return (
    <section
      id={LANDING_SECTIONS.PRINCIPLES}
      aria-labelledby="principles-title"
      className="scroll-mt-20 bg-background py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <div className="max-w-2xl">
          <h2
            id="principles-title"
            className="text-3xl leading-tight font-semibold text-balance sm:text-5xl rtl:leading-snug"
          >
            {t('principles.title')}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
            {t('principles.intro')}
          </p>
        </div>

        <div className="mt-14 grid border-t border-ornament/50 lg:grid-cols-3">
          {PRINCIPLES.map((item) => (
            <div
              key={item}
              className="border-b border-border py-8 lg:border-b-0 lg:px-8 lg:py-10 lg:first:ps-0 lg:[&+&]:border-s"
            >
              <h3 className="text-xl font-semibold">{t(`principles.items.${item}.title`)}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground rtl:leading-[1.9]">
                {t(`principles.items.${item}.body`)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <h3 className="text-xl font-semibold">{t('principles.access.title')}</h3>
          <ul className="grid gap-x-12 sm:grid-cols-2">
            {ACCESS.map((key) => (
              <li key={key} className="flex gap-4 border-b border-border py-4">
                <span aria-hidden className="mt-[0.6em] size-2 shrink-0 rotate-45 bg-ornament" />
                <p className="leading-relaxed text-foreground/90 rtl:leading-[1.9]">
                  {t(`principles.access.${key}`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
