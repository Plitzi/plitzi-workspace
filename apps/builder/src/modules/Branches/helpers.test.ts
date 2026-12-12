import { describe, expect, it } from 'vitest';

import { allChosen, branchUrl, closedNotice, draftUrlAfter } from './helpers';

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

  it('goes back to the draft from a branch gone, and says why once there', () => {
    const back = draftUrlAfter('https://app.test/spaces/7/update?panel=layers&branch=spring-menu', {
      name: 'spring-menu',
      how: 'merged',
      by: 'ana'
    });
    expect(back).toBe(
      'https://app.test/spaces/7/update?panel=layers&branchClosed=spring-menu&branchHow=merged&branchBy=ana'
    );
    expect(closedNotice(back)).toEqual({
      text: 'The branch spring-menu was merged into the draft by @ana. You are on the draft now.',
      href: 'https://app.test/spaces/7/update?panel=layers'
    });
    expect(closedNotice(draftUrlAfter('https://app.test/x?branch=old', { name: 'old', how: 'gone' }))?.text).toBe(
      'The branch old is not open any more: it was merged or removed. You are on the draft now.'
    );
    expect(closedNotice('https://app.test/spaces/7/update')).toBeUndefined();
  });
});
