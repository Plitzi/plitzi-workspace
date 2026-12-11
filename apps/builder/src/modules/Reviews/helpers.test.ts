import { describe, expect, it } from 'vitest';

import { comparedUrl, lastLookedWords, outlined, reviewsInOrder, snapshotOfKey, waitsOn, withReview } from './helpers';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';

const review = (id: string, overrides: Partial<VersionReview> = {}): VersionReview => ({
  id,
  environment: 'production',
  revision: 3,
  requestedBy: { userId: 1, name: 'ana' },
  requestedAt: Number(id.replace(/\D/g, '')) || 1,
  reviewers: [{ userId: 2, name: 'bruno' }],
  verdicts: [],
  status: 'open',
  waitingFor: ['1 approval of the team'],
  ...overrides
});

describe('reviews in the builder', () => {
  it('keeps one of each, the latest asked first, and the deciding ones above the rest', () => {
    const list = withReview([review('r1'), review('r2', { status: 'approved' })], review('r1', { note: 'again' }));
    expect(list.map(each => each.id)).toEqual(['r2', 'r1']);
    expect(reviewsInOrder(list).map(each => each.id)).toEqual(['r1', 'r2']);
  });

  it('waits on a reviewer named, until they decide — never on who asked', () => {
    expect(waitsOn(review('r1'), 2)).toBe(true);
    expect(waitsOn(review('r1'), 1)).toBe(false);
    expect(
      waitsOn(review('r1', { verdicts: [{ by: { userId: 2, name: 'bruno' }, verdict: 'approved', at: 2 }] }), 2)
    ).toBe(false);
  });

  it('frames a page of a version for comparing, and reads a picked snapshot back', () => {
    expect(comparedUrl('https://shop--r3-production-1-k.plitzi.app/', '/menu')).toBe(
      'https://shop--r3-production-1-k.plitzi.app/menu?plitzi-compare=1'
    );
    expect(snapshotOfKey('staging:4')).toEqual({ environment: 'staging', revision: 4 });
    expect(snapshotOfKey('staging:x')).toBeUndefined();
  });

  it('outlines on each side what it has of the change', () => {
    const comparison = {
      elements: [
        { id: 'a', op: 'add' as const, label: 'a', rootId: 'p', rootName: 'Home' },
        { id: 'b', op: 'remove' as const, label: 'b', rootId: 'p', rootName: 'Home' },
        { id: 'c', op: 'update' as const, label: 'c', rootId: 'p', rootName: 'Home' }
      ],
      lines: [],
      styles: false,
      fromUrl: '',
      toUrl: ''
    };
    expect(outlined(comparison, 'from')).toEqual(['b', 'c']);
    expect(outlined(comparison, 'to')).toEqual(['a', 'c']);
  });

  it('says what others changed since the reader last looked', () => {
    expect(lastLookedWords({ since: null, changes: 1, by: ['bruno'] })).toBe(
      '1 change since you last looked — by bruno'
    );
    expect(lastLookedWords({ since: null, changes: 3, by: ['bruno', 'Claude'] })).toBe(
      '3 changes since you last looked — by bruno and Claude'
    );
  });
});
