/** What a moment is: the laser where someone points, words they said at their cursor, a reaction. */
export type SketchMomentKind = 'laser' | 'say' | 'react';

/** A moment on the sketch: where (the sketch's coordinates), who, when, and what was said or felt. */
export type SketchMoment = {
  id: string;
  instanceId: string;
  kind: SketchMomentKind;
  x: number;
  y: number;
  /** Words said, or the reaction's emoji. */
  text?: string;
  at: number;
};

/** How long each kind stays, in milliseconds: the laser's trail fades fast, words stay to be read. */
export const MOMENT_LIFE: Record<SketchMomentKind, number> = { laser: 900, say: 6000, react: 2400 };

/** The reactions offered, each a voice of its own: a party is not a question. */
export const REACTIONS = ['👍', '❤️', '🎉', '😂', '🤔', '👀'] as const;

/** The most words a moment says. */
export const SAY_CHARS = 140;

/** Whether what someone sent is a moment to show — what comes from others is read as no more than it is. */
export const readMoment = (payload: {
  action: string;
  x?: unknown;
  y?: unknown;
  text?: unknown;
  emoji?: unknown;
}): { kind: SketchMomentKind; x: number; y: number; text?: string } | undefined => {
  const { x, y } = payload;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    return undefined;
  }

  switch (payload.action) {
    case 'laser':
      return { kind: 'laser', x, y };
    case 'say':
      return typeof payload.text === 'string' && payload.text.trim() !== ''
        ? { kind: 'say', x, y, text: payload.text.trim().slice(0, SAY_CHARS) }
        : undefined;
    case 'react':
      return REACTIONS.some(emoji => emoji === payload.emoji)
        ? { kind: 'react', x, y, text: String(payload.emoji) }
        : undefined;
    default:
      return undefined;
  }
};

/** How far through its life a moment is, 0 to 1: what fades it. */
export const momentAge = (moment: Pick<SketchMoment, 'kind' | 'at'>, now: number): number =>
  Math.min(1, Math.max(0, (now - moment.at) / MOMENT_LIFE[moment.kind]));

/** The moments still alive at `now`. */
export const liveMoments = (moments: readonly SketchMoment[], now: number): SketchMoment[] =>
  moments.filter(moment => now - moment.at < MOMENT_LIFE[moment.kind]);
