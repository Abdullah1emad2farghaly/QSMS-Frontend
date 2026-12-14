import { useTranslation } from 'react-i18next';

/** Why QSMS exists, said once and plainly. */
export function WhySection() {
  const { t } = useTranslation('landing');
  return (
    <section aria-labelledby="why-title" className="bg-paper py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-10">
        <h2
          id="why-title"
          className="text-3xl leading-tight font-semibold text-balance text-foreground sm:text-4xl rtl:leading-snug"
        >
          {t('why.title')}
        </h2>
        <p className="max-w-[62ch] text-lg leading-relaxed text-muted-foreground sm:text-xl rtl:leading-[2]">
          {t('why.body')}
        </p>
      </div>
    </section>
  );
}
