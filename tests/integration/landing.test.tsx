import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { resetMushafPagesForTests } from '@/features/landing/hooks/useMushafPages';
import { resetRecitationAutoplayForTests } from '@/features/landing/hooks/useRecitation';

import { storeSession, tokens } from '../setup/auth-fixtures';
import { mockApi, ok } from '../setup/fake-api';
import { renderWithProviders } from '../setup/test-utils';

const AYAH = 'الَّذِينَ آتَيْنَاهُمُ الْكِتَابَ يَتْلُونَهُ حَقَّ تِلَاوَتِهِ أُولَٰئِكَ يُؤْمِنُونَ بِهِ وَمَنْ يَكْفُرْ بِهِ فَأُولَٰئِكَ هُمُ الْخَاسِرُونَ';
const OPEN_ON_19 = 'The Madinah Mushaf, open at pages 19 and 20';
const CLOSED = 'The Madinah Mushaf, closed';

function renderApp(path = '/') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  const view = renderWithProviders(<RouterProvider router={router} />);
  return { router, ...view };
}

/**
 * jsdom loads no images: the Mushaf pages "load" (or fail) at once here. With
 * reduced motion the book opens without animating, so a test never waits on
 * the four-second choreography (the browser tests cover that).
 */
function mockPages(outcome: 'load' | 'fail') {
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      decoding = 'auto';
      setAttribute() {}
      decode() {
        return Promise.resolve();
      }
      set src(_value: string) {
        queueMicrotask(() => (outcome === 'load' ? this.onload?.() : this.onerror?.()));
      }
    },
  );
}

function preferReducedMotion() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

/** jsdom has no media playback: a successful play fires `playing` as a browser does. */
function mockPlayback(outcome: 'plays' | 'blocked-until-gesture' | 'fails') {
  let gestured = false;
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    if (outcome === 'fails') return Promise.reject(new DOMException('decode', 'NotSupportedError'));
    if (outcome === 'blocked-until-gesture' && !gestured) {
      gestured = true; // the next call comes from the visitor's click
      return Promise.reject(new DOMException('autoplay', 'NotAllowedError'));
    }
    queueMicrotask(() => this.dispatchEvent(new Event('playing')));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    this.dispatchEvent(new Event('pause'));
  });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  return play;
}

beforeEach(() => {
  resetRecitationAutoplayForTests();
  resetMushafPagesForTests();
  preferReducedMotion();
  mockPages('load');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.title = '';
});

describe('landing page', () => {
  it('is what a signed-out visitor sees at /, with contact instead of self-registration', async () => {
    mockPlayback('blocked-until-gesture');
    renderApp('/');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'From the organization to the ayah, everything in its place.',
      }),
    ).toBeInTheDocument();
    expect(document.title).toBe('QSMS — Quran Schools Management System');

    const hero = screen.getByRole('region', { name: /From the organization to the ayah/ });
    const whatsapp = within(hero).getByRole('link', { name: /Message us on WhatsApp/ });
    expect(whatsapp).toHaveAttribute('target', '_blank');
    const href = new URL(whatsapp.getAttribute('href') ?? '');
    expect(`${href.origin}${href.pathname}`).toBe('https://wa.me/201030150397');
    expect(href.searchParams.get('text')).toBe(
      'Hello, I would like to ask about setting up a new organization on QSMS.',
    );
    expect(within(hero).getByRole('link', { name: 'Call us' })).toHaveAttribute(
      'href',
      'tel:+201030150397',
    );
    expect(within(hero).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');

    // No public way to create an organization anywhere on the page.
    for (const link of screen.getAllByRole('link')) {
      expect(link).not.toHaveAttribute('href', '/register/organization');
    }
    expect(screen.queryByText(/Register your organization/)).not.toBeInTheDocument();

    const contact = screen.getByRole('region', { name: 'Would you like to join QSMS?' });
    expect(within(contact).getByRole('link', { name: '01030150397' })).toHaveAttribute(
      'href',
      'tel:+201030150397',
    );
  });

  it('opens the Madinah Mushaf on page 19 and keeps the ayah as Arabic text beneath it', async () => {
    mockPlayback('blocked-until-gesture');
    renderApp('/');

    const mushaf = await screen.findByRole('figure', { name: OPEN_ON_19 });
    const ayah = within(mushaf).getByText(
      (_, element) => element?.tagName === 'P' && (element.textContent ?? '').includes(AYAH),
    );
    expect(ayah).toHaveAttribute('lang', 'ar');
    expect(ayah).toHaveAttribute('dir', 'rtl');
    expect(screen.getByText('Al-Baqarah 2:121, page 19')).toBeInTheDocument();
  });

  it('turns to the next page and back, within the few pages it carries', async () => {
    mockPlayback('blocked-until-gesture');
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByRole('figure', { name: OPEN_ON_19 });

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByRole('figure', { name: 'The Madinah Mushaf, open at pages 21 and 22' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(await screen.findByRole('figure', { name: OPEN_ON_19 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByRole('figure', { name: 'The Madinah Mushaf, open at pages 21 and 22' });
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByRole('figure', { name: 'The Madinah Mushaf, open at pages 23 and 24' });
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('keeps the Mushaf closed when its pages are not installed, and still offers the ayah', async () => {
    mockPages('fail');
    mockPlayback('blocked-until-gesture');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderApp('/');

    expect(await screen.findByRole('figure', { name: CLOSED })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Listen to the ayah' })).toBeInTheDocument();
  });

  it('offers to listen when the browser refuses to autoplay, then plays, mutes and replays', async () => {
    const play = mockPlayback('blocked-until-gesture');
    const user = userEvent.setup();
    renderApp('/');

    const listen = await screen.findByRole('button', { name: 'Listen to the ayah' });
    expect(play).toHaveBeenCalledTimes(1); // the one attempt, as the book reached page 19
    expect(screen.getByText('Recited by Sheikh Abdul Basit Abdus Samad')).toBeInTheDocument();

    await user.click(listen);
    const pause = await screen.findByRole('button', { name: 'Pause the recitation' });
    expect(play).toHaveBeenCalledTimes(2);

    const mute = screen.getByRole('button', { name: 'Mute' });
    expect(mute).toHaveAttribute('aria-pressed', 'false');
    await user.click(mute);
    expect(screen.getByRole('button', { name: 'Unmute' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(pause);
    expect(
      await screen.findByRole('button', { name: 'Resume the recitation' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Recite again' }));
    expect(await screen.findByRole('button', { name: 'Pause the recitation' })).toBeInTheDocument();
    expect(play).toHaveBeenCalledTimes(3);
  });

  it('tries autoplay once per page load, not again when the page is shown again', async () => {
    const play = mockPlayback('plays');
    const first = renderApp('/');
    expect(await screen.findByRole('button', { name: 'Pause the recitation' })).toBeInTheDocument();
    expect(play).toHaveBeenCalledTimes(1);
    first.unmount();

    renderApp('/');
    await screen.findByRole('figure', { name: OPEN_ON_19 });
    expect(
      await screen.findByRole('button', { name: 'Resume the recitation' }),
    ).toBeInTheDocument();
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('says so when the recitation cannot be played', async () => {
    mockPlayback('fails');
    renderApp('/');

    expect(
      await screen.findByText("The recitation isn't available right now."),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Listen to the ayah' })).not.toBeInTheDocument();
    expect(screen.queryByText('Recited by Sheikh Abdul Basit Abdus Samad')).not.toBeInTheDocument();
  });

  it('is shown in Arabic, right to left, after switching language', async () => {
    mockPlayback('blocked-until-gesture');
    const user = userEvent.setup();
    renderApp('/');

    // The header's switch (the page also offers the shared preference controls further down).
    const header = await screen.findByRole('banner');
    await user.click(within(header).getByRole('button', { name: 'Switch to العربية' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'من المؤسسة إلى الآية، كلُّ شيءٍ في موضعه.',
      }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement).toHaveAttribute('dir', 'rtl'));
    expect(
      screen.getByRole('link', { name: /تواصل معنا عبر واتساب/ }).getAttribute('href'),
    ).toContain(
      encodeURIComponent('السلام عليكم، أرغب في الاستفسار عن إنشاء مؤسسة جديدة على نظام QSMS.'),
    );
  });

  it('sends visitors from the sign-in page to the contact details, not to self-registration', async () => {
    renderApp('/login');

    const link = await screen.findByRole('link', { name: 'New organization? Contact us' });
    expect(link).toHaveAttribute('href', '/#contact');
    expect(
      screen.queryByRole('link', { name: 'Register an organization' }),
    ).not.toBeInTheDocument();
  });

  it('is skipped by a signed-in user, who goes on to their home', async () => {
    mockPlayback('blocked-until-gesture');
    storeSession();
    mockApi({ 'POST /auth/refresh': ok(tokens()) });
    const { router } = renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/account');
    expect(screen.queryByRole('figure', { name: /Mushaf/ })).not.toBeInTheDocument();
  });
});
