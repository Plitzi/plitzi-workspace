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
    return 'Letters, digits, - and _, not starting with a digit, and not a word CSS keeps (none, initial…).';
  }

  if (name.startsWith(SDK_KEYFRAMES_PREFIX)) {
    return `Names starting with ${SDK_KEYFRAMES_PREFIX} are the platform's own.`;
  }

  return taken.includes(name) ? 'The space has keyframes by that name already.' : undefined;
};

/** What is wrong with a frame's offset — none for `from`, `to`, a percentage up to 100% or several of them. */
export const offsetProblem = (offset: string, taken: readonly string[]): string | undefined => {
  if (!isFrameSelector(offset)) {
    return 'from, to or a percentage up to 100% — several by commas (0%, 100%).';
  }

  return taken.includes(offset) ? 'There is a frame at that offset already.' : undefined;
};

const positionOf = (offset: string): number => {
  const first = offset.split(',')[0]?.trim() ?? '';

  return first === 'from' ? 0 : first === 'to' ? 100 : Number.parseFloat(first);
};

/** The frames in the order they play: by their first offset. */
export const framesInOrder = (frames: KeyframesFrames): [string, KeyframesFrames[string]][] =>
  Object.entries(frames).sort(([a], [b]) => positionOf(a) - positionOf(b));

/** Where a frame added goes: halfway, else the first free quarter or tenth. */
export const nextOffset = (frames: KeyframesFrames): string =>
  ['50%', '25%', '75%', '10%', '90%', '40%', '60%'].find(offset => !Object.hasOwn(frames, offset)) ?? '33%';
