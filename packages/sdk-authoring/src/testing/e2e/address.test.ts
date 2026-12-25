import { describe, expect, it } from 'vitest';

import { addressHolds, addressProblem } from './address';

describe('the address a journey expects the page at', () => {
  it('is its path, whatever slash ends it and however it is encoded', () => {
    expect(addressHolds('/thanks', '/thanks')).toBe(true);
    expect(addressHolds('/thanks', '/thanks/')).toBe(true);
    expect(addressHolds('/', '/')).toBe(true);
    expect(addressHolds('/año', '/a%C3%B1o')).toBe(true);
    expect(addressHolds('/thanks', '/')).toBe(false);
    expect(addressHolds('/', '/thanks')).toBe(false);
    expect(addressHolds('/thanks', '/thanks/again')).toBe(false);
  });

  it('leaves open a part written :name, and the parameters it does not name', () => {
    expect(addressHolds('/r/:slug', '/r/night-drive')).toBe(true);
    expect(addressHolds('/r/:slug', '/r')).toBe(false);
    expect(addressHolds('/r/:slug', '/q/night-drive')).toBe(false);
    expect(addressHolds('/search', '/search?q=tea')).toBe(true);
    expect(addressHolds('/search?q=tea', '/search?page=2&q=tea')).toBe(true);
    expect(addressHolds('/search?q=tea', '/search?q=coffee')).toBe(false);
    expect(addressHolds('/search?q=tea', '/search')).toBe(false);
  });

  // `%` alone is no encoding: read as it is, never a crash in the middle of a run.
  it('reads a part that is no encoding as it is', () => {
    expect(addressHolds('/100%', '/100%')).toBe(true);
  });

  it('is a path of the space, and names no section', () => {
    expect(addressProblem('/thanks')).toBeUndefined();
    expect(addressProblem('thanks')).toContain('a path from its root');
    expect(addressProblem('//evil.example')).toContain('a path from its root');
    expect(addressProblem('https://example.com/thanks')).toContain('a path from its root');
    expect(addressProblem('/menu#breads')).toContain('names a section');
  });
});
