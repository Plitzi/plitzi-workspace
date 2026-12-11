import { describe, expect, it } from 'vitest';

import { mentionsIn } from './mentions';

const ana = { userId: 1, name: 'ana' };
const anaMaria = { userId: 2, name: 'ana.maria' };
const bruno = { userId: 3, name: 'Bruno' };

describe('mentionsIn', () => {
  it('names the people a message mentions, each once, without case', () => {
    expect(mentionsIn('@ana and @BRUNO, then @ana again.', [ana, bruno])).toEqual({
      mentioned: [ana, bruno],
      unmatched: []
    });
  });

  it('matches the longest name first, and a name only where it ends', () => {
    expect(mentionsIn('@ana.maria looks', [ana, anaMaria]).mentioned).toEqual([anaMaria]);
    expect(mentionsIn('@anabel looks', [ana])).toEqual({ mentioned: [], unmatched: ['@anabel'] });
  });

  it('never reads an address as a mention, and says the words after @ that are nobody', () => {
    expect(mentionsIn('write to ana@example.com', [ana])).toEqual({ mentioned: [], unmatched: [] });
    expect(mentionsIn('ask @carla or @carla', [ana])).toEqual({ mentioned: [], unmatched: ['@carla'] });
  });

  it('ends a name at the punctuation after it', () => {
    expect(mentionsIn('(@ana)', [ana]).mentioned).toEqual([ana]);
    expect(mentionsIn('thanks @ana.', [ana])).toEqual({ mentioned: [ana], unmatched: [] });
  });
});
