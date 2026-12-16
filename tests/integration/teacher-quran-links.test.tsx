import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { useMushafStore } from '@/features/quran';

import { storeSession } from '../setup/auth-fixtures';
import { mockApi, ok } from '../setup/fake-api';
import {
  quranStructureMocks,
  teacherMushafApi,
  teacherIndividualRecitationApi,
  teacherRecitationApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Quran phase B: the Mushaf from the session's memorization and revision —
 * "show in the Mushaf" from a range, the reader highlighting it, choosing a
 * start ayah from the text (`/memorization/ayahs`, `/revision/ayahs`), and
 * the quarter and page pickers with a preview of where they start.
 */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  useMushafStore.setState({ textSize: 2, lastRead: null });
});

afterEach(() => {
  vi.useRealTimers();
});

function renderAt(path: string, api: Parameters<typeof mockApi>[0]) {
  storeSession();
  const calls = mockApi({ ...api, 'POST /auth/refresh': ok(teacherTokens()) });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return { api: calls, router };
}

const SESSION = '/teacher/groups/group-fajr/sessions/session-fajr';

async function choose(combobox: HTMLElement, option: RegExp) {
  const user = userEvent.setup();
  await user.click(combobox);
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('a range in the Mushaf', () => {
  it('links a scheduled assignment to the Mushaf, opening in a new tab', async () => {
    renderAt(`${SESSION}?tab=recitation`, teacherRecitationApi());
    const scheduled = await screen.findByRole('region', { name: 'Scheduled for this session' });
    // Memorization first, then revision.
    const [memorization, revision] = await within(scheduled).findAllByRole('link', {
      name: /Show in the Mushaf/,
    });
    expect(memorization).toHaveAttribute('href', '/teacher/mushaf/surahs/78?from=1&until=78:5');
    expect(memorization).toHaveAttribute('target', '_blank');
    expect(revision).toHaveAttribute('href', '/teacher/mushaf/surahs/67?from=1&until=67:10');
  });

  it('highlights the range in the reader and starts there', async () => {
    renderAt('/teacher/mushaf/surahs/78?from=3&until=78:6', teacherMushafApi());
    expect(await screen.findByText('Highlighted: from النبأ 3 to النبأ 6')).toBeInTheDocument();
    const third = await screen.findByRole('button', { name: 'نص النبأ 3' });
    expect(third).toHaveClass('bg-ayah-highlight');
    expect(screen.getByRole('button', { name: 'نص النبأ 6' })).toHaveClass('bg-ayah-highlight');
    expect(screen.getByRole('button', { name: 'نص النبأ 7' })).not.toHaveClass('bg-ayah-highlight');
    expect(screen.queryByText(/^Continues in/)).not.toBeInTheDocument();
  });
});

describe('choosing a start from the text', () => {
  it('fills the memorization form from a tapped ayah, read from /memorization/ayahs', async () => {
    const user = userEvent.setup();
    const { api } = renderAt(`${SESSION}?tab=recitation`, {
      ...teacherIndividualRecitationApi(),
      ...quranStructureMocks(),
    });
    const region = await screen.findByRole('region', { name: 'Memorization and revision' });
    await user.click(
      await within(region).findByRole('button', {
        name: 'Another range (Memorization): Yusuf Karim Saleh',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record memorization for Yusuf Karim Saleh',
    });
    expect(await within(dialog).findByText('نص النبأ 1')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Choose from the text' }));
    const picker = await screen.findByRole('dialog', { name: 'Choose the starting ayah' });
    await user.click(await within(picker).findByRole('button', { name: 'نص النبأ 7' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Choose the starting ayah' })).toBeNull(),
    );
    expect(within(dialog).getByRole('textbox', { name: /Starting ayah/ })).toHaveValue('7');
    expect(await within(dialog).findByText('نص النبأ 7')).toBeInTheDocument();
    expect(api.callsTo('GET /memorization/ayahs')[0]?.params).toEqual({
      page: '57',
      pageSize: '100',
      sort: 'globalPosition',
    });
    expect(api.callsTo('GET /revision/ayahs')).toHaveLength(0);
  });

  it('reads the revision picker from /revision/ayahs', async () => {
    const user = userEvent.setup();
    const { api } = renderAt(`${SESSION}?tab=recitation`, {
      ...teacherIndividualRecitationApi(),
      ...quranStructureMocks(),
    });
    const region = await screen.findByRole('region', { name: 'Memorization and revision' });
    await user.click(
      await within(region).findByRole('button', {
        name: 'Another range (Revision): Yusuf Karim Saleh',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record revision for Yusuf Karim Saleh',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Choose from the text' }));
    const picker = await screen.findByRole('dialog', { name: 'Choose the starting ayah' });
    await user.click(await within(picker).findByRole('button', { name: 'نص النبأ 7' }));

    await waitFor(() =>
      expect(within(dialog).getByRole('textbox', { name: /Starting ayah/ })).toHaveValue('7'),
    );
    expect(api.callsTo('GET /revision/ayahs').length).toBeGreaterThan(0);
    expect(api.callsTo('GET /memorization/ayahs')).toHaveLength(0);
  });
});

describe('quarter and page pickers', () => {
  it('chooses a quarter from the list and previews the ayah it starts with', async () => {
    const user = userEvent.setup();
    renderAt(`${SESSION}?tab=recitation`, {
      ...teacherIndividualRecitationApi(),
      ...quranStructureMocks(),
    });
    const region = await screen.findByRole('region', { name: 'Memorization and revision' });
    await user.click(
      await within(region).findByRole('button', {
        name: 'Another range (Revision): Yusuf Karim Saleh',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record revision for Yusuf Karim Saleh',
    });
    await choose(within(dialog).getByRole('combobox', { name: /Unit/ }), /^Quarters/);
    await choose(within(dialog).getByRole('combobox', { name: /Starting quarter/ }), /^233/);

    expect(await within(dialog).findByText('نص النبأ 1')).toBeInTheDocument();
    expect(within(dialog).getByText('Starts with')).toBeInTheDocument();
  });

  it('previews where a page starts, and keeps the page within 604', async () => {
    const user = userEvent.setup();
    renderAt(`${SESSION}?tab=recitation`, {
      ...teacherIndividualRecitationApi(),
      ...quranStructureMocks(),
    });
    const region = await screen.findByRole('region', { name: 'Memorization and revision' });
    await user.click(
      await within(region).findByRole('button', {
        name: 'Another range (Revision): Yusuf Karim Saleh',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record revision for Yusuf Karim Saleh',
    });
    await choose(within(dialog).getByRole('combobox', { name: /Unit/ }), /^Pages/);
    const page = within(dialog).getByRole('textbox', { name: /Starting page/ });
    await user.type(page, '582');
    expect(await within(dialog).findByText('Page 582 starts at النبأ 1')).toBeInTheDocument();

    await user.clear(page);
    await user.type(page, '605');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(await within(dialog).findByText('The Mushaf has 604 pages.')).toBeInTheDocument();
  });
});
