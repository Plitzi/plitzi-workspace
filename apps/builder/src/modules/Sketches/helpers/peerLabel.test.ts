import { describe, expect, it } from 'vitest';

import { peerLabelOf } from './peerLabel';

describe('a peer’s label on what they selected', () => {
  it('says their name where it fits, their initial where only that does, nothing on what is too small', () => {
    expect(peerLabelOf('ana', 200)).toBe('ana');
    expect(peerLabelOf('ana maría', 30)).toBe('A');
    expect(peerLabelOf('ana', 10)).toBeUndefined();
    expect(peerLabelOf('  ', 200)).toBeUndefined();
  });
});
