import { describe, expect, it } from 'vitest';

import { freedBy, olderThanLatest, percentOf, standingOf, unusedOf, weightOf } from './helpers';

import type { SpaceStorage, SpaceStorageItem } from '@plitzi/sdk-shared';

const storage = (extra: Partial<SpaceStorage> = {}): SpaceStorage => ({
  used: 0,
  included: 100,
  plan: 'App',
  parts: [],
  more: null,
  closesAt: null,
  closed: false,
  ...extra
});

const version = (environment: string, revision: number, heldBy: string | null = null): SpaceStorageItem => ({
  id: `version:${environment}:${String(revision)}`,
  group: 'version',
  environment,
  label: `${environment} v${String(revision)}`,
  detail: '',
  at: revision,
  heldBy,
  place: null
});

describe('where a storage stands', () => {
  it('is said by what is most pressing', () => {
    expect(standingOf(storage())).toBe('fine');
    expect(standingOf(storage({ used: 79 }))).toBe('fine');
    expect(standingOf(storage({ used: 80 }))).toBe('nearly');
    expect(standingOf(storage({ used: 100 }))).toBe('full');
    expect(standingOf(storage({ included: 0 }))).toBe('none');
    expect(standingOf(storage({ included: 0, used: 5, closesAt: 9 }))).toBe('ending');
    expect(standingOf(storage({ included: 0, used: 5, closesAt: 9, closed: true }))).toBe('closed');
  });

  it('is never rounded up to full, and goes past it after a plan is lowered', () => {
    expect(percentOf({ used: 999, included: 1000 })).toBe(99);
    expect(percentOf({ used: 250, included: 100 })).toBe(250);
    expect(percentOf({ used: 5, included: 0 })).toBe(0);
  });
});

describe('what a selection frees', () => {
  const files = [
    { kind: 'data' as const, bytes: 10, items: ['a'] },
    { kind: 'runtime' as const, bytes: 100, items: ['a', 'b'] }
  ];

  it('is only what nothing left names, while each weighs what it uses', () => {
    expect(weightOf('a', files)).toBe(110);
    expect(freedBy(new Set(['a']), files)).toBe(10);
    expect(freedBy(new Set(['b']), files)).toBe(0);
    expect(freedBy(new Set(['a', 'b']), files)).toBe(110);
  });
});

describe('the quick selections', () => {
  it('leave the newest of each environment, and what is held, alone', () => {
    const items = [
      version('production', 1, 'Live on shop.example'),
      version('production', 2),
      version('production', 3),
      version('production', 4),
      version('staging', 1),
      version('staging', 2)
    ];

    expect(olderThanLatest(items, 2)).toEqual(['version:production:2']);
    expect(olderThanLatest(items, 1)).toEqual(['version:production:3', 'version:production:2', 'version:staging:1']);
  });

  it('take what nothing loads, never a version', () => {
    const plugin = { ...version('x', 1), id: 'plugin:old', group: 'plugin' as const, environment: null };

    expect(unusedOf([version('production', 1), plugin, { ...plugin, id: 'plugin:used', heldBy: 'In use' }])).toEqual([
      'plugin:old'
    ]);
  });
});
