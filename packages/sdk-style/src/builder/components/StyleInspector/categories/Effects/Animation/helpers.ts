import { splitByCommaOutsideParens } from '../../../cssValues';

import type { StyleCategory } from '@plitzi/sdk-shared';

/** The longhands an animation is kept in, each a list by commas — the n-th of each list is the n-th animation's. */
export const ANIMATION_KEYS = [
  'animation-name',
  'animation-duration',
  'animation-timing-function',
  'animation-delay',
  'animation-iteration-count',
  'animation-direction',
  'animation-fill-mode',
  'animation-play-state'
] as const satisfies readonly StyleCategory[];

export type AnimationKey = (typeof ANIMATION_KEYS)[number];

/** One animation of a class, its parts named. */
export type AnimationValue = {
  name: string;
  duration: string;
  easing: string;
  delay: string;
  iterations: string;
  direction: string;
  fillMode: string;
  playState: string;
};

const PART_OF: Record<AnimationKey, keyof AnimationValue> = {
  'animation-name': 'name',
  'animation-duration': 'duration',
  'animation-timing-function': 'easing',
  'animation-delay': 'delay',
  'animation-iteration-count': 'iterations',
  'animation-direction': 'direction',
  'animation-fill-mode': 'fillMode',
  'animation-play-state': 'playState'
};

/** What CSS reads a part as when its list says nothing. */
export const ANIMATION_DEFAULTS: AnimationValue = {
  name: 'none',
  duration: '0s',
  easing: 'ease',
  delay: '0s',
  iterations: '1',
  direction: 'normal',
  fillMode: 'none',
  playState: 'running'
};

/** A new animation: one second, once, keeping its last frame — the space's first keyframes, when it has one. */
export const newAnimation = (name = 'none'): AnimationValue => ({
  ...ANIMATION_DEFAULTS,
  name,
  duration: '1s',
  fillMode: 'both'
});

const listOf = (value: unknown): string[] =>
  typeof value === 'string' && value.trim() !== '' ? splitByCommaOutsideParens(value).map(part => part.trim()) : [];

/**
 * A class's animations read off its longhands: as many as `animation-name` names, each part the n-th of its list — a
 * shorter list repeated, as CSS repeats it (`animation-duration: 2s` is every animation's).
 */
export const parseAnimations = (values: Partial<Record<AnimationKey, unknown>>): AnimationValue[] => {
  const names = listOf(values['animation-name']);

  return names.map((name, index) => {
    const animation: AnimationValue = { ...ANIMATION_DEFAULTS, name };
    for (const key of ANIMATION_KEYS) {
      const list = listOf(values[key]);
      if (key !== 'animation-name' && list.length > 0) {
        animation[PART_OF[key]] = list[index % list.length];
      }
    }

    return animation;
  });
};

/** The longhands that write `animations` — every one of them undefined, to be taken away, when there are none. */
export const serializeAnimations = (animations: AnimationValue[]): Record<AnimationKey, string | undefined> => {
  const listed = (part: keyof AnimationValue): string | undefined =>
    animations.length > 0 ? animations.map(animation => animation[part]).join(', ') : undefined;

  return {
    'animation-name': listed('name'),
    'animation-duration': listed('duration'),
    'animation-timing-function': listed('easing'),
    'animation-delay': listed('delay'),
    'animation-iteration-count': listed('iterations'),
    'animation-direction': listed('direction'),
    'animation-fill-mode': listed('fillMode'),
    'animation-play-state': listed('playState')
  };
};

/** How a row names an animation: what it plays, for how long, and how often. */
export const animationSummary = ({ name, duration, iterations }: AnimationValue): string =>
  `${name} ${duration}${iterations === 'infinite' ? ' ∞' : iterations === '1' ? '' : ` ×${iterations}`}`;
