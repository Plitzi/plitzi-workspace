import { describe, expect, it } from 'vitest';

import {
  branchPageUrl,
  compareAddressOf,
  compareAsked,
  comparedPath,
  FOLLOW_MS,
  frameScrollOf,
  levelStep,
  scaleToFit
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
    expect(frameScrollOf({ source: 'plitzi', type: 'scroll', top: 120, path: '/a' })).toEqual({ top: 120, path: '/a' });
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
});
