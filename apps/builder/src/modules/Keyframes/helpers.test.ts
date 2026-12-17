import { describe, expect, it } from 'vitest';

import { classesPlaying, framesInOrder, freshName, nameProblem, nextOffset, offsetProblem } from './helpers';

import type { Style } from '@plitzi/sdk-shared';

const platform: Style['platform'] = {
  desktop: {
    'marquee-track': {
      name: 'marquee-track',
      type: 'class',
      cache: '',
      attributes: {
        base: {
          ancestors: { stage: { variants: { playing: { default: { 'animation-name': 'rl-marquee, rl-spin' } } } } }
        }
      }
    },
    petal: {
      name: 'petal',
      type: 'class',
      cache: '',
      attributes: { base: { default: { 'animation-name': 'rl-bloom' } } }
    }
  },
  tablet: {},
  mobile: {
    petal: {
      name: 'petal',
      type: 'class',
      cache: '',
      attributes: { base: { default: { 'animation-name': 'rl-spin' } } }
    }
  }
};

// A keyframes renamed or removed stopped every class playing it, with nothing to say which.
describe('the keyframes panel', () => {
  it('finds every class that plays a keyframes, under a state, a variant, an ancestor or another breakpoint', () => {
    expect(classesPlaying(platform, 'rl-spin')).toEqual(['marquee-track', 'petal']);
    expect(classesPlaying(platform, 'rl-fall')).toEqual([]);
  });

  it('names a new one apart from those there are, and says what a name or an offset may not be', () => {
    expect(freshName(['fade-in', 'fade-in-2'])).toBe('fade-in-3');
    expect(nameProblem('1spin', [])).toContain('not starting with a digit');
    expect(nameProblem('plitzi-spin', [])).toContain('platform');
    expect(nameProblem('spin', ['spin'])).toContain('already');
    expect(nameProblem('spin', [])).toBeUndefined();
    expect(offsetProblem('halfway', [])).toContain('percentage');
    expect(offsetProblem('50%', ['50%'])).toContain('already');
  });

  it('orders the frames as they play, and adds one where there is room', () => {
    const frames = { to: {}, '50%': {}, from: {} };

    expect(framesInOrder(frames).map(([offset]) => offset)).toEqual(['from', '50%', 'to']);
    expect(nextOffset(frames)).toBe('25%');
  });
});
