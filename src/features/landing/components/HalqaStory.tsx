import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import { LANDING_SECTIONS } from '../constants/sections';
import { useActiveSection } from '../hooks/useActiveSection';
import { HALQA_LEVELS, HalqaRings, type HalqaLevel } from './HalqaRings';

const stepId = (level: HalqaLevel) => `level-${level}`;
const STEP_IDS = HALQA_LEVELS.map(stepId);

/**
 * "Circles within circles": the product's structure, from the organization to
 * the ayah. On large screens the rings stay in view while the levels scroll past
 * and the one in the middle of the screen lights up; on smaller ones each level
 * carries its own small diagram.
 */
export function HalqaStory() {
  const { t } = useTranslation('landing');
  const activeId = useActiveSection(STEP_IDS);
  const active = HALQA_LEVELS[STEP_IDS.indexOf(activeId)] ?? 'organization';

  return (
    <section
      id={LANDING_SECTIONS.SYSTEM}
      aria-labelledby="system-title"
      className="scroll-mt-20 bg-background py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <div className="max-w-2xl">
          <h2
            id="system-title"
            className="text-3xl leading-tight font-semibold text-balance sm:text-4xl rtl:leading-snug"
          >
            {t('system.title')}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground rtl:leading-[1.9]">
            {t('system.intro')}
          </p>
        </div>

        <div className="mt-14 grid gap-x-16 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            {HALQA_LEVELS.map((level) => (
              <article
                key={level}
                id={stepId(level)}
                aria-labelledby={`${stepId(level)}-title`}
                className={cn(
                  'flex gap-5 border-t border-border py-9 first:border-t-0 lg:min-h-[48vh] lg:flex-col lg:justify-center lg:border-t-0 lg:py-0',
                  'lg:transition-opacity lg:duration-500',
                  level === active ? 'lg:opacity-100' : 'lg:opacity-40',
                )}
              >
                <HalqaRings active={level} className="size-16 shrink-0 lg:hidden" />
                <div>
                  <h3 id={`${stepId(level)}-title`} className="text-2xl font-semibold sm:text-3xl">
                    {t(`system.levels.${level}.name`)}
                  </h3>
                  <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-muted-foreground sm:text-lg rtl:leading-[1.95]">
                    {t(`system.levels.${level}.body`)}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden lg:block">
            <div className="sticky top-[calc(50vh-15rem)] flex h-[30rem] items-center justify-center">
              <HalqaRings active={active} labelled className="size-[28rem] max-w-full" />
              <p className="sr-only">{t('system.diagram')}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
