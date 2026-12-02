import { describe, expect, it } from 'vitest';

import { entity, tokens } from '../../../../tests/setup/auth-fixtures';

import { destinationAfterAuth, getAuthStep, sanitizeRedirect } from './auth-flow';

const session = (overrides: Parameters<typeof tokens>[0]) => {
  const { tokenType: _tokenType, ...rest } = tokens(overrides);
  return rest;
};

describe('getAuthStep', () => {
  it('requires a password change before anything else', () => {
    expect(getAuthStep(session({ mustChangePassword: true, activeRole: null }))).toBe(
      'change-password',
    );
  });

  it('asks for a role when several roles exist and none is active', () => {
    expect(getAuthStep(session({ roles: ['TEACHER', 'PARENT'], activeRole: null }))).toBe(
      'select-role',
    );
  });

  it('asks for an entity when one role has several entities', () => {
    const schools = [entity('SCHOOL', 'school-1'), entity('SCHOOL', 'school-2')];
    expect(
      getAuthStep(
        session({
          activeRole: 'TEACHER',
          entityKind: 'SCHOOL',
          availableEntities: schools,
          selectionRequired: true,
        }),
      ),
    ).toBe('select-entity');
  });

  it('does not invent an entity for an entity-bound role without any', () => {
    expect(
      getAuthStep(
        session({ activeRole: 'SCHOOL_MANAGER', entityKind: 'SCHOOL', availableEntities: [] }),
      ),
    ).toBe('select-entity');
  });

  it('is ready with an auto-selected entity or a role without entities', () => {
    const school = entity('SCHOOL', 'school-1');
    expect(
      getAuthStep(
        session({
          activeRole: 'TEACHER',
          entityKind: 'SCHOOL',
          availableEntities: [school],
          activeEntity: school,
          autoSelected: true,
        }),
      ),
    ).toBe('ready');
    expect(getAuthStep(session({ activeRole: 'PARENT', entityKind: null }))).toBe('ready');
  });
});

describe('sanitizeRedirect', () => {
  it('accepts in-app paths only', () => {
    expect(sanitizeRedirect('/account/sessions?x=1')).toBe('/account/sessions?x=1');
    expect(sanitizeRedirect('//evil.example')).toBeNull();
    expect(sanitizeRedirect('https://evil.example')).toBeNull();
    expect(sanitizeRedirect('/\\evil.example')).toBeNull();
    expect(sanitizeRedirect('/login')).toBeNull();
    expect(sanitizeRedirect(null)).toBeNull();
  });
});

describe('destinationAfterAuth', () => {
  it('sends unfinished sessions to their step and keeps the requested page', () => {
    expect(
      destinationAfterAuth(session({ roles: ['A', 'B'], activeRole: null }), '/register/school'),
    ).toBe('/select-context?redirect=%2Fregister%2Fschool');
    expect(destinationAfterAuth(session({}), null)).toBe('/');
  });
});
