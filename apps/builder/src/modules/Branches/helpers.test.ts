import { describe, expect, it } from 'vitest';

import {
  allChosen,
  branchStepOf,
  branchUrl,
  closedNotice,
  draftUrlAfter,
  reviewOfBranch,
  stepStateOf
} from './helpers';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';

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

  it('says where a branch is on its way to the draft, by its review as it is now', () => {
    const review = (revision: number, status: VersionReview['status']) =>
      ({ id: `r${String(revision)}`, environment: 'branch:menu', revision, status }) as VersionReview;
    const branch = { environment: 'branch:menu' as const, seq: 3 };

    expect(branchStepOf(0, undefined)).toBe('empty');
    expect(branchStepOf(3, undefined)).toBe('changes');
    expect(branchStepOf(3, reviewOfBranch(branch, [review(3, 'open')]))).toBe('review');
    expect(branchStepOf(3, reviewOfBranch(branch, [review(3, 'changes-requested')]))).toBe('asked');
    expect(branchStepOf(3, reviewOfBranch(branch, [review(3, 'approved')]))).toBe('approved');
    // Approved before its latest change is no approval of it as it is now.
    expect(reviewOfBranch(branch, [review(2, 'approved')])).toBeUndefined();

    expect((['changes', 'review', 'approved', 'merged'] as const).map(id => stepStateOf(id, 'review'))).toEqual([
      'done',
      'current',
      'todo',
      'todo'
    ]);
    expect(stepStateOf('merged', 'approved')).toBe('current');
    expect(stepStateOf('review', 'asked')).toBe('asked');
  });
});
