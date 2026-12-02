import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { env } from '@/lib/env';
import { NAMESPACES, resources } from '@/locales';
import { safeStorage } from '@/utils/storage';

import {
  DEFAULT_NAMESPACE,
  FALLBACK_LANGUAGE,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  type Language,
} from './config';

/** Stored user choice → configured default. */
function getInitialLanguage(): Language {
  const stored = safeStorage.get(STORAGE_KEYS.LANGUAGE);
  return isSupportedLanguage(stored) ? stored : env.VITE_DEFAULT_LANGUAGE;
}

// Resources are bundled statically, so initialization is synchronous and no
// Suspense boundary is needed. Switch to a lazy backend only if bundles grow large.
void i18n.use(initReactI18next).init({
  resources,
  lng: getInitialLanguage(),
  fallbackLng: FALLBACK_LANGUAGE,
  supportedLngs: SUPPORTED_LANGUAGES,
  ns: NAMESPACES,
  defaultNS: DEFAULT_NAMESPACE,
  interpolation: { escapeValue: false }, // React already escapes output.
  initAsync: false,
});

type DynamicTranslate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Translates a key computed at runtime (e.g. from an API error code).
 * Typed `t()` only accepts literal keys; this is the single, deliberate escape hatch.
 * Check `i18n.exists(key)` first when the key may be missing.
 */
export function translate(key: string, options?: Record<string, unknown>): string {
  return (i18n.t as unknown as DynamicTranslate)(key, options);
}

/** Changes the UI language and persists the choice. Document sync happens in I18nProvider. */
export async function changeLanguage(language: Language): Promise<void> {
  await i18n.changeLanguage(language);
  safeStorage.set(STORAGE_KEYS.LANGUAGE, language);
}

export { i18n };
