import { useTranslation } from 'react-i18next';

import {
  changeLanguage,
  getDirection,
  SUPPORTED_LANGUAGES,
  toSupportedLanguage,
  type Direction,
  type Language,
} from '@/lib/i18n';

interface UseLanguageResult {
  language: Language;
  direction: Direction;
  isRtl: boolean;
  supportedLanguages: readonly Language[];
  setLanguage: (language: Language) => Promise<void>;
}

/** Current language, its direction, and a switcher that persists the choice. */
export function useLanguage(): UseLanguageResult {
  const { i18n } = useTranslation();
  const language = toSupportedLanguage(i18n.resolvedLanguage);
  const direction = getDirection(language);

  return {
    language,
    direction,
    isRtl: direction === 'rtl',
    supportedLanguages: SUPPORTED_LANGUAGES,
    setLanguage: changeLanguage,
  };
}
