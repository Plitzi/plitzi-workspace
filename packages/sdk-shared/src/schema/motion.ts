import { isRecord } from '../helpers/isRecord';

/**
 * An element's declared motion — how it arrives, when, and whether it keeps moving — which the SDK's own stylesheet
 * plays (`_motion.scss`). Every preset moves only `opacity` and `transform`, which the compositor animates without
 * laying the page out again, and every one is stilled for a visitor who asked for less motion: the motion good
 * practices, kept by construction rather than by the author.
 *
 * The one description the authoring package, the builder's Motion tab, the MCP and the validator all read; the
 * stylesheet mirrors its presets and frames, and a test in `apps/sdk` holds the two together.
 */
export const MOTION_ENTERS = [
  'fade',
  'fade-up',
  'fade-down',
  'slide-left',
  'slide-right',
  'slide-up',
  'scale',
  'zoom-in',
  'zoom-out',
  'pop',
  'bounce-in',
  'tilt',
  'spin-in'
] as const;

export type MotionEnter = (typeof MOTION_ENTERS)[number];

/**
 * When an arrival plays: as the page loads (`load`); once, as the element first comes into view, and then it stays
 * (`view`); or with the scroll itself, at the reader's pace — played backwards when the reader scrolls back up past it
 * (`scroll`).
 */
export const MOTION_TRIGGERS = ['load', 'view', 'scroll'] as const;

export type MotionTrigger = (typeof MOTION_TRIGGERS)[number];

/**
 * A motion that repeats: a gentle rise and fall, a breath, a turn, a sway — a bounce, a wobble, a small orbit, a
 * heartbeat, a drift. Held until the page is live.
 */
export const MOTION_LOOPS = [
  'float',
  'pulse',
  'spin',
  'sway',
  'bounce',
  'wobble',
  'orbit',
  'heartbeat',
  'drift'
] as const;

export type MotionLoop = (typeof MOTION_LOOPS)[number];

export interface ElementMotion {
  /** How it arrives. */
  enter?: MotionEnter;
  /** When it arrives: `load` (the default), `view` (once, as it comes into view) or `scroll` (with the scroll). */
  on?: MotionTrigger;
  /** How long it takes to arrive, in ms (600 by default). Ignored under `scroll`, which follows the scroll. */
  duration?: number;
  /** How long it waits before it does, in ms. */
  delay?: number;
  /**
   * Its CHILDREN arrive one after another, this many ms apart — a grid of cards, a list's rows — rather than the
   * element itself. Up to the first 24; the rest arrive with the 24th.
   */
  stagger?: number;
  /** Keeps moving after it arrived. */
  loop?: MotionLoop;
  /**
   * The curve it arrives along, as CSS says one — `ease-in-out`, `cubic-bezier(0.4, 0, 0.2, 1)`, `steps(4)` — for a
   * copy whose arrivals must be the original's (`MOTION_ENTER_EASING` when left out).
   */
  easing?: string;
  /**
   * How far it travels to arrive, in px, for an arrival that travels (`MOTION_ENTER_TRAVEL`): `fade-up` rises 24 px
   * unless this says 20.
   */
  distance?: number;
}

/** How long an arrival takes when it does not say, and the curve every arrival follows: quick out, gentle in. */
export const MOTION_DEFAULT_DURATION = 600;

export const MOTION_ENTER_EASING = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

/** The curves CSS names: `easing` is one, or a `cubic-bezier(…)`, or `steps(…)`. */
export const MOTION_EASING_KEYWORDS = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'] as const;

const NUMBER = '-?(?:\\d+\\.?\\d*|\\.\\d+)';
const CUBIC_BEZIER = new RegExp(
  `^cubic-bezier\\(\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*\\)$`
);
const STEPS = /^steps\(\s*[1-9]\d*\s*(?:,\s*(?:jump-start|jump-end|jump-none|jump-both|start|end)\s*)?\)$/;

/** Whether `value` is a curve an arrival can follow: a keyword, a `cubic-bezier` whose x values are 0 to 1, `steps`. */
export const isMotionEasing = (value: unknown): value is string => {
  if (typeof value !== 'string') {
    return false;
  }

  const curve = value.trim();
  if ((MOTION_EASING_KEYWORDS as readonly string[]).includes(curve) || STEPS.test(curve)) {
    return true;
  }

  const bezier = CUBIC_BEZIER.exec(curve);

  return bezier !== null && [bezier[1], bezier[3]].every(x => Number(x) >= 0 && Number(x) <= 1);
};

/**
 * How far each arrival that travels goes, in px — what `distance` replaces. An arrival that grows, zooms or only fades
 * travels nowhere, and takes no distance.
 */
export const MOTION_ENTER_TRAVEL: Partial<Record<MotionEnter, number>> = {
  'fade-up': 24,
  'fade-down': 24,
  'slide-left': 32,
  'slide-right': 32,
  'slide-up': 72,
  'bounce-in': 64,
  tilt: 32
};

/** The farthest an arrival may travel: past it, it is a page that jumps, not one that arrives. */
export const MOTION_MAX_DISTANCE = 400;

/** What a `distance` scales a preset's travel by: the custom property its frames multiply every length by. */
export const MOTION_TRAVEL_PROPERTY = '--plitzi-motion-travel';

/** A frame's `translate` as the stylesheet plays it: each length scaled by the element's `distance`, if it says one. */
export const travelled = (translate: string): string =>
  translate
    .split(/\s+/)
    .map(length => (length === '0' ? length : `calc(var(${MOTION_TRAVEL_PROPERTY}, 1) * ${length})`))
    .join(' ');

/**
 * One frame of an arrival, `at` a percentage of its duration. It moves the individual `translate`, `scale` and `rotate`
 * properties — never `transform` — so it composes with a `transform` the element has of its own and with a loop.
 */
export interface MotionEnterFrame {
  at: number;
  opacity?: number;
  translate?: string;
  scale?: string;
  rotate?: string;
}

/**
 * Each arrival's frames, from where it starts (`at: 0`) through any it passes on the way — an overshoot, a bounce. It
 * always ends where the element is, which is why no frame says so.
 */
export const MOTION_ENTER_FRAMES: Record<MotionEnter, MotionEnterFrame[]> = {
  fade: [{ at: 0, opacity: 0 }],
  'fade-up': [{ at: 0, opacity: 0, translate: '0 24px' }],
  'fade-down': [{ at: 0, opacity: 0, translate: '0 -24px' }],
  'slide-left': [{ at: 0, opacity: 0, translate: '32px 0' }],
  'slide-right': [{ at: 0, opacity: 0, translate: '-32px 0' }],
  'slide-up': [{ at: 0, opacity: 0, translate: '0 72px' }],
  scale: [{ at: 0, opacity: 0, scale: '0.94' }],
  'zoom-in': [{ at: 0, opacity: 0, scale: '0.6' }],
  'zoom-out': [{ at: 0, opacity: 0, scale: '1.25' }],
  pop: [
    { at: 0, opacity: 0, scale: '0.5' },
    { at: 55, opacity: 1, scale: '1.08' },
    { at: 78, scale: '0.97' }
  ],
  'bounce-in': [
    { at: 0, opacity: 0, translate: '0 -64px' },
    { at: 55, opacity: 1, translate: '0 10px' },
    { at: 75, translate: '0 -5px' },
    { at: 90, translate: '0 2px' }
  ],
  tilt: [{ at: 0, opacity: 0, translate: '0 32px', rotate: '-6deg' }],
  'spin-in': [{ at: 0, opacity: 0, scale: '0.4', rotate: '-180deg' }]
};

/** Where each arrival starts from — its first frame. */
// `Object.fromEntries` answers a record of strings; the entries are one per name of MOTION_ENTERS, so it is whole.
export const MOTION_ENTER_FROM = Object.fromEntries(
  MOTION_ENTERS.map(name => {
    const [{ at: _at, ...from }] = MOTION_ENTER_FRAMES[name];

    return [name, from];
  })
) as Record<MotionEnter, Omit<MotionEnterFrame, 'at'>>;

/** One frame of a loop: its `transform` at a percentage of its period. A frame no loop names is the element at rest. */
export interface MotionLoopFrame {
  at: number;
  transform: string;
}

/** A point on a circle of `radius` px, `turn` of the way round from the top — the frames `orbit` goes through. */
const onCircle = (radius: number, turn: number): string => {
  const angle = turn * 2 * Math.PI;
  const x = Math.round(Math.sin(angle) * radius * 10) / 10;
  const y = Math.round(-Math.cos(angle) * radius * 10) / 10;

  return `translate(${String(x)}px, ${String(y)}px)`;
};

/**
 * Each loop's frames, its period and its curve. A loop that swings starts and ends at rest; one that keeps turning
 * (`spin`) ends a full turn on, which is the same place.
 */
export const MOTION_LOOP_FRAMES: Record<MotionLoop, { frames: MotionLoopFrame[]; periodMs: number; easing: string }> = {
  float: { frames: [{ at: 50, transform: 'translateY(-8px)' }], periodMs: 6000, easing: 'ease-in-out' },
  pulse: { frames: [{ at: 50, transform: 'scale(1.04)' }], periodMs: 3000, easing: 'ease-in-out' },
  spin: { frames: [{ at: 100, transform: 'rotate(360deg)' }], periodMs: 12_000, easing: 'linear' },
  sway: { frames: [{ at: 50, transform: 'rotate(2deg)' }], periodMs: 5000, easing: 'ease-in-out' },
  bounce: {
    frames: [
      { at: 0, transform: 'translateY(0) scale(1.03, 0.97)' },
      { at: 45, transform: 'translateY(-14px) scale(0.98, 1.02)' },
      { at: 55, transform: 'translateY(-14px) scale(0.98, 1.02)' },
      { at: 100, transform: 'translateY(0) scale(1.03, 0.97)' }
    ],
    periodMs: 1400,
    easing: 'ease-in-out'
  },
  wobble: {
    frames: [
      { at: 25, transform: 'rotate(-5deg)' },
      { at: 75, transform: 'rotate(5deg)' }
    ],
    periodMs: 2400,
    easing: 'ease-in-out'
  },
  orbit: {
    frames: Array.from({ length: 9 }, (_, step) => ({ at: (step * 100) / 8, transform: onCircle(6, step / 8) })),
    periodMs: 8000,
    easing: 'linear'
  },
  heartbeat: {
    frames: [
      { at: 14, transform: 'scale(1.1)' },
      { at: 28, transform: 'scale(1)' },
      { at: 42, transform: 'scale(1.07)' },
      { at: 70, transform: 'scale(1)' }
    ],
    periodMs: 1600,
    easing: 'ease-in-out'
  },
  drift: { frames: [{ at: 50, transform: 'translateX(12px)' }], periodMs: 7000, easing: 'ease-in-out' }
};

/** The longest a duration, a delay or a stagger may be: past it, a page is waiting on its decoration. */
export const MOTION_MAX_MS = 10_000;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value);

const KEYS = new Set(['enter', 'on', 'duration', 'delay', 'stagger', 'loop', 'easing', 'distance']);

/** What is wrong with a value given as an element's `motion`, one sentence each — empty when it is one. */
export const motionProblems = (value: unknown): string[] => {
  if (!isRecord(value)) {
    return ['motion is an object: `{ enter: "fade-up", on: "view" }`'];
  }

  const problems: string[] = [];
  for (const key of Object.keys(value)) {
    if (!KEYS.has(key)) {
      problems.push(`motion has no "${key}" — it takes enter, on, duration, delay, stagger, loop, easing and distance`);
    }
  }

  if (value.enter !== undefined && !isOneOf(MOTION_ENTERS, value.enter)) {
    problems.push(`motion.enter is one of ${MOTION_ENTERS.join(', ')}`);
  }

  if (value.on !== undefined && !isOneOf(MOTION_TRIGGERS, value.on)) {
    problems.push(`motion.on is ${MOTION_TRIGGERS.slice(0, -1).join(', ')} or ${String(MOTION_TRIGGERS.at(-1))}`);
  }

  if (value.loop !== undefined && !isOneOf(MOTION_LOOPS, value.loop)) {
    problems.push(`motion.loop is one of ${MOTION_LOOPS.join(', ')}`);
  }

  for (const key of ['duration', 'delay', 'stagger'] as const) {
    const ms = value[key];
    if (ms !== undefined && (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0 || ms > MOTION_MAX_MS)) {
      problems.push(`motion.${key} is a number of ms from 0 to ${String(MOTION_MAX_MS)}`);
    }
  }

  if (value.easing !== undefined && !isMotionEasing(value.easing)) {
    problems.push(
      `motion.easing is a curve CSS names: ${MOTION_EASING_KEYWORDS.join(', ')}, cubic-bezier(x1, y1, x2, y2) with x from 0 to 1, or steps(n)`
    );
  }

  if (value.distance !== undefined) {
    const enter = isOneOf(MOTION_ENTERS, value.enter) ? value.enter : undefined;
    const travels = Object.keys(MOTION_ENTER_TRAVEL).join(', ');
    if (
      typeof value.distance !== 'number' ||
      !Number.isFinite(value.distance) ||
      value.distance < 0 ||
      value.distance > MOTION_MAX_DISTANCE
    ) {
      problems.push(`motion.distance is how far it travels, a number of px from 0 to ${String(MOTION_MAX_DISTANCE)}`);
    } else if (enter === undefined || MOTION_ENTER_TRAVEL[enter] === undefined) {
      problems.push(
        `motion.distance is how far an arrival travels — ${travels} do; ${enter ?? 'an element with no enter'} does not`
      );
    }
  }

  if (value.easing !== undefined && value.enter === undefined) {
    problems.push('motion.easing is the curve of its `enter`: give it one');
  }

  if (value.enter === undefined && value.loop === undefined) {
    problems.push('motion says nothing to play: give it an `enter`, a `loop`, or both');
  }

  if (value.stagger !== undefined && value.enter === undefined) {
    problems.push('motion.stagger staggers the children’s `enter`: give it one');
  }

  return problems;
};

export const isMotion = (value: unknown): value is ElementMotion => motionProblems(value).length === 0;

/**
 * What an element with `motion` carries in the DOM: the presets as `data-motion-*` — what the stylesheet animates by —
 * and its timings as custom properties. Nothing at all for an element with none, so its markup stays as it was.
 */
export const motionAttributes = (
  motion: ElementMotion | undefined
): { attributes: Record<string, string>; style: Record<string, string> } => {
  if (!motion) {
    return { attributes: {}, style: {} };
  }

  const attributes: Record<string, string> = {};
  const style: Record<string, string> = {};
  if (motion.enter) {
    attributes[motion.stagger === undefined ? 'data-motion-enter' : 'data-motion-stagger'] = motion.enter;
    attributes['data-motion-on'] = motion.on ?? 'load';
  }

  if (motion.loop) {
    attributes['data-motion-loop'] = motion.loop;
  }

  if (motion.duration !== undefined) {
    style['--plitzi-motion-duration'] = `${String(motion.duration)}ms`;
  }

  if (motion.delay !== undefined) {
    style['--plitzi-motion-delay'] = `${String(motion.delay)}ms`;
  }

  if (motion.stagger !== undefined) {
    style['--plitzi-motion-stagger'] = `${String(motion.stagger)}ms`;
  }

  if (motion.easing !== undefined) {
    style['--plitzi-motion-easing'] = motion.easing.trim();
  }

  const travel = motion.enter ? MOTION_ENTER_TRAVEL[motion.enter] : undefined;
  if (motion.distance !== undefined && travel !== undefined) {
    style[MOTION_TRAVEL_PROPERTY] = String(Math.round((motion.distance / travel) * 10_000) / 10_000);
  }

  return { attributes, style };
};

/** Every element the SDK's stylesheet moves: an arrival, a staggered child, a loop. */
export const MOVING_SELECTOR = '[data-motion-enter], [data-motion-stagger] > *, [data-motion-loop]';

/**
 * The builder's canvas, held still: what is being edited is shown as it ends up, rather than arriving again on every
 * change. `MOTION_PLAY_CSS` is the canvas playing — loops included, which a page holds until it is live and an editor
 * never is.
 */
export const MOTION_STILL_CSS = `${MOVING_SELECTOR} { animation: none !important; }`;

/** The attribute an arrival waiting to be seen (`on: 'view'`) gets once it has been, and then keeps (`revealOnView`). */
export const MOTION_SEEN_ATTRIBUTE = 'data-motion-seen';

/** Every element whose arrival waits to be seen: what `revealOnView` watches. */
export const MOTION_VIEW_SELECTOR = '[data-motion-on="view"]';

/** The elements an arrival waiting to be seen moves: the element itself, or a staggered one's children. */
const VIEW_ARRIVALS = '[data-motion-on="view"][data-motion-enter], [data-motion-on="view"][data-motion-stagger] > *';

/**
 * Every arrival waiting to be seen, played as if it had been: a surface with nobody scrolling it and no SDK root to
 * watch it — a preview of an element, a thumbnail — would hold it at its start, unseen.
 */
export const MOTION_SEEN_CSS = `${VIEW_ARRIVALS} { animation-play-state: running, running !important; }`;

export const MOTION_PLAY_CSS = [
  '[data-motion-loop] { animation-play-state: running, running !important; }',
  // On a canvas being edited the element is usually in view already: an arrival waiting to be seen plays at once, and
  // one tied to the scroll is played by the clock — scroll-driven, it would sit finished and Play would show nothing.
  MOTION_SEEN_CSS,
  '[data-motion-on="scroll"][data-motion-enter], [data-motion-on="scroll"][data-motion-stagger] > * { animation-timeline: auto, auto !important; }'
].join('\n');

/**
 * Whether an animation is part of the page's motion — what replaying it restarts (the builder's Play, the dev tools'
 * Replay): the declared motion's (`plitzi-motion-*`) and every CSS animation the space's styles play, its own keyframes
 * included — an animation is motion as much as an arrival is. A transition is not: it follows a change of state (a
 * hover, a class), never the page's arrival, and played again it would move from a state nobody is in.
 */
export const isMotionAnimation = (animation: object): boolean =>
  'animationName' in animation && typeof animation.animationName === 'string' && animation.animationName !== '';
