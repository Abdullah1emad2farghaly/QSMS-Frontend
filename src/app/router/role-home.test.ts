import { describe, expect, it } from 'vitest';

import { entity, tokens } from '../../../tests/setup/auth-fixtures';

import { homeForSession } from './role-home';

const session = (overrides: Parameters<typeof tokens>[0]) => {
  const { tokenType: _tokenType, ...rest } = tokens(overrides);
  return rest;
};

describe('homeForSession', () => {
  it('sends an Organization Manager acting in an organization to the organization area', () => {
    const org = entity('ORGANIZATION', 'org-1', null, 'Al Huda Foundation');
    expect(
      homeForSession(
        session({
          roles: ['ORGANIZATION_MANAGER'],
          activeRole: 'ORGANIZATION_MANAGER',
          entityKind: 'ORGANIZATION',
          availableEntities: [org],
          activeEntity: org,
        }),
      ),
    ).toBe('/org');
  });

  it('sends a School Manager acting in a school to the school area', () => {
    const school = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
    expect(
      homeForSession(
        session({
          roles: ['SCHOOL_MANAGER'],
          activeRole: 'SCHOOL_MANAGER',
          entityKind: 'SCHOOL',
          availableEntities: [school],
          activeEntity: school,
        }),
      ),
    ).toBe('/school');
  });

  it('does not send a School Manager without an active school to the school area', () => {
    expect(
      homeForSession(
        session({ roles: ['SCHOOL_MANAGER'], activeRole: 'SCHOOL_MANAGER', entityKind: 'SCHOOL' }),
      ),
    ).toBe('/account');
  });

  it('sends a Teacher acting in a school to the teacher area', () => {
    const school = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
    expect(
      homeForSession(
        session({
          roles: ['TEACHER'],
          activeRole: 'TEACHER',
          entityKind: 'SCHOOL',
          availableEntities: [school],
          activeEntity: school,
        }),
      ),
    ).toBe('/teacher');
  });

  it('does not send a Teacher without an active school to the teacher area', () => {
    expect(homeForSession(session({ activeRole: 'TEACHER', roles: ['TEACHER'] }))).toBe('/account');
    expect(
      homeForSession(session({ roles: ['TEACHER'], activeRole: 'TEACHER', entityKind: 'SCHOOL' })),
    ).toBe('/account');
  });

  it('sends a Parent to the parent area (the role acts in no entity)', () => {
    expect(homeForSession(session({ activeRole: 'PARENT', roles: ['PARENT'] }))).toBe('/parent');
  });

  it('keeps every other role on the account page until its area exists', () => {
    expect(homeForSession(session({ activeRole: 'MAIN_ADMIN' }))).toBe('/account');
  });
});
