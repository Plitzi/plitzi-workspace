import { describe, expect, it } from 'vitest';

import { matchesQuery } from './helpers';

describe('a panel’s search', () => {
  it('finds an entry by any of its names, case aside, and every entry for nothing typed', () => {
    expect(matchesQuery('MENU', 'Change the menu', 'turnero.editMenu')).toBe(true);
    expect(matchesQuery('editmenu', 'Change the menu', 'turnero.editMenu')).toBe(true);
    expect(matchesQuery('hours', 'Change the menu', 'turnero.editMenu')).toBe(false);
    expect(matchesQuery('  ', 'anything')).toBe(true);
  });
});
