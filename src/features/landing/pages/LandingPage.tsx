import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { ContactSection, LandingFooter, LanguagesBand } from '../components/ClosingSections';
import { HalqaStory } from '../components/HalqaStory';
import { LandingHeader } from '../components/LandingHeader';
import { MushafHero } from '../components/MushafHero';
import { PrinciplesSection } from '../components/PrinciplesSection';
import { SessionFlow } from '../components/SessionFlow';
import { WhySection } from '../components/WhySection';
import { LANDING_SECTIONS } from '../constants/sections';

/** `/` for signed-out visitors (signed-in users are sent on by HomeRedirect). */
export default function LandingPage() {
  const { t } = useTranslation('landing');
  const title = t('meta.title');

  // Arriving with an anchor (e.g. `/#contact` from the sign-in page): go there once the page is drawn.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <div className="relative min-h-dvh bg-background">
      <a
        href={`#${LANDING_SECTIONS.CONTENT}`}
        className="sr-only z-50 rounded-lg bg-gilt px-4 py-2 font-medium text-binding-deep focus:not-sr-only focus:absolute focus:start-4 focus:top-4"
      >
        {t('meta.skip')}
      </a>
      <LandingHeader />
      <main id={LANDING_SECTIONS.CONTENT} tabIndex={-1} className="outline-none">
        <MushafHero />
        <WhySection />
        <HalqaStory />
        <SessionFlow />
        <PrinciplesSection />
        <LanguagesBand />
        <ContactSection />
      </main>
      <LandingFooter />
    </div>
  );
}
