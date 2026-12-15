import { describe, expect, it } from 'vitest';

import {
  comparedUrl,
  lastLookedWords,
  outlined,
  policyOf,
  policyWords,
  reviewsInOrder,
  snapshotKey,
  snapshotOfKey,
  versionTitle,
  waitsOn,
  reviewRead,
  withReview
} from './helpers';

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

  // GraphQL answers a snapshot's review with `branch: null`, which read as a branch titled "Branch null".
  it('reads a snapshot’s review as no branch’s, and a branch’s as its own', () => {
    const snapshot = { ...review('r1'), branch: null } as unknown as VersionReview;

    expect('branch' in reviewRead(snapshot)).toBe(false);
    expect(reviewRead(review('r2', { environment: 'main', branch: 'faq' })).branch).toBe('faq');
    expect(withReview([], snapshot)[0]).not.toHaveProperty('branch');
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

  // A branch's review was said as a revision of the draft, its option gone from the picker, once the review carried
  // its branch apart.
  it('names a branch’s version as the branch, and picks it back with its branch apart', () => {
    const version = { environment: 'main', branch: 'menu', revision: 4 };

    expect(versionTitle(version)).toBe('Branch menu at change 4');
    expect(snapshotKey(version)).toBe('main/menu:4');
    expect(snapshotOfKey(snapshotKey(version))).toEqual(version);
    expect(snapshotOfKey(snapshotKey({ environment: 'production', revision: 12 }))).toEqual({
      environment: 'production',
      revision: 12
    });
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

describe('what publishing takes', () => {
  it('reads an environment none was set for as publishing straight away', () => {
    expect(policyOf([{ environment: 'staging', approvals: 1, client: false }], 'production')).toEqual({
      environment: 'production',
      approvals: 0,
      client: false
    });
  });

  it('says each policy in a sentence', () => {
    expect(policyWords({ approvals: 0, client: false })).toBe('Publishes straight away');
    expect(policyWords({ approvals: 0, client: true })).toBe('Needs the client’s approval');
    expect(policyWords({ approvals: 1, client: false })).toBe('Needs 1 approval from the team');
    expect(policyWords({ approvals: 2, client: true })).toBe('Needs 2 approvals from the team and the client’s');
  });
});
