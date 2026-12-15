import { describe, expect, it } from 'vitest';

import { agoShort, countOf, durationWords, elsewhereUrl, withNewestPage, otherSpaceUrl, unreadAbout } from './helpers';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

const item = (overrides: Partial<InboxItem> = {}): InboxItem => ({
  id: 'n1',
  spaceId: 12,
  spaceName: 'Shop',
  kind: 'mention',
  title: '@ana mentioned you',
  link: { panel: 'comments', threadId: 't1' },
  at: 0,
  read: false,
  ...overrides
});

describe('the inbox in the builder', () => {
  it('opens an item of another space at that space’s builder, on what it is about', () => {
    expect(otherSpaceUrl('/spaces/7/update', item())).toBe('/spaces/12/update?panel=comments&thread=t1');
    expect(otherSpaceUrl('/spaces/7/update', item({ link: { panel: 'reviews', reviewId: 'r9' } }))).toBe(
      '/spaces/12/update?panel=reviews&review=r9'
    );
    expect(otherSpaceUrl('/builder', item())).toBeUndefined();
  });

  // A mention on a branch's thread opened the draft's comments, where the thread is not.
  it('opens an item of another space on its branch, and one of this space elsewhere than here on its place', () => {
    const onBranch = item({ link: { panel: 'comments', threadId: 't1', branch: 'menu' } });

    expect(otherSpaceUrl('/spaces/7/update', onBranch)).toBe('/spaces/12/update?panel=comments&thread=t1&branch=menu');
    expect(elsewhereUrl('https://x.test/spaces/12/update?panel=history', onBranch, undefined)).toBe(
      'https://x.test/spaces/12/update?panel=comments&thread=t1&branch=menu'
    );
    expect(elsewhereUrl('https://x.test/spaces/12/update?branch=menu', item(), 'menu')).toBe(
      'https://x.test/spaces/12/update?panel=comments&thread=t1'
    );
    expect(elsewhereUrl('https://x.test/spaces/12/update', onBranch, 'menu')).toBeUndefined();
    expect(elsewhereUrl('https://x.test/spaces/12/update', item(), undefined)).toBeUndefined();
  });

  it('says how long ago, short', () => {
    expect(agoShort(0, 5 * 60_000)).toBe('5 min');
    expect(agoShort(0, 3 * 3600_000)).toBe('3 h');
    expect(agoShort(0, 2 * 86_400_000)).toBe('2 d');
  });
});

describe('unreadAbout', () => {
  const item = (id: string, link: InboxItem['link'], read = false, spaceId = 49): InboxItem => ({
    id,
    spaceId,
    spaceName: 'Shop',
    kind: 'mention',
    title: 'x',
    link,
    at: 1,
    read
  });

  it('names the unread notices of this space about the thread or review opened, never the rest', () => {
    const items = [
      item('a', { panel: 'comments', threadId: 't1' }),
      item('b', { panel: 'comments', threadId: 't1' }, true),
      item('c', { panel: 'comments', threadId: 't2' }),
      item('d', { panel: 'comments', threadId: 't1' }, false, 50),
      item('e', { panel: 'reviews', reviewId: 'r1' }),
      item('f', { panel: 'activity' })
    ];

    expect(unreadAbout(items, 49, { threadIds: ['t1'] })).toEqual(['a']);
    expect(unreadAbout(items, 49, { threadIds: ['t1', 't2'] })).toEqual(['a', 'c']);
    expect(unreadAbout(items, 49, { reviewId: 'r1' })).toEqual(['e']);
    expect(unreadAbout(items, 49, {})).toEqual([]);
  });
});

describe('durationWords', () => {
  it('says a duration in the unit it is read in, never `0 h` for minutes', () => {
    expect(durationWords(0.005)).toBe('under a minute');
    expect(durationWords(0.1)).toBe('6 min');
    expect(durationWords(59 / 60)).toBe('59 min');
    expect(durationWords(1)).toBe('1 h');
    expect(durationWords(3 + 20 / 60)).toBe('3 h 20 min');
    expect(durationWords(60)).toBe('2.5 d');
  });
});

describe('countOf', () => {
  it('says a count with its noun, one or many', () => {
    expect(countOf(1, 'thread')).toBe('1 thread');
    expect(countOf(3, 'version')).toBe('3 versions');
    expect(countOf(0, 'thread')).toBe('0 threads');
  });
});

describe('withNewestPage', () => {
  const at = (id: string, when: number): InboxItem => ({ ...item({ id }), at: when });

  it('puts the newest page as it is now before the older items loaded past it', () => {
    const loaded = [at('c', 30), at('b', 20), at('a', 10)];
    const page = [at('d', 40), at('c', 30)];

    expect(withNewestPage(loaded, page).map(each => each.id)).toEqual(['d', 'c', 'b', 'a']);
    expect(withNewestPage(loaded, []).map(each => each.id)).toEqual([]);
  });
});
