import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { useMushafStore } from '@/features/quran';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { teacherMushafApi, TEACHER_NOW, teacherTokens } from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * The Teacher's Mushaf (Quran structure, read-only): the index of surahs, juz
 * and hizb, a surah with its marks, and a page. The surah list has Al-Fatiha,
 * Al-Mulk and An-Naba; An-Naba's ayahs are stand-in texts.
 */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  useMushafStore.setState({ textSize: 2, lastRead: null });
});

afterEach(() => {
  vi.useRealTimers();
});

function renderAt(path: string, overrides: Parameters<typeof teacherMushafApi>[0] = {}) {
  storeSession();
  const api = mockApi({
    ...teacherMushafApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return { api, router };
}

describe('the index', () => {
  it('opens from the navigation, finds a surah by name and opens it', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/teacher');
    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    await user.click(within(nav).getByRole('link', { name: 'Mushaf' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Mushaf' })).toBeInTheDocument();
    expect(await screen.findAllByRole('link', { name: /ayahs$/ })).toHaveLength(3);
    await user.type(
      screen.getByRole('searchbox', { name: 'Search a surah by name or number' }),
      'نبا',
    );
    const links = screen.getAllByRole('link', { name: /ayahs$/ });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent('النبأ');
    expect(
      screen.getByText('Text source: King Fahd Complex, Uthmanic Hafs text 2.0.'),
    ).toBeInTheDocument();

    await user.click(links[0] as HTMLElement);
    await waitFor(() => expect(router.state.location.pathname).toBe('/teacher/mushaf/surahs/78'));
  });

  it('lists the juz and the hizb with where each starts', async () => {
    const user = userEvent.setup();
    renderAt('/teacher/mushaf');
    await user.click(await screen.findByRole('tab', { name: 'Juz' }));
    const juz = await screen.findByRole('link', { name: /Juz 30/ });
    expect(juz).toHaveTextContent('Starts at النبأ 1');
    expect(juz).toHaveAttribute('href', '/teacher/mushaf/surahs/78?ayah=1');

    await user.click(screen.getByRole('tab', { name: 'Hizb' }));
    expect(await screen.findByRole('heading', { name: 'Hizb 59' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Quarter/ })).toHaveAttribute(
      'href',
      '/teacher/mushaf/surahs/78?ayah=31',
    );
  });

  it('opens a page by its number, and refuses one outside 1–604', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/teacher/mushaf');
    const input = await screen.findByRole('textbox', { name: 'Page number' });
    await user.type(input, '605');
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(router.state.location.pathname).toBe('/teacher/mushaf');

    await user.clear(input);
    await user.type(input, '٥٨٢');
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/teacher/mushaf/pages/582'));
  });
});

describe('reading a surah', () => {
  it('shows the banner, the basmala, every ayah and where the juz and hizb start', async () => {
    renderAt('/teacher/mushaf/surahs/78');
    expect(await screen.findByRole('heading', { level: 1, name: 'النبأ' })).toBeInTheDocument();
    expect(await screen.findByText('نص النبأ 40')).toBeInTheDocument();
    expect(screen.getByText('بسملة')).toBeInTheDocument();
    expect(screen.getByText('Juz 30 · Hizb 59')).toBeInTheDocument();
    expect(screen.getByText('¼ of hizb 59')).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Page 583' })).toBeInTheDocument();
    expect(screen.getByText('Starts in juz 30 · pages 582–583')).toBeInTheDocument();
  });

  it('chooses an ayah, keeps it in the address and remembers it as the place to continue', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/teacher/mushaf/surahs/78');
    await user.click(await screen.findByRole('button', { name: 'نص النبأ 5' }));

    expect(screen.getByRole('button', { name: 'نص النبأ 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(router.state.location.search).toBe('?ayah=5');
    expect(screen.getByText('Ayah 5 · page 582 · juz 30 · hizb 59')).toBeInTheDocument();
    expect(useMushafStore.getState().lastRead).toEqual({ surah: 78, ayah: 5 });
    expect(screen.getByRole('link', { name: 'Page view' })).toHaveAttribute(
      'href',
      '/teacher/mushaf/pages/582',
    );

    await router.navigate('/teacher/mushaf');
    const resume = await screen.findByRole('link', { name: /Continue reading/ });
    expect(resume).toHaveAttribute('href', '/teacher/mushaf/surahs/78?ayah=5');
  });

  it('changes the text size within its bounds', async () => {
    const user = userEvent.setup();
    renderAt('/teacher/mushaf/surahs/78');
    await screen.findByText('نص النبأ 1');
    await user.click(screen.getByRole('button', { name: 'Larger text' }));
    await user.click(screen.getByRole('button', { name: 'Larger text' }));
    expect(screen.getByRole('button', { name: 'Larger text' })).toBeDisabled();
    expect(useMushafStore.getState().textSize).toBe(4);
  });

  it('says so for a surah that does not exist', async () => {
    renderAt('/teacher/mushaf/surahs/115');
    expect(await screen.findByText('This surah does not exist')).toBeInTheDocument();
  });

  it('shows the failure with a retry', async () => {
    renderAt('/teacher/mushaf/surahs/78', {
      'GET /quran/surahs/78/ayahs': apiError(500, 'INTERNAL_ERROR'),
    });
    expect(await screen.findByText('The surah could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('reading a page', () => {
  it('lays out the page with its banner and the ayahs that start on it', async () => {
    renderAt('/teacher/mushaf/pages/582');
    expect(await screen.findByText('نص النبأ 30')).toBeInTheDocument();
    expect(screen.queryByText('نص النبأ 31')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'النبأ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next page' })).toHaveAttribute(
      'href',
      '/teacher/mushaf/pages/583',
    );
    expect(screen.getByRole('link', { name: 'Surah view' })).toHaveAttribute(
      'href',
      '/teacher/mushaf/surahs/78?ayah=1',
    );
  });

  it('says so for a page outside the Mushaf', async () => {
    renderAt('/teacher/mushaf/pages/0');
    expect(await screen.findByText('This page does not exist')).toBeInTheDocument();
  });
});

describe('the Mushaf in Arabic', () => {
  it('reads right to left', async () => {
    await changeLanguage('ar');
    renderAt('/teacher/mushaf/surahs/78');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'سورة النبأ' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByText('الجزء ٣٠ · الحزب ٥٩')).toBeInTheDocument();
  });
});
