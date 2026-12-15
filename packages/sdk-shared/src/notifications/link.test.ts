import { describe, expect, it } from 'vitest';

import { notificationSearch } from './link';

describe('a notice’s address in the builder', () => {
  // A mention on a branch's thread opened the builder on the draft, where the thread is not.
  it('opens a branch’s thread on its branch', () => {
    expect(notificationSearch({ panel: 'comments', threadId: 't1', branch: 'spring-menu' }).toString()).toBe(
      'panel=comments&thread=t1&branch=spring-menu'
    );
  });

  it('says the draft’s by saying no branch', () => {
    expect(notificationSearch({ panel: 'reviews', reviewId: 'r1' }).toString()).toBe('panel=reviews&review=r1');
  });
});
