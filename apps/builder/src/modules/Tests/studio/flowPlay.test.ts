import { describe, expect, it } from 'vitest';

import { playedOf } from './flowPlay';

const step = { said: 'expect-text count 1', ok: true, ms: 10 };
const missed = { ...step, ok: false, read: 'it reads "0"' };

describe('how a test went, wherever it was played', () => {
  // A run on the server left every row of the list as if nothing had been played.
  it('says it was the server, and which step failed', () => {
    const result = {
      id: 'a',
      title: 'A',
      ok: false,
      ms: 20,
      steps: [step, missed, { ...step, ok: false, notRun: true as const }]
    };

    expect(playedOf(result, 'server')).toEqual({
      state: { state: 'failed', read: 'it reads "0"', at: 1, on: 'server' },
      plays: [{ state: 'passed', ms: 10 }, { state: 'failed', read: 'it reads "0"' }, { state: 'notRun' }],
      outcome: { ok: false, said: 'Failed at step 2 on the server.' }
    });
  });

  it('says why one that could not start did not', () => {
    const played = playedOf({ id: 'a', title: 'A', ok: false, ms: 0, steps: [], problem: 'no page answers /x' });

    expect(played.state).toEqual({ state: 'failed', read: 'no page answers /x' });
    expect(played.outcome.said).toBe('no page answers /x');
  });
});
