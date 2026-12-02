import { describe, expect, it } from 'vitest';

import { getDirection, isSupportedLanguage, toSupportedLanguage } from './config';
import { applyDocumentLanguage } from './document';

describe('i18n config', () => {
  it('maps languages to text direction', () => {
    expect(getDirection('en')).toBe('ltr');
    expect(getDirection('ar')).toBe('rtl');
  });

  it('accepts only supported languages', () => {
    expect(isSupportedLanguage('ar')).toBe(true);
    expect(isSupportedLanguage('fr')).toBe(false);
    expect(isSupportedLanguage(null)).toBe(false);
  });

  it('normalizes regional and unknown codes', () => {
    expect(toSupportedLanguage('ar-EG')).toBe('ar');
    expect(toSupportedLanguage('fr-FR')).toBe('en');
    expect(toSupportedLanguage(undefined)).toBe('en');
  });

  it('applies lang and dir to the document', () => {
    const root = document.createElement('html');
    applyDocumentLanguage('ar', root);
    expect(root.lang).toBe('ar');
    expect(root.dir).toBe('rtl');
  });
});
