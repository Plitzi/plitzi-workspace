import { describe, expect, it } from 'vitest';

import { allChosen, branchUrl } from './helpers';

describe('branches in the builder', () => {
  it('opens a branch at this address, and goes back to the draft', () => {
    expect(branchUrl('https://app.test/spaces/7/update?panel=reviews', 'spring-menu')).toBe(
      'https://app.test/spaces/7/update?panel=reviews&branch=spring-menu'
    );
    expect(branchUrl('https://app.test/spaces/7/update?branch=spring-menu', undefined)).toBe(
      'https://app.test/spaces/7/update'
    );
  });

  it('merges once every conflict has its choice', () => {
    expect(allChosen(['element:hero'], {})).toBe(false);
    expect(allChosen(['element:hero'], { 'element:hero': 'main' })).toBe(true);
    expect(allChosen([], {})).toBe(true);
  });
});
