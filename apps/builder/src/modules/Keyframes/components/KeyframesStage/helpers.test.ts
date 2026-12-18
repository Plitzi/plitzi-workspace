import { describe, expect, it } from 'vitest';

import { subjectAnimation } from './helpers';

describe('the stage’s square', () => {
  const base = { played: 'p', duration: 2, alternate: false };

  it('is held where the playhead stands, the last frame kept at the end', () => {
    expect(subjectAnimation({ ...base, playing: false, from: 25 })).toBe('p 2s linear -0.5s 1 normal both paused');
    expect(subjectAnimation({ ...base, playing: false, from: 100 })).toBe('p 2s linear -2s 1 normal both paused');
  });

  it('plays on from where it stood, back and forth when asked', () => {
    expect(subjectAnimation({ ...base, playing: true, from: 50, alternate: true })).toBe(
      'p 2s linear -1s infinite alternate both running'
    );
  });
});
