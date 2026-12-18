import { isMotionAnimation, MOTION_PLAY_CSS, MOTION_STILL_CSS } from '@plitzi/sdk-shared/schema';

/**
 * In preview, what the SDK's root does on a published page (`overflow-x: clip` on `.plitzi-sdk`): an arrival from the
 * side starts beside where it lands, and until it has played that offset must not scroll the canvas sideways. The
 * canvas's box already scrolls the other way, which makes `clip` compute to `hidden` — the same cut.
 */
export const PREVIEW_CANVAS_CSS = '.builder-iframe { overflow-x: hidden; }';

/** The space's elements on the canvas — what is held still and played again; the builder's own marks are none of them. */
const SPACE_ELEMENT = '.builder-iframe .plitzi-component';

/**
 * The space's own animations held still with its motion while editing — an animation is motion as much as an arrival:
 * every element of the space, what it holds and its pseudo-elements, shown as its styles leave it at rest. The builder's
 * own marks in the canvas are none of these, and a transition is not an animation: both go on.
 */
export const ANIMATIONS_STILL_CSS = `${[SPACE_ELEMENT, `${SPACE_ELEMENT} *`]
  .flatMap(selector => [selector, `${selector}::before`, `${selector}::after`])
  .join(', ')} { animation: none !important; }`;

/**
 * How the canvas plays the motion — the declared one and the space's own animations. Editing, it is held still — or
 * played from the start with Play; in preview it is not touched: the page plays it as a published page does.
 */
export const canvasMotionCss = (previewMode: boolean, playing: boolean): string => {
  if (previewMode) {
    return PREVIEW_CANVAS_CSS;
  }

  return playing ? MOTION_PLAY_CSS : `${MOTION_STILL_CSS}\n${ANIMATIONS_STILL_CSS}`;
};

/** What an animation plays on, as the frame's realm hands it: an element of another window is no `Element` here. */
const isElementLike = (target: unknown): target is Pick<Element, 'closest'> =>
  typeof target === 'object' && target !== null && 'closest' in target && typeof target.closest === 'function';

/** An animation of the canvas as Play reads it: a CSS animation's name, a transition's property, what it plays on. */
type CanvasAnimation = { effect: object | null; animationName?: string; transitionProperty?: string };

/**
 * Whether Play restarts an animation of the canvas: part of the motion (`isMotionAnimation`), and played by the space —
 * on one of its elements, inside one or on its pseudo-element — never by one of the builder's own marks in the frame.
 */
export const isSpaceMotion = (animation: CanvasAnimation): boolean => {
  const target = animation.effect && 'target' in animation.effect ? animation.effect.target : undefined;

  return isMotionAnimation(animation) && isElementLike(target) && target.closest(SPACE_ELEMENT) !== null;
};
