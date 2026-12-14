import { describe, expect, it } from 'vitest';

import { liveMoments, momentAge, readMoment } from './moments';

describe('a moment', () => {
  it('is read off what someone sent only as what it is', () => {
    expect(readMoment({ action: 'laser', x: 10, y: 20 })).toEqual({ kind: 'laser', x: 10, y: 20 });
    expect(readMoment({ action: 'say', x: 1, y: 2, text: '  Look here  ' })).toMatchObject({ text: 'Look here' });
    expect(readMoment({ action: 'say', x: 1, y: 2, text: '   ' })).toBeUndefined();
    expect(readMoment({ action: 'react', x: 1, y: 2, emoji: '🎉' })).toMatchObject({ kind: 'react', text: '🎉' });
    expect(readMoment({ action: 'react', x: 1, y: 2, emoji: '<img>' })).toBeUndefined();
    expect(readMoment({ action: 'laser', x: Number.NaN, y: 2 })).toBeUndefined();
  });

  it('fades through its life and is gone after it', () => {
    const laser = { id: 'a', instanceId: 'me', kind: 'laser' as const, x: 0, y: 0, at: 1000 };

    expect(momentAge(laser, 1450)).toBeCloseTo(0.5);
    expect(liveMoments([laser], 1899)).toHaveLength(1);
    expect(liveMoments([laser], 1900)).toHaveLength(0);
  });
});
