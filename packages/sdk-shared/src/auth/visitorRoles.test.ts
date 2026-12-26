import { describe, expect, it } from 'vitest';

import {
  checkVisitorRoles,
  rolesGrant,
  testAccountOf,
  VISITOR_NAME,
  visitorAccess,
  visitorNameFrom
} from './visitorRoles';

describe('checkVisitorRoles', () => {
  it('reads a map of role to permissions', () => {
    expect(checkVisitorRoles({ author: ['postPublish'] })).toEqual({ ok: true, roles: { author: ['postPublish'] } });
  });

  it('says what is wrong, in a way that can be fixed', () => {
    const problem = (value: unknown) => {
      const checked = checkVisitorRoles(value);

      return checked.ok ? '' : checked.problem;
    };

    expect(problem(['author'])).toMatch(/Write each role with its permissions/u);
    expect(problem({ 'post author': ['x'] })).toMatch(/A role is a name/u);
    expect(problem({ author: [] })).toMatch(/as a list of names/u);
    expect(problem({ author: ['post publish'] })).toMatch(/not a permission name/u);
    expect(problem({ author: ['a', 'a'] })).toMatch(/twice/u);
  });
});

/** A visitor holds exactly what the space's roles give — never more, and nothing for a role it no longer declares. */
describe('visitorAccess', () => {
  const declared = { author: ['postPublish'], editor: ['postPublish', 'postEdit'] };

  it('gives the permissions of every role held, once', () => {
    expect(visitorAccess(declared, ['author', 'editor'])).toEqual({
      roles: ['author', 'editor'],
      permissions: ['postPublish', 'postEdit']
    });
  });

  it('gives nothing for a role the space no longer declares', () => {
    expect(visitorAccess(declared, ['moderator'])).toEqual({ roles: [], permissions: [] });
  });

  it('gives nothing where the roles are missing or written wrong', () => {
    expect(visitorAccess(undefined, ['author'])).toEqual({ roles: [], permissions: [] });
    expect(visitorAccess({ author: 'postPublish' }, ['author'])).toEqual({ roles: [], permissions: [] });
    // `toString` is on every object's prototype: a role name must be the space's own, not inherited.
    expect(visitorAccess(declared, ['toString'])).toEqual({ roles: [], permissions: [] });
  });
});

// A test account holds the space's roles: what they give, and a role the space has removed since, said apart.
describe('rolesGrant', () => {
  it('gives each permission of the roles once, and names a role the space does not declare', () => {
    const declared = { author: ['postPublish'], editor: ['postPublish', 'postEdit'] };

    expect(rolesGrant(declared, ['author', 'editor'])).toEqual({
      permissions: ['postPublish', 'postEdit'],
      missing: []
    });
    expect(rolesGrant(declared, ['editor', 'reviewer'])).toEqual({
      permissions: ['postPublish', 'postEdit'],
      missing: ['reviewer']
    });
    expect(rolesGrant(undefined, ['editor'])).toEqual({ permissions: [], missing: ['editor'] });
  });
});

// Read by every player and by the server that draws a journey's page as its account.
describe('testAccountOf', () => {
  it('is the space’s account with what its roles give, and none for an id nobody has', () => {
    const space = {
      settings: { customCss: '', visitorRoles: { editor: ['postEdit'] } },
      tests: { unit: [], e2e: [], accounts: [{ id: 'ed', roles: ['editor', 'gone'] }, { id: 'plain' }] }
    };

    expect(testAccountOf(space, 'ed')).toEqual({ id: 'ed', roles: ['editor', 'gone'], permissions: ['postEdit'] });
    expect(testAccountOf(space, 'plain')).toEqual({ id: 'plain', permissions: [] });
    expect(testAccountOf(space, 'nobody')).toBeUndefined();
    expect(testAccountOf(undefined, 'ed')).toBeUndefined();
  });
});

describe('visitorNameFrom', () => {
  it('makes a name a role may have of a person’s words, and nothing when there is no letter', () => {
    const names = ['Socio VIP', 'ver ofertas', '  Menú de día! ', 'post_edit', '2 estrellas'].map(visitorNameFrom);

    expect(names).toEqual(['Socio-VIP', 'ver-ofertas', 'Menu-de-dia', 'post_edit', 'estrellas']);
    expect(names.every(name => VISITOR_NAME.test(name))).toBe(true);
    expect(visitorNameFrom('123')).toBe('');
  });
});
