import { describe, expect, it } from 'vitest';

import { readActivityFilter } from './filter';

describe('readActivityFilter', () => {
  it('reads nothing as no filter, and null fields as absent', () => {
    expect(readActivityFilter({})).toEqual({ ok: true, filter: {} });
    expect(readActivityFilter({ kinds: null, userId: null, origin: null, entityId: null, since: null })).toEqual({
      ok: true,
      filter: {}
    });
  });

  it('keeps every field it is given, each kind once', () => {
    expect(
      readActivityFilter({
        kinds: ['change', 'publish', 'change'],
        userId: 7,
        origin: 'mcp',
        entityId: 'hero',
        since: 1_700_000_000_000
      })
    ).toEqual({
      ok: true,
      filter: { kinds: ['change', 'publish'], userId: 7, origin: 'mcp', entityId: 'hero', since: 1_700_000_000_000 }
    });
  });

  it('reads one kind given alone as a list of one', () => {
    expect(readActivityFilter({ kinds: 'action' })).toEqual({ ok: true, filter: { kinds: ['action'] } });
  });

  it('refuses an empty list of kinds, and names a kind it does not know', () => {
    expect(readActivityFilter({ kinds: [] })).toEqual({
      ok: false,
      error: 'kinds names at least one of change, publish, action, access, comment, branch, review, sketch.'
    });
    expect(readActivityFilter({ kinds: ['change', 'deploy'] })).toEqual({
      ok: false,
      error:
        'kinds names at least one of change, publish, action, access, comment, branch, review, sketch: "deploy" is not one.'
    });
  });

  it('says every field that is wrong at once, with what to write', () => {
    const read = readActivityFilter({ userId: 0, origin: 'claude', entityId: ' ', since: -1 });

    expect(read.ok).toBe(false);
    expect(!read.ok && read.error).toBe(
      "userId is a person's id, a whole number above 0: 0 is not one. " +
        'origin is one of builder, mcp, cli, autofix, api, system: "claude" is not one. ' +
        'entityId names an element, selector, token or file: " " names none. ' +
        'since is a time in milliseconds since 1970: -1 is not one.'
    );
  });

  it('refuses a person written as text, a fraction or a number that is not one', () => {
    expect(readActivityFilter({ userId: '7' }).ok).toBe(false);
    expect(readActivityFilter({ userId: 1.5 }).ok).toBe(false);
    expect(readActivityFilter({ since: Number.NaN }).ok).toBe(false);
  });

  // An agent on a branch followed the draft, and never heard of a person's edit on the branch it worked on.
  it('reads a branch by its name', () => {
    expect(readActivityFilter({ branch: 'spring-menu' })).toEqual({ ok: true, filter: { branch: 'spring-menu' } });
  });

  it('refuses the key a branch is kept by, naming the name to write', () => {
    const read = readActivityFilter({ branch: 'branch:spring-menu' });

    expect(!read.ok && read.error).toBe(
      'branch is the branch\'s name alone: write "spring-menu", not "branch:spring-menu".'
    );
  });

  it('refuses a branch that is not a name', () => {
    expect(readActivityFilter({ branch: 'Spring Menu' }).ok).toBe(false);
    expect(readActivityFilter({ branch: 3 }).ok).toBe(false);
  });
});
