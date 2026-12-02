import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, created, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import { blockedPreview, confirmedPreview, preview } from '../setup/import-fixtures';
import { page, PEOPLE_BASE, schoolManagerTokens } from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 8: Excel import. Uploading makes a PREVIEW on the
 * server (nothing written); confirming imports all or nothing; nothing is
 * called imported until the API answers CONFIRMED.
 */

const BASE = {
  ...PEOPLE_BASE,
  'POST /auth/refresh': ok(schoolManagerTokens()),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const workbook = (name = 'students.xlsx', size = 2048) => {
  const file = new File(['x'.repeat(Math.min(size, 4096))], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

const fileInput = () => screen.getByLabelText(/Choose a \.xlsx file/);
const paramsOf = (calls: FakeRequest[], key: string) =>
  calls.filter((call) => `${call.method} ${call.path}` === key).map((call) => call.params);

describe('upload', () => {
  it('uploads one .xlsx into the active school and opens its preview', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /excel-imports/previews': created(preview()),
      'GET /excel-imports/previews/preview-1': ok(preview()),
    });
    const router = renderApp('/school/import');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Import from Excel' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload and preview' })).toBeDisabled();
    await user.upload(fileInput(), workbook());
    expect(screen.getByText('students.xlsx')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Upload and preview' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/school/import/preview-1'));
    const [call] = api.callsTo('POST /excel-imports/previews');
    expect(call?.params).toEqual({ schoolId: 'school-1' });
    expect(call?.body).toBeInstanceOf(FormData);
    expect(((call?.body as FormData).get('file') as File).name).toBe('students.xlsx');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'students.xlsx' }),
    ).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /excel-imports/previews/preview-1')[0]).toEqual({
      page: '1',
      pageSize: '50',
    });
  });

  it.each([
    ['students.csv', 2048, 'Only Excel .xlsx files can be imported.'],
    ['students.xlsx', 0, 'The file is empty.'],
    ['students.xlsx', 11 * 1024 * 1024, 'The file is larger than 10 MB.'],
  ])('refuses %s (%i bytes) before sending anything', async (name, size, message) => {
    const user = userEvent.setup({ applyAccept: false });
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/import');

    await user.upload(await screen.findByLabelText(/Choose a \.xlsx file/), workbook(name, size));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload and preview' })).toBeDisabled();
    expect(api.callsTo('POST /excel-imports/previews')).toHaveLength(0);
  });

  it.each([
    ['EXCEL_IMPORT_HEADER_NOT_FOUND', 400, 'The header row was not found.'],
    ['EXCEL_IMPORT_TOO_MANY_ROWS', 413, 'more than 10,000 data rows'],
    ['FILE_UNSAFE_CONTENT', 400, 'such as macros'],
  ])('explains %s and stays on the upload', async (code, status, message) => {
    const user = userEvent.setup();
    storeSession();
    mockApi({ ...BASE, 'POST /excel-imports/previews': apiError(status, code) });
    const router = renderApp('/school/import');

    await user.upload(await screen.findByLabelText(/Choose a \.xlsx file/), workbook());
    await user.click(screen.getByRole('button', { name: 'Upload and preview' }));
    expect(await screen.findByText('The file could not be previewed.')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(message))).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/school/import');
  });

  it("shows the API's own message for missing columns (it names them)", async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'POST /excel-imports/previews': apiError(400, 'EXCEL_IMPORT_MISSING_COLUMNS', {
        message: 'Required columns are missing from the file: Parent phone.',
      }),
    });
    renderApp('/school/import');

    await user.upload(await screen.findByLabelText(/Choose a \.xlsx file/), workbook());
    await user.click(screen.getByRole('button', { name: 'Upload and preview' }));
    expect(
      await screen.findByText('Required columns are missing from the file: Parent phone.'),
    ).toBeInTheDocument();
  });
});

describe('template', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:template');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['Arabic template', 'ar'],
    ['English template', 'en'],
  ])('downloads the %s the API produces', async (button, language) => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /excel-imports/template': {
        status: 200,
        body: new Blob(['x'], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        headers: { 'content-disposition': `attachment; filename="qsms-template-${language}.xlsx"` },
      },
    });
    renderApp('/school/import');

    await user.click(await screen.findByRole('button', { name: button }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(paramsOf(api.calls, 'GET /excel-imports/template')).toEqual([{ language }]);
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(
      `qsms-template-${language}.xlsx`,
    );
  });
});

describe('preview', () => {
  it('shows the summary, the plan, every finding and the rows as the API analysed them', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /excel-imports/previews/preview-1': ok(preview()) });
    renderApp('/school/import/preview-1');

    expect(await screen.findByText('Ready to import')).toBeInTheDocument();
    const plan = screen.getByRole('region', { name: 'If you confirm' });
    expect(within(plan).getByText('Students').closest('div')).toHaveTextContent(/2\s*new/);
    expect(within(plan).getByText('Parents').closest('div')).toHaveTextContent(
      /1\s*existing, reused/,
    );
    expect(screen.getByRole('region', { name: 'What the system found' })).toHaveTextContent(
      'An extra column was ignored.',
    );
    const table = screen.getByRole('table', { name: 'Rows' });
    expect(within(table).getByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(within(table).getByText('Saturday 16:00-17:00')).toBeInTheDocument();
    expect(within(table).getByText('Whole group · Forward')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled();
  });

  it('cannot be confirmed with errors or conflicts, and says which rows', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({ ...BASE, 'GET /excel-imports/previews/preview-1': ok(blockedPreview()) });
    renderApp('/school/import/preview-1');

    expect(await screen.findByText('2 errors and conflicts block the import')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull();
    const findings = screen.getByRole('region', { name: 'What the system found' });
    expect(findings).toHaveTextContent(/Row 3[\s\S]*The National ID is not valid\./);
    expect(findings).toHaveTextContent('Student National ID');

    await user.click(within(findings).getByRole('button', { name: /^Conflicts/ }));
    expect(within(findings).queryByText('The National ID is not valid.')).toBeNull();
    expect(
      within(findings).getByText('The phone belongs to an account with another name.'),
    ).toBeInTheDocument();
  });

  it('confirms after a dialog, and calls it imported only once the API answers CONFIRMED', async () => {
    const user = userEvent.setup();
    storeSession();
    let release: () => void = () => undefined;
    const api = mockApi({
      ...BASE,
      'GET /excel-imports/previews/preview-1': [
        ok(preview()),
        () =>
          new Promise((resolve) => {
            release = () => resolve(ok(confirmedPreview()));
          }),
      ],
      'POST /excel-imports/previews/preview-1/confirm': ok(confirmedPreview()),
      'GET /students/schools/school-1': page([]),
    });
    renderApp('/school/import/preview-1');

    await user.click(await screen.findByRole('button', { name: 'Import' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Import 2 rows into your school?',
    });
    expect(dialog).toHaveTextContent('or nothing is');
    await user.click(within(dialog).getByRole('button', { name: 'Import now' }));

    await waitFor(() =>
      expect(api.callsTo('POST /excel-imports/previews/preview-1/confirm')).toHaveLength(1),
    );
    // Still the server's last answer (PENDING) until it is read again.
    expect(screen.queryByText('Imported', { selector: 'h2, p, span' })).toBeNull();
    release();
    expect(
      (
        await screen.findAllByText(
          'The system imported the file into your school. Here is what it wrote.',
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Students placed in groups').closest('div')).toHaveTextContent('2');
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull();
  });

  it.each([
    ['EXCEL_IMPORT_COMMIT_FAILED', 409, 'the whole import was rolled back'],
    ['EXCEL_IMPORT_PREVIEW_STALE', 409, 'data changed since the preview'],
  ])('explains %s and reads the preview again', async (code, status, message) => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /excel-imports/previews/preview-1': ok(preview()),
      'POST /excel-imports/previews/preview-1/confirm': apiError(status, code),
    });
    renderApp('/school/import/preview-1');

    await user.click(await screen.findByRole('button', { name: 'Import' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Import now' }));
    expect(await within(dialog).findByText(new RegExp(message))).toBeInTheDocument();
    await waitFor(() =>
      expect(api.callsTo('GET /excel-imports/previews/preview-1').length).toBeGreaterThanOrEqual(2),
    );
  });

  it('cancels a pending preview after a dialog', async () => {
    const user = userEvent.setup();
    storeSession();
    const cancelled = preview({
      status: 'CANCELLED',
      canConfirm: false,
      issues: [],
      rows: { items: [], page: 1, pageSize: 50, total: 0 },
    });
    const api = mockApi({
      ...BASE,
      'GET /excel-imports/previews/preview-1': [ok(preview()), ok(cancelled)],
      'POST /excel-imports/previews/preview-1/cancel': ok(cancelled),
    });
    renderApp('/school/import/preview-1');

    await user.click(await screen.findByRole('button', { name: 'Cancel preview' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel this preview?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel preview' }));
    await waitFor(() =>
      expect(api.callsTo('POST /excel-imports/previews/preview-1/cancel')).toHaveLength(1),
    );
    expect(
      await screen.findByText('This preview was cancelled. Nothing was imported.'),
    ).toBeInTheDocument();
  });

  it('pages the rows through the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const many = preview({ rows: { ...preview().rows, total: 120 } });
    const api = mockApi({ ...BASE, 'GET /excel-imports/previews/preview-1': ok(many) });
    const router = renderApp('/school/import/preview-1');

    await screen.findByRole('table', { name: 'Rows' });
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(router.state.location.search).toBe('?page=2'));
    await waitFor(() =>
      expect(paramsOf(api.calls, 'GET /excel-imports/previews/preview-1').at(-1)).toEqual({
        page: '2',
        pageSize: '50',
      }),
    );
  });

  it.each([
    [
      'an expired preview',
      apiError(422, 'EXCEL_IMPORT_PREVIEW_EXPIRED'),
      'This preview has expired',
    ],
    [
      'an unknown preview',
      apiError(404, 'EXCEL_IMPORT_PREVIEW_NOT_FOUND'),
      'This preview is not available',
    ],
    [
      'a preview of another school',
      ok(preview({ schoolId: 'school-2' })),
      'This preview is not available',
    ],
  ])('shows nothing of %s', async (_case, answer, title) => {
    storeSession();
    mockApi({ ...BASE, 'GET /excel-imports/previews/preview-1': answer });
    renderApp('/school/import/preview-1');

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Rows' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull();
  });
});

describe('access, entry points, language', () => {
  it('keeps another role out of the import, with no import request', async () => {
    const org = entity('ORGANIZATION', 'org-1', null, 'Al Furqan Foundation');
    const session = {
      roles: ['ORGANIZATION_MANAGER'],
      activeRole: 'ORGANIZATION_MANAGER',
      entityKind: 'ORGANIZATION' as const,
      availableEntities: [org],
      activeEntity: org,
    };
    storeSession(session);
    const api = mockApi({ ...PEOPLE_BASE, 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/school/import/preview-1');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(api.calls.some((call) => call.path.startsWith('/excel-imports'))).toBe(false);
  });

  it('is offered from the students list', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /students/schools/school-1': page([]) });
    renderApp('/school/students');

    const main = await screen.findByRole('main');
    expect(await within(main).findByRole('link', { name: 'Import from Excel' })).toHaveAttribute(
      'href',
      '/school/import',
    );
  });

  it('reads in Arabic, right to left, in the dark theme', async () => {
    await changeLanguage('ar');
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi({ ...BASE, 'GET /excel-imports/previews/preview-1': ok(blockedPreview()) });
      renderApp('/school/import/preview-1');

      expect(await screen.findByText('الرقم القومي غير صالح.')).toBeInTheDocument();
      expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      expect(document.documentElement).toHaveClass('dark');
      expect(screen.getByText('السبت 16:00-17:00')).toBeInTheDocument();
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});
