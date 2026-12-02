import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { renderWithProviders } from '../setup/test-utils';

function Probe() {
  const { t } = useTranslation();
  const { language, direction, setLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div>
      <p data-testid="text">{t('feedback.loading')}</p>
      <p data-testid="state">{`${language}|${direction}|${resolvedTheme}`}</p>
      <button type="button" onClick={() => void setLanguage(language === 'ar' ? 'en' : 'ar')}>
        language
      </button>
      <button type="button" onClick={toggleTheme}>
        theme
      </button>
    </div>
  );
}

afterEach(async () => {
  await act(() => changeLanguage('en'));
  useThemeStore.setState({ preference: 'system', resolvedTheme: 'light' });
});

describe('AppProviders', () => {
  it('starts in English, left-to-right, following the (light) system theme', () => {
    renderWithProviders(<Probe />);

    expect(screen.getByTestId('state')).toHaveTextContent('en|ltr|light');
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
  });

  it('switches to Arabic: translations, RTL document direction and persistence', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Probe />);

    await user.click(screen.getByRole('button', { name: 'language' }));

    expect(screen.getByTestId('text')).toHaveTextContent('جارٍ التحميل…');
    expect(screen.getByTestId('state')).toHaveTextContent('ar|rtl');
    expect(document.documentElement).toHaveAttribute('lang', 'ar');
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)).toBe('ar');
  });

  it('toggles the theme on the document', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Probe />);

    await user.click(screen.getByRole('button', { name: 'theme' }));

    expect(screen.getByTestId('state')).toHaveTextContent('|dark');
    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });
});
