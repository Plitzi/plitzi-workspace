import { describe, expect, it } from 'vitest';

import {
  classesPlaying,
  cssPlays,
  frameAt,
  framesInOrder,
  freshName,
  markersOf,
  nameProblem,
  offsetFor,
  offsetProblem,
  playedSummary
} from './helpers';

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
    expect(nameProblem('1spin', [])).toContain('cannot start with a digit');
    expect(nameProblem('plitzi-spin', [])).toContain('reserved');
    expect(nameProblem('spin', ['spin'])).toContain('already');
    expect(nameProblem('spin', [])).toBeUndefined();
    expect(offsetProblem('halfway', [])).toContain('percentage');
    expect(offsetProblem('50%', ['50%'])).toContain('already');
  });

  it('orders the frames as they play, and adds one where there is room', () => {
    const frames = { to: {}, '50%': {}, from: {} };

    expect(framesInOrder(frames).map(([offset]) => offset)).toEqual(['from', '50%', 'to']);
  });

  it('reads what the space’s CSS plays, by name and nothing else, and says it beside the classes', () => {
    const css =
      '.a { animation: rl-spin 1s linear infinite; }\n.b { animation-name: rl-fade, rl-pop; }\n@keyframes rl-x { to { animation-timing-function: ease; } }';

    expect([cssPlays(css, 'rl-spin'), cssPlays(css, 'rl-pop'), cssPlays(css, 'ease'), cssPlays(css, 'rl-x')]).toEqual([
      true,
      true,
      false,
      false
    ]);
    expect(playedSummary(['.petal', '.leaf', 'Advanced style'])).toBe('2 classes · Advanced style');
    expect(playedSummary([])).toBe('unplayed');
  });
});

// Each frame was a whole inspector stacked under the last: the timeline marks them instead, and one is edited at a time.
describe('the keyframes timeline', () => {
  it('marks every place a frame plays, in order, a frame written for two at both', () => {
    expect(markersOf({ to: {}, '0%, 100%': {}, '40%': {}, from: {} })).toEqual([
      { offset: '0%, 100%', at: 0 },
      { offset: 'from', at: 0 },
      { offset: '40%', at: 40 },
      { offset: 'to', at: 100 },
      { offset: '0%, 100%', at: 100 }
    ]);
  });

  it('finds the frame at a position, and writes a new one there as CSS would', () => {
    const frames = { from: {}, '40%': {}, to: {} };

    expect(frameAt(frames, 40)).toBe('40%');
    expect(frameAt(frames, 41)).toBeUndefined();
    expect([offsetFor(0), offsetFor(41), offsetFor(100)]).toEqual(['from', '41%', 'to']);
  });
});
