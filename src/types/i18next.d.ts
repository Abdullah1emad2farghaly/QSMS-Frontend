import 'i18next';

import type { TranslationResources } from '@/locales';

/** Type-safe translation keys: `t('feedback.loading')` is checked at compile time. */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: TranslationResources;
  }
}
