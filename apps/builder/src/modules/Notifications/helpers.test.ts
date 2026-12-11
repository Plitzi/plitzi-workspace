import { describe, expect, it } from 'vitest';

import { agoShort, otherSpaceUrl } from './helpers';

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

  it('says how long ago, short', () => {
    expect(agoShort(0, 5 * 60_000)).toBe('5 min');
    expect(agoShort(0, 3 * 3600_000)).toBe('3 h');
    expect(agoShort(0, 2 * 86_400_000)).toBe('2 d');
  });
});
