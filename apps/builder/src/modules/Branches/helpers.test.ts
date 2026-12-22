import { describe, expect, it } from 'vitest';

import {
  linesOf,
  BRANCH_STEPS,
  MERGED_SHOWN,
  mergedAsItIs,
  MOST_LANES,
  allChosen,
  branchGraph,
  branchStepOf,
  branchUrl,
  placeUrl,
  branchesShown,
  closedNotice,
  draftUrlAfter,
  GRAPH,
  lanePaths,
  laneX,
  rowTops,
  rowY,
  detailsHeight,
  detailsOf,
  tonesFor,
  lanesFor,
  openByActivity,
  overlapsNamed,
  overlapsSaid,
  reviewOfBranch,
  sentBackBy,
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
      'The branch old is no longer open. It was merged or removed. You are on the draft now.'
    );
    expect(closedNotice('https://app.test/spaces/7/update')).toBeUndefined();
  });

  it('says where a branch is on its way to the draft, by its review as it is now', () => {
    const review = (revision: number, status: VersionReview['status']) =>
      ({ id: `r${String(revision)}`, environment: 'main', branch: 'menu', revision, status }) as VersionReview;
    const branch = { name: 'menu', environment: 'main' as const, seq: 3 };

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
  environment: 'main',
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

  it('takes a lane again once its branch was merged, and runs an open one up to its latest change, no further', () => {
    const graph = branchGraph([branchAt('old', 10, [20], 30), branchAt('new', 40, [])], []);

    expect(graph.laneOf).toEqual({ old: 1, new: 1 });
    expect(graph.rows.map(row => row.kind)).toEqual(['now', 'empty', 'start', 'merge', 'change', 'start', 'root']);
    const paths = lanePaths(graph);
    expect(paths.find(path => path.branch === 'new')).toMatchObject({ open: true });
    // `new` has no change yet: its line ends on the row it stands on, the second — never on to the top.
    expect(paths.find(path => path.branch === 'new')?.d).toMatch(new RegExp(` ${String(rowY(1))}$`, 'u'));
    expect(paths.find(path => path.branch === 'old')).toMatchObject({ open: false });
  });

  it('lets a branch’s line reach each point straight, its bends done short of it', () => {
    const graph = branchGraph([branchAt('one', 10, [20]), branchAt('merged', 30, [40], 50)], []);
    const paths = lanePaths(graph);
    const one = paths.find(path => path.branch === 'one')?.d ?? '';
    const head = graph.rows.findIndex(row => row.kind === 'change' && row.branch === 'one');
    const start = graph.rows.findIndex(row => row.kind === 'start' && row.branch === 'one');

    // The bend ends a lead short of the row above the start, then runs straight to the change.
    expect(one).toContain(
      `, ${String(laneX(1))} ${String(rowY(start) - GRAPH.row + GRAPH.lead)} L ${String(laneX(1))} ${String(rowY(head))}`
    );
    // Merged: straight from the bend out to the bend back, each a lead from the points.
    expect(paths.find(path => path.branch === 'merged')?.d).toMatch(/ L \d+ \d+ C /u);
  });

  // As in git: merged and kept open, a branch curves into the draft at the merge, and its line goes on.
  it('draws a merge a branch went on past as a curve into the draft, its line running on', () => {
    const goesOn: BranchSummary = {
      ...branchAt('goes-on', 10, [20, 40]),
      merges: [{ at: 30, by: 'bo', seq: 1 }]
    };
    const graph = branchGraph([goesOn], []);

    expect(graph.rows.map(row => row.key)).toEqual([
      'now',
      'change:goes-on:2',
      'merge:goes-on:1',
      'change:goes-on:1',
      'start:goes-on',
      'root'
    ]);
    expect(graph.rows.find(row => row.kind === 'merge')).toMatchObject({ closes: false, by: 'bo' });
    const paths = lanePaths(graph).filter(path => path.branch === 'goes-on');
    // Its own line, open up to its latest change, and the curve of the merge from the change it was merged at.
    expect(paths.map(path => path.key)).toEqual(['goes-on', 'goes-on:merge:goes-on:1']);
    expect(paths[0].d).toMatch(new RegExp(` ${String(rowY(1))}$`, 'u'));
    expect(paths[1].d).toMatch(new RegExp(` ${String(laneX(0))} ${String(rowY(2))}$`, 'u'));
  });

  it('ends a branch at the merge that closed it, the ones before it curves into the draft', () => {
    const closed: BranchSummary = {
      ...branchAt('twice', 10, [20, 40], 50),
      merges: [
        { at: 30, by: 'bo', seq: 1 },
        { at: 50, by: 'bo', seq: 2 }
      ]
    };
    const graph = branchGraph([closed], []);

    expect(graph.rows.flatMap(row => (row.kind === 'merge' ? [[row.key, row.closes]] : []))).toEqual([
      ['merge:twice', true],
      ['merge:twice:1', false]
    ]);
    expect(lanePaths(graph).find(path => path.key === 'twice')).toMatchObject({ open: false });
  });

  // Folded, a merge said every change the branch ever had, and an open one's row counted what it had merged already.
  it('folds a branch merged and kept open into what each merge brought, and what it has not merged yet', () => {
    const goesOn: BranchSummary = {
      ...branchAt('goes-on', 10, [20, 25, 40]),
      merges: [{ at: 30, by: 'bo', seq: 2 }]
    };
    const graph = branchGraph([goesOn], [], { compact: true });

    expect(graph.rows.find(row => row.kind === 'merge')).toMatchObject({ count: 2 });
    expect(graph.rows.find(row => row.kind === 'change')).toMatchObject({ count: 1, summary: '1 change' });

    const closed = branchGraph(
      [{ ...goesOn, merged: { at: 50, by: 'bo' }, merges: [...(goesOn.merges ?? []), { at: 50, by: 'bo', seq: 3 }] }],
      [],
      { compact: true }
    );
    expect(closed.rows.flatMap(row => (row.kind === 'merge' ? [row.count] : []))).toEqual([1, 2]);
  });

  it('says a branch merged as it is now, kept open, merged — every step done — until it changes again', () => {
    const open = { seq: 4, merges: [{ at: 1, by: 'bo', seq: 4 }] };
    expect(mergedAsItIs(open)).toMatchObject({ seq: 4 });
    expect(mergedAsItIs({ ...open, seq: 5 })).toBeUndefined();
    expect(mergedAsItIs({ ...open, merged: { at: 1, by: 'bo' } })).toBeUndefined();
    expect(branchStepOf(4, undefined, 4)).toBe('merged');
    expect(branchStepOf(5, undefined, 4)).toBe('changes');
    expect(BRANCH_STEPS.map(step => stepStateOf(step.id, 'merged'))).toEqual(['done', 'done', 'done', 'done']);
  });

  it('shows the open branches and only the latest merged ones', () => {
    const merged = Array.from({ length: MERGED_SHOWN + 2 }, (_, index) =>
      branchAt(`m${String(index)}`, index, [], 100 + index)
    );
    const { shown, hidden } = branchesShown([...merged, branchAt('open', 1, [])]);

    expect(shown.map(branch => branch.name)).toEqual(['open', 'm4', 'm3', 'm2']);
    expect(hidden).toBe(2);
    expect(branchGraph([], []).rows).toEqual([]);
  });

  it('draws as many as fit in its lanes — the one open here first, then the latest to move — or one alone', () => {
    // Thirty open at once, each moving later than the one before: thirty lanes, were they all drawn.
    const open = Array.from({ length: 30 }, (_, index) => branchAt(`b${String(index)}`, index, [100 + index]));
    const { shown, hidden } = branchesShown(open, { here: 'b3' });

    expect(shown.map(branch => branch.name)).toEqual(['b3', 'b29', 'b28', 'b27', 'b26', 'b25']);
    expect(shown).toHaveLength(MOST_LANES);
    expect(hidden).toBe(30 - MOST_LANES);
    expect(branchGraph(shown, []).lanes).toBe(MOST_LANES);

    expect(branchesShown(open, { only: 'b7' })).toEqual({ shown: [open[7]], hidden: 29 });
    expect(branchesShown(open, { only: 'gone' }).shown).toEqual([]);
  });

  it('takes a lane again once a branch was merged, so merged ones in turn take one lane', () => {
    const inTurn = Array.from({ length: 10 }, (_, index) =>
      branchAt(`t${String(index)}`, index * 10, [], index * 10 + 5)
    );

    expect(lanesFor(inTurn)).toMatchObject({ lanes: 1 });
  });

  it('lets a newer branch take the lane of an open one whose line ended below it, never one it crosses', () => {
    // `old` was last changed at 20: its line ends there, and `late`, made at 30, takes its lane above it.
    expect(lanesFor([branchAt('old', 10, [20]), branchAt('late', 30, [40])]).laneOf).toEqual({ old: 1, late: 1 });
    // `long` was changed at 50, after `mid` was made: their lines run side by side, two lanes.
    expect(lanesFor([branchAt('long', 10, [50]), branchAt('mid', 30, [40])]).laneOf).toEqual({ long: 1, mid: 2 });
    // An open branch with no change yet holds its lane just past its making.
    expect(lanesFor([branchAt('bare', 10, []), branchAt('next', 30, [])]).laneOf).toEqual({ bare: 1, next: 1 });
  });

  it('gives each branch a colour of its own: never one a branch at the same time has, nor its lane’s one before it', () => {
    const branches = [
      branchAt('old', 10, [20]),
      branchAt('late', 30, [60]),
      branchAt('beside', 35, [50]),
      branchAt('later', 70, [80])
    ];
    const { laneOf } = lanesFor(branches);
    const toneOf = tonesFor(branches, laneOf);

    // `late` takes `old`'s lane above it, in another colour; `beside` runs beside `late`, in a third.
    expect(laneOf.late).toBe(laneOf.old);
    expect(toneOf.late).not.toBe(toneOf.old);
    expect(toneOf.beside).not.toBe(toneOf.late);
    // The same name, the same colour, read again.
    expect(tonesFor(branches, laneOf)).toEqual(toneOf);
  });

  it('keeps two branches running together apart however many took their lanes before', () => {
    // Twelve short branches one after another on the same lane, then two that run side by side.
    const before = Array.from({ length: 12 }, (_, index) =>
      branchAt(`b${String(index)}`, index * 10, [index * 10 + 5])
    );
    const together = [branchAt('one', 200, [300]), branchAt('two', 210, [290])];
    const branches = [...before, ...together];
    const toneOf = tonesFor(branches, lanesFor(branches).laneOf);

    expect(toneOf.one).not.toBe(toneOf.two);
  });

  it('tells the draft’s changes in a row as one, from two, and keeps one alone as it is', () => {
    const graph = branchGraph(
      [branchAt('menu', 10, [100, 105])],
      [20, 30, 40, 50, 102, 110, 120].map((at, index) => ({
        seq: index + 1,
        at,
        by: 'ana',
        summary: `draft ${String(index + 1)}\nmore`
      }))
    );

    expect(graph.rows.map(row => row.kind)).toEqual([
      'now',
      'drafts',
      'change',
      'draft',
      'change',
      'drafts',
      'start',
      'root'
    ]);
    expect(graph.rows[1]).toMatchObject({ count: 2, summary: 'draft 7' });
    expect(graph.rows[5]).toMatchObject({ count: 4, summary: 'draft 4' });
  });
});

describe('overlapsSaid', () => {
  it('counts the branches changing the same in a short line, every name said on hover', () => {
    expect(overlapsSaid(['menu'])).toBe('Changes the same things as menu');
    expect(overlapsSaid(['a', 'b', 'c'])).toBe('Changes the same things as 3 branches: a, b, c');
    expect(overlapsNamed(['a', 'b'])).toBe('a, b. Whoever merges second chooses what to keep.');
  });
});

describe('a draft read in part', () => {
  it('says the draft changed earlier too, when older changes than those read exist past where a branch started', () => {
    const branches = [branchAt('menu', 10, [100])];
    const draft = [{ seq: 9, at: 200, by: 'ana', summary: 'latest' }];

    expect(branchGraph(branches, draft, { more: true }).rows.map(row => row.kind)).toEqual([
      'now',
      'draft',
      'gap',
      'change',
      'start',
      'root'
    ]);
    expect(branchGraph(branches, draft).rows.map(row => row.kind)).not.toContain('gap');
    // What was read reaches back past where the branch started: nothing it shows is missing.
    expect(branchGraph(branches, [{ ...draft[0], at: 5 }], { more: true }).rows.map(row => row.kind)).not.toContain(
      'gap'
    );
  });
});

describe('a branch sent back', () => {
  const reviewed = (status: VersionReview['status'], verdicts: VersionReview['verdicts']) =>
    ({ id: 'r1', environment: 'branch:menu', revision: 3, status, verdicts }) as VersionReview; // only what is read

  it('marks a rejected branch on the approval step, its review done', () => {
    const review = reviewed('rejected', [{ by: { userId: 2, name: 'ana' }, verdict: 'rejected', at: 1 }]);

    expect(branchStepOf(3, review)).toBe('rejected');
    expect((['changes', 'review', 'approved', 'merged'] as const).map(id => stepStateOf(id, 'rejected'))).toEqual([
      'done',
      'done',
      'rejected',
      'todo'
    ]);
  });

  it('says who sent it back and their note, and nothing while it waits or once approved', () => {
    const verdicts: VersionReview['verdicts'] = [
      { by: { userId: 3, name: 'bo' }, verdict: 'approved', at: 1 },
      { by: { userId: 2, name: 'ana' }, verdict: 'changes-requested', at: 2, note: 'The prices' },
      { by: { userId: 2, name: 'ana' }, verdict: 'rejected', at: 3, note: 'Not this palette' }
    ];

    expect(sentBackBy(reviewed('rejected', verdicts))).toEqual({ by: 'ana', note: 'Not this palette' });
    expect(sentBackBy(reviewed('changes-requested', verdicts.slice(0, 2)))).toEqual({ by: 'ana', note: 'The prices' });
    expect(sentBackBy(reviewed('open', []))).toBeUndefined();
    expect(sentBackBy(undefined)).toBeUndefined();
  });
});

describe('a compact graph', () => {
  it('folds an open branch’s changes into one row at the latest, and a merged one’s into its merge', () => {
    const graph = branchGraph([branchAt('spring', 100, [150, 160], 200), branchAt('menu', 180, [250, 260, 270])], [], {
      compact: true
    });

    expect(graph.rows.map(row => row.key)).toEqual([
      'now',
      'changes:menu',
      'merge:spring',
      'start:menu',
      'start:spring',
      'root'
    ]);
    expect(graph.rows[1]).toMatchObject({ kind: 'change', head: true, count: 3, summary: '3 changes', at: 270 });
    expect(graph.rows[2]).toMatchObject({ kind: 'merge', count: 2 });
    // Unfolded, every change is a row of its own and nothing is counted.
    expect(branchGraph([branchAt('menu', 180, [250])], []).rows.find(row => row.kind === 'change')).not.toHaveProperty(
      'count'
    );
  });

  it('keeps an open branch with no changes as it is', () => {
    expect(branchGraph([branchAt('menu', 10, [])], [], { compact: true }).rows.map(row => row.kind)).toEqual([
      'now',
      'empty',
      'start',
      'root'
    ]);
  });
});

// A point of the graph opens to what happened there: what that change changed, or each change a folded row stands for.
describe('a row opened to what it changed', () => {
  it('says what a change changed, and each change a folded row or merge stands for', () => {
    const withLines = branchAt('menu', 180, [250]);
    withLines.changes[0].lines = ['Changed content of text “hero”', 'Added class “card”'];
    const single = branchGraph([withLines], []).rows.find(row => row.kind === 'change');
    expect(single && detailsOf(single)).toEqual(['Changed content of text “hero”', 'Added class “card”']);

    const folded = branchGraph([branchAt('spring', 100, [150, 160], 200), branchAt('menu', 180, [250, 260])], [], {
      compact: true
    });
    expect(detailsOf(folded.rows[1])).toEqual(['change 2', 'change 1']);
    expect(detailsOf(folded.rows.find(row => row.kind === 'merge') ?? folded.rows[0])).toEqual([
      'change 2',
      'change 1'
    ]);
    // The draft's own rows, and a start, open to nothing.
    expect(detailsOf(folded.rows[0])).toEqual([]);
  });

  it('pushes the rows under it down, and the lanes with them', () => {
    const graph = branchGraph([branchAt('spring', 100, [150, 160], 200), branchAt('menu', 180, [250, 260])], [], {
      compact: true
    });
    const closed = rowTops(graph.rows);
    const opened = rowTops(graph.rows, graph.rows[1].key);

    expect(closed.tops).toEqual(graph.rows.map((_, index) => index * GRAPH.row));
    expect(opened.tops[2] - closed.tops[2]).toBe(detailsHeight(2));
    expect(opened.height).toBe(closed.height + detailsHeight(2));
    expect(rowY(2, opened.tops)).toBe(rowY(2) + detailsHeight(2));
  });
});

describe('openByActivity', () => {
  it('lists the open branches alone, the latest to move first', () => {
    const branches = [
      branchAt('quiet', 50, []),
      branchAt('busy', 10, [300]),
      branchAt('done', 5, [400], 500),
      branchAt('older', 20, [100])
    ];

    expect(openByActivity(branches).map(branch => branch.name)).toEqual(['busy', 'older', 'quiet']);
  });
});

describe('placeUrl', () => {
  it('names a place by its environment and its branch, the draft by neither', () => {
    const here = 'https://app.test/spaces/7/update?panel=reviews&environment=staging';

    expect(placeUrl(here, { environment: 'main', branch: 'spring-menu' })).toBe(
      'https://app.test/spaces/7/update?panel=reviews&branch=spring-menu'
    );
    expect(placeUrl(here, { environment: 'production' })).toBe(
      'https://app.test/spaces/7/update?panel=reviews&environment=production'
    );
    expect(placeUrl(here, { environment: 'main' })).toBe('https://app.test/spaces/7/update?panel=reviews');
  });
});

// A change says its first lines: one that leaves some out says how many, or its reader takes the list for all of it.
describe('linesOf', () => {
  it('says a change whole, or how many lines it leaves out and where they are', () => {
    expect(linesOf({ lines: ['Changed token “ink”'] })).toEqual(['Changed token “ink”']);
    expect(linesOf({ lines: ['a', 'b'], linesLeftOut: 3 })).toEqual(['a', 'b', '…and 3 more, in Activity']);
    expect(linesOf({})).toEqual([]);
  });
});
