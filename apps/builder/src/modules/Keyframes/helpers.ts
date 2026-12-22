import { isFrameSelector, isKeyframesName, SDK_KEYFRAMES_PREFIX } from '@plitzi/sdk-shared/style';

import type { DisplayMode, Style } from '@plitzi/sdk-shared';
import type { KeyframesFrames } from '@plitzi/sdk-shared/style';

/** Every name an `animation-name` holds anywhere under a style block: its states, variants, ancestors and slots. */
const playedIn = (value: unknown, found: Set<string>): void => {
  if (typeof value !== 'object' || value === null) {
    return;
  }

  for (const [key, inner] of Object.entries(value)) {
    if (key === 'animation-name' && typeof inner === 'string') {
      inner.split(',').forEach(name => found.add(name.trim()));
    } else {
      playedIn(inner, found);
    }
  }
};

/**
 * The classes, element styles and id rules that play a keyframes by name, at any breakpoint, sorted: what stops
 * animating once it is renamed or removed.
 */
export const classesPlaying = (platform: Style['platform'], name: string): string[] => {
  const playing = new Set<string>();
  for (const displayMode of Object.keys(platform) as DisplayMode[]) {
    for (const item of Object.values(platform[displayMode])) {
      const found = new Set<string>();
      playedIn(item.attributes, found);
      if (found.has(name)) {
        playing.add(item.name);
      }
    }
  }

  return [...playing].sort();
};

const CSS_ANIMATION = /(?:^|[\s;{])(?:-webkit-)?animation(-name)?\s*:\s*([^;}]*)/g;

/** Whether the space's CSS plays a keyframes by name: in an `animation` or an `animation-name` of any rule of it. */
export const cssPlays = (css: string, name: string): boolean =>
  Array.from(css.matchAll(CSS_ANIMATION)).some(([, longhand, value]) =>
    (longhand ? value.split(',') : value.split(/[\s,]+/)).some(word => word.trim() === name)
  );

/** Where the space's CSS is edited, as a player of a keyframes is named beside its classes. */
export const ADVANCED_STYLE = 'Advanced style';

/**
 * What plays a keyframes by name — its classes (`.petal`) and the space's CSS (`Advanced style`) —: what stops
 * animating once it is renamed or removed.
 */
export const playersOf = (platform: Style['platform'], css: string, name: string): string[] => [
  ...classesPlaying(platform, name).map(each => `.${each}`),
  ...(cssPlays(css, name) ? [ADVANCED_STYLE] : [])
];

/** What plays it, in a row's few words: `unplayed`, `2 classes`, `Advanced style`, `1 class · Advanced style`. */
export const playedSummary = (players: readonly string[]): string => {
  const classes = players.filter(player => player !== ADVANCED_STYLE).length;
  const parts = [
    ...(classes > 0 ? [`${String(classes)} class${classes === 1 ? '' : 'es'}`] : []),
    ...(players.includes(ADVANCED_STYLE) ? [ADVANCED_STYLE] : [])
  ];

  return parts.length > 0 ? parts.join(' · ') : 'unplayed';
};

/** A name no keyframes of the space has yet: `fade-in`, then `fade-in-2`… */
export const freshName = (taken: readonly string[], base = 'fade-in'): string => {
  let name = base;
  for (let count = 2; taken.includes(name); count++) {
    name = `${base}-${String(count)}`;
  }

  return name;
};

/** What a new keyframes starts as: a fade in, two frames — the shape most begin from. */
export const NEW_FRAMES: KeyframesFrames = { from: { opacity: '0' }, to: { opacity: '1' } };

/** What is wrong with a name for a keyframes, in words — none when CSS and the space take it. */
export const nameProblem = (name: string, taken: readonly string[]): string | undefined => {
  if (!isKeyframesName(name)) {
    return 'Use letters, digits, - and _. It cannot start with a digit or be a word reserved by CSS (none, initial…).';
  }

  if (name.startsWith(SDK_KEYFRAMES_PREFIX)) {
    return `Names starting with ${SDK_KEYFRAMES_PREFIX} are reserved for Plitzi.`;
  }

  return taken.includes(name) ? 'The space already has keyframes with that name.' : undefined;
};

/** What is wrong with a frame's offset — none for `from`, `to`, a percentage up to 100% or several of them. */
export const offsetProblem = (offset: string, taken: readonly string[]): string | undefined => {
  if (!isFrameSelector(offset)) {
    return 'Write from, to or a percentage up to 100%. Separate several with commas (0%, 100%).';
  }

  return taken.includes(offset) ? 'There is already a frame at that position.' : undefined;
};

/** Where each selector of a frame plays, as a percentage: `from` is 0, `to` 100, and `0%, 100%` both. */
export const positionsOf = (offset: string): number[] =>
  offset.split(',').map(selector => {
    const at = selector.trim();

    return at === 'from' ? 0 : at === 'to' ? 100 : Number.parseFloat(at);
  });

const positionOf = (offset: string): number => positionsOf(offset)[0] ?? 0;

/** A frame on the timeline: the frame it is (its offset as written) and one place it plays. */
export type FrameMarkerAt = { offset: string; at: number };

/** Every place a frame plays, in order: a frame written for two (`0%, 100%`) is marked at both. */
export const markersOf = (frames: KeyframesFrames): FrameMarkerAt[] =>
  Object.keys(frames)
    .flatMap(offset => positionsOf(offset).map(at => ({ offset, at })))
    .sort((a, b) => a.at - b.at);

/** The frame that plays at a position, if one does — what adding a frame there would collide with. */
export const frameAt = (frames: KeyframesFrames, at: number): string | undefined =>
  markersOf(frames).find(marker => marker.at === at)?.offset;

/** A frame's offset written for a position on the timeline: `from` and `to` at the ends, a percentage between. */
export const offsetFor = (at: number): string => (at <= 0 ? 'from' : at >= 100 ? 'to' : `${String(at)}%`);

/** How long a preview plays its keyframes once, in seconds: a choice of the stage, never the space's. */
export const PREVIEW_DURATIONS = [0.5, 1, 2, 4] as const;

/** The frames in the order they play: by their first offset. */
export const framesInOrder = (frames: KeyframesFrames): [string, KeyframesFrames[string]][] =>
  Object.entries(frames).sort(([a], [b]) => positionOf(a) - positionOf(b));
