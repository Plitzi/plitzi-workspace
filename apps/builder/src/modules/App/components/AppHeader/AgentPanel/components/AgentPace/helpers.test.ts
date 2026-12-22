import { describe, expect, it } from 'vitest';

import { REPLAY_PACES_MS } from '@pmodules/Collaboration/helpers/agentReplay';

import { LAST_PACE_POSITION, paceAt, paceSays, positionOf } from './helpers';

describe('the build speed slider', () => {
  it('starts at auto and goes through every pace offered, each at the position it is read back from', () => {
    expect(paceAt(0)).toBe('auto');
    expect(positionOf('auto')).toBe(0);
    REPLAY_PACES_MS.forEach((ms, index) => {
      expect(paceAt(index + 1)).toBe(ms);
      expect(positionOf(ms)).toBe(index + 1);
    });
    expect(paceAt(LAST_PACE_POSITION + 3)).toBe(REPLAY_PACES_MS.at(-1));
  });

  it('says what a pace does to a whole page', () => {
    expect(paceSays(120)).toContain('a page of a hundred takes about 12 s');
    expect(paceSays('auto')).toContain('a whole page appears in a few seconds');
  });
});
