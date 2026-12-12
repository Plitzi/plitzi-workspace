import { describe, expect, it } from 'vitest';

import {
  branchPageUrl,
  compareAddressOf,
  compareAsked,
  comparedPath,
  FOLLOW_MS,
  frameHeightOf,
  frameHighlightedOf,
  frameScrollOf,
  levelStep,
  outlinedOn,
  pageStep,
  scaleToFit,
  thumbOf,
  topAfterDrag
} from './compare';

describe('comparing a branch with the draft', () => {
  it('opens the same page on the branch’s preview, its key kept', () => {
    expect(branchPageUrl('https://b-menu.plitzi.local/?k=1', '/journal')).toBe(
      'https://b-menu.plitzi.local/journal?k=1'
    );
    expect(branchPageUrl('https://b-menu.plitzi.local/', '')).toBe('https://b-menu.plitzi.local/');
  });

  it('compares the home for a page with parameters to fill', () => {
    expect(comparedPath('/journal//post')).toBe('/journal/post');
    expect(comparedPath('/posts/:slug')).toBe('/');
    expect(comparedPath(undefined)).toBe('/');
  });

  it('scales a page down to fit, never up', () => {
    expect(scaleToFit(720, 1440)).toBe(0.5);
    expect(scaleToFit(2000, 1440)).toBe(1);
    expect(scaleToFit(0, 1440)).toBe(1);
  });

  it('reads a frame’s scroll, and nothing else as one', () => {
    expect(frameScrollOf({ source: 'plitzi', type: 'scroll', top: 120, path: '/a' })).toEqual({
      top: 120,
      path: '/a',
      found: true
    });
    expect(frameScrollOf({ source: 'plitzi', type: 'scroll', top: 0, path: '/x', found: false })?.found).toBe(false);
    expect(frameScrollOf({ source: 'plitzi', type: 'resize', height: 10 })).toBeUndefined();
    expect(frameScrollOf({ source: 'x', type: 'scroll', top: 1 })).toBeUndefined();
    expect(frameScrollOf(null)).toBeUndefined();
  });

  it('brings the other level, and takes what the one following says as its answer, not a lead', () => {
    const first = levelStep({}, 'draft', 600, 1000);
    expect(first.follow).toEqual({ side: 'branch', top: 600 });

    // The branch, shorter, stops at 480: not sent back to the draft.
    const answer = levelStep(first.leveling, 'branch', 480, 1100);
    expect(answer.follow).toBeUndefined();

    // Later, scrolled by the person, the branch leads.
    expect(levelStep(answer.leveling, 'branch', 300, 1000 + FOLLOW_MS + 1).follow).toEqual({ side: 'draft', top: 300 });
  });

  it('opens in a tab of its own by the branch’s name and the page, read back there — nothing else taken for one', () => {
    const address = compareAddressOf('/spaces/49/update', 'summer-sale', '/journal');

    expect(address).toBe('/spaces/49/update?compare=summer-sale&path=%2Fjournal');
    expect(compareAsked(address.slice(address.indexOf('?')))).toEqual({ branch: 'summer-sale', path: '/journal' });
    expect(compareAsked('?compare=Not%20A%20Branch')).toBeUndefined();
    expect(compareAsked('?compare=menu&path=%2F%2Fevil.example')).toEqual({ branch: 'menu', path: '/' });
    expect(compareAsked('?panel=branches')).toBeUndefined();
  });

  it('draws the draft’s scrollbar on its left from what the page says: its height and where it is', () => {
    expect(frameHeightOf({ source: 'plitzi', type: 'resize', height: 4000 })).toBe(4000);
    expect(frameHeightOf({ source: 'plitzi', type: 'scroll', top: 1 })).toBeUndefined();

    // A page four views tall, half scrolled: a quarter-long thumb halfway along what it can travel.
    expect(thumbOf({ top: 1500, total: 4000, viewport: 1000, track: 400 })).toEqual({ size: 100, offset: 150 });
    expect(thumbOf({ top: 0, total: 800, viewport: 1000, track: 400 })).toBeUndefined();
    expect(thumbOf({ top: 0, total: 1_000_000, viewport: 1000, track: 400 })?.size).toBe(24);

    // Dragged down the whole of its travel, the page goes to its end — and never past it.
    const room = { total: 4000, viewport: 1000, track: 400, size: 100 };
    expect(topAfterDrag(0, 300, room)).toBe(3000);
    expect(topAfterDrag(2000, 900, room)).toBe(3000);
    expect(topAfterDrag(500, -900, room)).toBe(0);
  });

  it('opens a page opened in one in the other, and sends it back from one it does not have', () => {
    // The draft opens /journal: the branch is sent there.
    const opened = pageStep({}, 'draft', '/journal', true, '/');
    expect(opened.open).toEqual({ side: 'branch', path: '/journal' });

    // The branch lands there, found: nothing more.
    expect(pageStep(opened.sync, 'branch', '/journal', true, '/journal')).toEqual({ sync: {} });

    // The draft opens /new-page, which the branch does not have: back to where it was, and said.
    const sent = pageStep({}, 'draft', '/new-page', true, '/journal');
    const back = pageStep(sent.sync, 'branch', '/new-page', false, '/new-page');
    expect(back.open).toEqual({ side: 'branch', path: '/journal' });
    expect(back.missing).toEqual({ side: 'branch', path: '/new-page' });
    // Back on its page, the branch leads nobody anywhere.
    expect(pageStep(back.sync, 'branch', '/journal', true, '/new-page').open).toBeUndefined();

    // A broken link in one is followed by neither; nor is the first page each tells.
    expect(pageStep({}, 'draft', '/nowhere', false, '/').open).toBeUndefined();
    expect(pageStep({}, 'draft', '/', true, undefined).open).toBeUndefined();
  });

  it('outlines what the branch changes on both, but the draft’s in the difference, where both would cancel out', () => {
    const view = { mode: 'side' as const, device: 'desktop' as const, together: true, marked: true };

    expect(outlinedOn('draft', view, ['hero'])).toEqual(['hero']);
    expect(outlinedOn('draft', { ...view, mode: 'difference' }, ['hero'])).toEqual([]);
    expect(outlinedOn('branch', { ...view, mode: 'difference' }, ['hero'])).toEqual(['hero']);
    expect(outlinedOn('branch', { ...view, marked: false }, ['hero'])).toEqual([]);
    expect(frameHighlightedOf({ source: 'plitzi', type: 'highlighted', found: ['hero'] })).toEqual(['hero']);
    expect(frameHighlightedOf({ source: 'plitzi', type: 'highlighted', found: [1] })).toBeUndefined();
  });
});
