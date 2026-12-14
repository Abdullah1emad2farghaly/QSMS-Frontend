import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { SHARED_ROUTES } from '@/constants/routes';

import { RECITATION_URL } from '../constants/recitation';
import { LANDING_SECTIONS } from '../constants/sections';
import { LINK_ON_DEEP } from '../constants/styles';
import { useRecitation } from '../hooks/useRecitation';
import { ContactActions } from './ContactActions';
import { MushafBook } from './MushafBook';
import { NuqtaLattice } from './NuqtaLattice';
import { RecitationControls } from './RecitationControls';

/**
 * The hero: the promise and the way in on the inline-start side; the Madinah
 * Mushaf opening on page 19 on the other, with the recitation starting as the
 * page is reached. On phones the Mushaf comes first and the camera moves in on
 * the page; the text follows.
 */
export function MushafHero() {
  const { t } = useTranslation('landing');
  const recitation = useRecitation(RECITATION_URL);

  return (
    <section
      aria-labelledby="landing-title"
      className="relative isolate overflow-hidden bg-binding-deep text-binding-foreground"
    >
      <NuqtaLattice className="[mask-image:radial-gradient(70%_60%_at_50%_42%,black,transparent)] text-gilt opacity-[0.08]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-y-10 px-5 pt-24 pb-28 sm:pt-28 lg:min-h-[min(100svh,1040px)] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-x-14 lg:px-10 lg:pt-24 lg:pb-32">
        <div className="order-2 max-w-xl lg:order-1">
          <h1
            id="landing-title"
            className="text-[clamp(2rem,1.1rem+2.4vw,3.25rem)] leading-[1.12] font-semibold text-balance ltr:tracking-tight rtl:leading-[1.3]"
          >
            {t('hero.title')}
          </h1>
          <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-binding-foreground/75 rtl:leading-[1.9]">
            {t('hero.lede')}
          </p>
          <div className="mt-8 border-s-2 border-gilt/60 ps-5">
            <p className="text-base font-medium text-binding-foreground">{t('hero.joinTitle')}</p>
            <p className="mt-1 text-sm leading-relaxed text-binding-foreground/65">
              {t('hero.joinBody')}
            </p>
          </div>
          <ContactActions className="mt-6" />
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link to={SHARED_ROUTES.LOGIN} className={LINK_ON_DEEP}>
              {t('hero.signIn')}
            </Link>
            <Link to={SHARED_ROUTES.SUBMIT_SCHOOL} className={LINK_ON_DEEP}>
              {t('hero.submitSchool')}
            </Link>
            <a href={`#${LANDING_SECTIONS.CONTACT}`} className={LINK_ON_DEEP}>
              {t('hero.moreWays')}
            </a>
          </p>
        </div>

        <div className="order-1 flex flex-col items-center gap-6 lg:order-2">
          <MushafBook onOpened={recitation.autoplay} reciting={recitation.status === 'playing'} />
          <RecitationControls recitation={recitation} />
        </div>
      </div>

      {/* The halqa's edge: the next section rises as an arc, edged in gold. */}
      <svg
        aria-hidden
        viewBox="0 0 1200 80"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-10 w-full sm:h-16"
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
    </section>
  );
}
