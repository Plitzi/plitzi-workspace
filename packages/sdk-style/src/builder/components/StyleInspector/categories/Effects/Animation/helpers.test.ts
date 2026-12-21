import { describe, expect, it } from 'vitest';

import { animationSummary, parseAnimations, serializeAnimations } from './helpers';

// A class's animations were edited in Raw style only: `animation-name: rl-bloom, rl-spin` and its lists, by hand.
describe('a class’s animations', () => {
  const longhands = {
    'animation-name': 'rl-bloom, rl-spin',
    'animation-duration': '4s, 8s',
    'animation-timing-function': 'cubic-bezier(.4, 0, .2, 1), linear',
    'animation-iteration-count': 'infinite'
  };

  it('are read off the longhands by position, a shorter list repeated as CSS repeats it', () => {
    const [bloom, spin] = parseAnimations(longhands);

    expect(bloom).toMatchObject({ name: 'rl-bloom', duration: '4s', easing: 'cubic-bezier(.4, 0, .2, 1)' });
    expect(spin).toMatchObject({ name: 'rl-spin', duration: '8s', easing: 'linear', iterations: 'infinite' });
    expect(spin.delay).toBe('0s');
  });

  it('are written back as one list per longhand, and taken away whole when none is left', () => {
    const written = serializeAnimations(parseAnimations(longhands));

    expect(written['animation-name']).toBe('rl-bloom, rl-spin');
    expect(written['animation-iteration-count']).toBe('infinite, infinite');
    expect(Object.values(serializeAnimations([]))).toEqual(Array(8).fill(undefined));
  });

  it('say what each plays, for how long and how often', () => {
    const [bloom] = parseAnimations(longhands);

    expect(animationSummary(bloom)).toBe('rl-bloom 4s ∞');
    expect(animationSummary({ ...bloom, iterations: '3' })).toBe('rl-bloom 4s ×3');
  });
});
