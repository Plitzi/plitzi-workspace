import { describe, expect, it } from 'vitest';

import {
  MERGED_SHOWN,
  allChosen,
  branchGraph,
  branchStepOf,
  branchUrl,
  branchesShown,
  closedNotice,
  draftUrlAfter,
  lanePaths,
  reviewOfBranch,
  stepStateOf
} from './helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';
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

const branchAt = (name: string, createdAt: number, changes: number[], merged?: number): BranchSummary => ({
  name,
  environment: `branch:${name}`,
  createdBy: { userId: 1, name: 'ana' },
  createdAt,
  seq: changes.length,
  changes: changes
    .map((at, index) => ({
      seq: index + 1,
      at,
      by: { userId: 1, name: 'ana' },
      summary: `change ${String(index + 1)}`
    }))
    .reverse(),
  ...(merged === undefined ? {} : { merged: { at: merged, by: 'bo' } })
});

describe('the branch graph', () => {
  it('places the draft and each branch by time, the latest first, a lane each while both are open', () => {
    const graph = branchGraph(
      [branchAt('spring', 100, [150, 160], 200), branchAt('menu', 180, [250])],
      [
        { seq: 1, at: 120, by: 'ana', summary: 'draft a' },
        { seq: 2, at: 200, by: 'bo', summary: 'Merged', reason: 'Merge of the branch spring' },
        { seq: 3, at: 300, by: 'ana', summary: 'draft b' },
        { seq: 0, at: 50, by: 'ana', summary: 'before any branch' }
      ]
    );

    expect(graph.rows.map(row => row.key)).toEqual([
      'now',
      'draft:3',
      'change:menu:1',
      'merge:spring',
      'start:menu',
      'change:spring:2',
      'change:spring:1',
      'draft:1',
      'start:spring',
      'root'
    ]);
    expect(graph.laneOf).toEqual({ spring: 1, menu: 2 });
    expect(graph.lanes).toBe(2);
    // Only an open branch's latest change carries its name.
    expect(graph.rows.filter(row => row.kind === 'change' && row.head).map(row => row.key)).toEqual(['change:menu:1']);
  });

  it('takes a lane again once its branch was merged, and runs an open one to the top', () => {
    const graph = branchGraph([branchAt('old', 10, [20], 30), branchAt('new', 40, [])], []);

    expect(graph.laneOf).toEqual({ old: 1, new: 1 });
    expect(graph.rows.map(row => row.kind)).toEqual(['now', 'empty', 'start', 'merge', 'change', 'start', 'root']);
    const paths = lanePaths(graph);
    expect(paths.find(path => path.branch === 'new')).toMatchObject({ open: true });
    expect(paths.find(path => path.branch === 'new')?.d).toMatch(/ 0$/u);
    expect(paths.find(path => path.branch === 'old')).toMatchObject({ open: false });
  });

  it('shows every open branch and only the latest merged ones', () => {
    const merged = Array.from({ length: MERGED_SHOWN + 2 }, (_, index) =>
      branchAt(`m${String(index)}`, index, [], 100 + index)
    );
    const shown = branchesShown([...merged, branchAt('open', 1, [])]);

    expect(shown.map(branch => branch.name)).toEqual(['open', 'm4', 'm3', 'm2']);
    expect(branchGraph([], []).rows).toEqual([]);
  });

  it('tells a few changes of the draft in a row as one, and keeps fewer as they are', () => {
    const graph = branchGraph(
      [branchAt('menu', 10, [100])],
      [20, 30, 40, 50, 110, 120].map((at, index) => ({
        seq: index + 1,
        at,
        by: 'ana',
        summary: `draft ${String(index + 1)}\nmore`
      }))
    );

    expect(graph.rows.map(row => row.kind)).toEqual(['now', 'draft', 'draft', 'change', 'drafts', 'start', 'root']);
    expect(graph.rows[4]).toMatchObject({ count: 4, summary: 'draft 4' });
  });
});
