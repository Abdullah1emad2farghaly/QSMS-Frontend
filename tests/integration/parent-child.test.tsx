import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import {
  CHILD_IN_GROUP,
  FAJR_SLOTS,
  fajrSlot,
  groupParentView,
  parentChildApi,
  parentTokens,
} from '../setup/parent-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 2: a child's page (`GET /students/{id}`), the group they are
 * in now (`GET /groups/{id}`, the Parent's view) and its weekly schedule
 * (`GET /group-schedules/{id}/slots`).
 */

function renderApp(path = '/parent/children/student-1') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe('a child of the Parent', () => {
  it('opens from the dashboard with the record, the group and its week', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...parentChildApi(), 'POST /auth/refresh': ok(parentTokens()) });
    const router = renderApp('/parent');

    const children = await screen.findByRole('region', { name: 'Your children' });
    await user.click(await within(children).findByRole('link', { name: 'Omar Ahmed Mohamed' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/parent/children/student-1');
    expect(screen.getByText('Your child')).toBeInTheDocument();

    // Breadcrumbs lead back to the dashboard.
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
    expect(within(crumbs).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/parent',
    );
    expect(within(crumbs).getByText('Child')).toHaveAttribute('aria-current', 'page');

    // The record, read only.
    const details = screen.getByRole('region', { name: 'Details' });
    expect(within(details).getByText('30001010123456')).toBeInTheDocument();
    expect(within(details).getByText('Active')).toBeInTheDocument();
    expect(within(details).getByText('Sunday, October 18, 2026')).toHaveAttribute(
      'datetime',
      '2026-10-18',
    );
    expect(within(details).queryByRole('button')).not.toBeInTheDocument();

    // The group as a Parent receives it: its name and its Teacher's name.
    const group = screen.getByRole('region', { name: 'Group' });
    expect(await within(group).findByText('Khaled Ahmed Hassan')).toBeInTheDocument();
    expect(within(group).getByText('Al Fajr Circle')).toBeInTheDocument();

    // The week, Saturday first, with the school's wall-clock times.
    const schedule = screen.getByRole('region', { name: 'Weekly schedule' });
    const days = await within(schedule).findAllByRole('listitem');
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent(/^Saturday4:00\sPM – 5:00\sPM$/);
    expect(days[1]).toHaveTextContent('SundayNo slot');
    expect(days[4]).toHaveTextContent(/^Wednesday6:00\sPM – 7:00\sPM$/);

    expect(api.callsTo('GET /students/student-1')).toHaveLength(1);
    expect(api.callsTo('GET /groups/group-fajr')).toHaveLength(1);
    expect(api.callsTo('GET /group-schedules/group-fajr/slots')).toHaveLength(1);
  });

  it('keeps retired slots out of the week', async () => {
    storeSession();
    mockApi({
      ...parentChildApi({
        'GET /group-schedules/group-fajr/slots': ok([
          ...FAJR_SLOTS,
          fajrSlot({
            id: 'slot-old',
            dayOfWeek: 'MONDAY',
            status: 'RETIRED',
            retiredAt: '2026-10-01T08:00:00.000Z',
            retiredBy: 'user-1',
            retireReason: 'REMOVED',
          }),
        ]),
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    const schedule = await screen.findByRole('region', { name: 'Weekly schedule' });
    const days = await within(schedule).findAllByRole('listitem');
    expect(days[2]).toHaveTextContent('MondayNo slot');
  });

  it('says when the child is in no group, and reads no group', async () => {
    storeSession();
    const api = mockApi({ ...parentChildApi(), 'POST /auth/refresh': ok(parentTokens()) });
    renderApp('/parent/children/student-2');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Yusuf Ahmed Mohamed' }),
    ).toBeInTheDocument();
    const group = screen.getByRole('region', { name: 'Group' });
    expect(within(group).getByText('Not in a group now')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Weekly schedule' })).not.toBeInTheDocument();
    expect(api.calls.some((call) => call.path.startsWith('/group'))).toBe(false);
  });

  it('says the group is shown only while the child is in an active group when the API refuses it', async () => {
    storeSession();
    mockApi({
      ...parentChildApi({
        'GET /groups/group-fajr': apiError(403, 'ACCESS_DENIED'),
        'GET /group-schedules/group-fajr/slots': apiError(403, 'ACCESS_DENIED'),
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    const group = await screen.findByRole('region', { name: 'Group' });
    expect(
      await within(group).findByText(
        "The group's details are shown only while your child is in an active group.",
      ),
    ).toBeInTheDocument();
    expect(within(group).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    // The child's record stays.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
  });

  it('shows a failed group as a failure with a retry, and keeps the week', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...parentChildApi({
        'GET /groups/group-fajr': [apiError(500, 'INTERNAL_ERROR'), ok(groupParentView())],
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    const group = await screen.findByRole('region', { name: 'Group' });
    expect(await within(group).findByText('The group could not be loaded')).toBeInTheDocument();
    const schedule = screen.getByRole('region', { name: 'Weekly schedule' });
    expect(await within(schedule).findAllByRole('listitem')).toHaveLength(7);

    await user.click(within(group).getByRole('button', { name: 'Try again' }));
    expect(await within(group).findByText('Khaled Ahmed Hassan')).toBeInTheDocument();
    expect(api.callsTo('GET /groups/group-fajr')).toHaveLength(2);
  });

  it('says in words when the group has no teacher or no schedule yet', async () => {
    storeSession();
    mockApi({
      ...parentChildApi({
        'GET /groups/group-fajr': ok(groupParentView({ teacherName: null })),
        'GET /group-schedules/group-fajr/slots': ok([]),
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    expect(await screen.findByText('No teacher assigned yet')).toBeInTheDocument();
    expect(await screen.findByText('This group has no weekly schedule yet.')).toBeInTheDocument();
  });

  it.each([
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 STUDENT_NOT_FOUND', apiError(404, 'STUDENT_NOT_FOUND')],
  ])('shows nothing of a student who is not the Parent’s child (%s)', async (_, error) => {
    storeSession();
    const api = mockApi({
      ...parentChildApi({ 'GET /students/student-9': error }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp('/parent/children/student-9');

    expect(
      await screen.findByRole('heading', { name: 'This child is not available' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to your children' })).toHaveAttribute(
      'href',
      '/parent',
    );
    expect(api.calls.some((call) => call.path.startsWith('/group'))).toBe(false);
  });

  it('shows a failed child as a failure with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...parentChildApi({
        'GET /students/student-1': [apiError(500, 'INTERNAL_ERROR'), ok(CHILD_IN_GROUP)],
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    expect(await screen.findByText("This child's details could not be loaded")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({ ...parentChildApi(), 'POST /auth/refresh': ok(parentTokens()) });
    renderApp();

    const schedule = await screen.findByRole('region', { name: 'الجدول الأسبوعي' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    await waitFor(() => expect(within(schedule).getAllByRole('listitem')).toHaveLength(7));
    expect(within(schedule).getAllByRole('listitem')[0]).toHaveTextContent('السبت');
    expect(screen.getByRole('region', { name: 'المجموعة' })).toHaveTextContent('المعلم');
  });
});
