import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/hooks/useLanguage';
import { formatNumber } from '@/lib/utils/format-number';

import { LANDING_SECTIONS } from '../constants/sections';

const STEPS = ['checkIn', 'attendance', 'memorization', 'revision', 'next'] as const;

/**
 * A session in the order the teacher records it: a real sequence, so it is an
 * ordered list, numbered in the UI language. Nodes are nuqtas on one line: across
 * the page on large screens, down the inline-start edge on smaller ones.
 */
export function SessionFlow() {
  const { t } = useTranslation('landing');
  const { language } = useLanguage();

  return (
    <section
      id={LANDING_SECTIONS.SESSION}
      aria-labelledby="session-title"
      className="scroll-mt-20 bg-paper py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <div className="max-w-2xl">
          <h2
            id="session-title"
            className="text-3xl leading-tight font-semibold text-balance sm:text-4xl rtl:leading-snug"
          >
            {t('session.title')}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t('session.intro')}</p>
        </div>

        <ol className="relative mt-14 grid gap-10 lg:mt-20 lg:grid-cols-5 lg:gap-8">
          {/* The thread through the nodes */}
          <span
            aria-hidden
            className="absolute inset-y-3 start-[0.9rem] w-px bg-ornament/45 lg:inset-x-[0.9rem] lg:inset-y-auto lg:top-[0.9rem] lg:h-px lg:w-auto"
          />
          {STEPS.map((step, index) => (
            <li
              key={step}
              className="relative grid grid-cols-[1.8rem_minmax(0,1fr)] gap-x-5 lg:grid-cols-1 lg:gap-y-6"
            >
              <span aria-hidden className="relative flex size-[1.8rem] items-center justify-center">
                <span className="absolute inset-[0.2rem] rotate-45 rounded-[0.2rem] border border-ornament bg-paper" />
                <span className="relative text-xs font-semibold text-foreground">
                  {formatNumber(index + 1, language)}
                </span>
              </span>
              <div>
                <h3 className="text-lg font-semibold">{t(`session.steps.${step}.title`)}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground rtl:leading-[1.9]">
                  {t(`session.steps.${step}.body`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
