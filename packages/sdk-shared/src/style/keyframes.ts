/**
 * A space's own `@keyframes`: named animations its classes play with `animation-name`.
 *
 * Declared motion (`motion` on an element) covers how an element arrives and the loops it keeps — prefer it where it
 * says what is meant. Keyframes are for the rest: a tab panel sliding in, a caret blinking, a gradient drifting.
 *
 * They are kept in the space's `customCss`, where CSS has always kept them and every surface already loads them, as one
 * block at its top written by {@link keyframesCss} — so an editor, an export or an agent reading the stylesheet sees
 * them as the CSS they are, and {@link splitKeyframesCss} reads that block back as the declarations it came from.
 */

/** One frame's rules: kebab-case longhands, as a class's rules are stored. */
export type KeyframeRules = Record<string, string | number>;

/** A keyframes rule's frames by selector — `from`, `to`, `50%`, `0%, 100%` — in the order they are written. */
export type KeyframesFrames = Record<string, KeyframeRules>;

/** Every keyframes rule a space declares, by name. */
export type SpaceKeyframes = Record<string, KeyframesFrames>;

/** The names the SDK's own stylesheets use (`plitzi-motion-fade`…): a space's keyframes never take one. */
export const SDK_KEYFRAMES_PREFIX = 'plitzi-';

/** A keyframes name CSS accepts unquoted, and not one of the words `animation-name` reads as something else. */
export const isKeyframesName = (name: string): boolean =>
  /^-?[_a-zA-Z][\w-]*$/.test(name) && !['none', 'initial', 'inherit', 'unset', 'revert', 'default'].includes(name);

const FRAME_OFFSET = /^(?:from|to|\d{1,3}(?:\.\d+)?%)$/;

/** Whether a frame selector is one CSS reads: `from`, `to`, a percentage up to 100%, or several of them by commas. */
export const isFrameSelector = (selector: string): boolean =>
  selector.split(',').every(part => {
    const offset = part.trim();

    return FRAME_OFFSET.test(offset) && (!offset.endsWith('%') || Number.parseFloat(offset) <= 100);
  });

const ruleCss = (name: string, frames: KeyframesFrames): string => {
  const body = Object.entries(frames).map(([selector, rules]) => {
    const declarations = Object.entries(rules).map(([property, value]) => `    ${property}: ${String(value)};`);

    return [`  ${selector} {`, ...declarations, '  }'].join('\n');
  });

  return [`@keyframes ${name} {`, ...body, '}'].join('\n');
};

/** The keyframes as the CSS block a space's `customCss` starts with, or `''` when there are none. */
export const keyframesCss = (keyframes: SpaceKeyframes | undefined): string =>
  Object.entries(keyframes ?? {})
    .map(([name, frames]) => ruleCss(name, frames))
    .join('\n\n');

/** The space's custom CSS with its keyframes before it — how a space's `customCss` carries both. */
export const withKeyframesCss = (customCss: string, keyframes: SpaceKeyframes | undefined): string =>
  [keyframesCss(keyframes), customCss].filter(Boolean).join('\n\n');

const RULE = /^@keyframes (-?[_a-zA-Z][\w-]*) \{\n((?: {2}[^\n{}]+ \{\n(?: {4}[^\n]+;\n)* {2}\}\n)*)\}/;
const FRAME = / {2}([^\n{}]+) \{\n((?: {4}[^\n]+;\n)*) {2}\}\n/g;
const DECLARATION = / {4}([\w-]+): ([^\n]+);\n/g;

/**
 * A space's custom CSS read apart: the keyframes block {@link withKeyframesCss} put at its top, back as declarations,
 * and the space's own CSS without it. Only what reads back as exactly what {@link keyframesCss} writes is taken: a
 * keyframes rule written by hand, or one edited into another shape, stays where it is as the space's own CSS.
 */
export const splitKeyframesCss = (customCss: string): { keyframes: SpaceKeyframes; customCss: string } => {
  const keyframes: SpaceKeyframes = {};
  let rest = customCss;
  for (let match = RULE.exec(rest); match; match = RULE.exec(rest)) {
    const [written, name, body] = match;
    const frames: KeyframesFrames = {};
    for (const [, selector, declarations] of body.matchAll(FRAME)) {
      frames[selector] = Object.fromEntries(
        Array.from(declarations.matchAll(DECLARATION), ([, property, value]) => [property, value])
      );
    }

    const separated = rest.length === written.length || rest.startsWith('\n\n', written.length);
    if (Object.hasOwn(keyframes, name) || ruleCss(name, frames) !== written || !separated) {
      break;
    }

    keyframes[name] = frames;
    rest = rest.slice(written.length).replace(/^\n\n/, '');
  }

  return { keyframes, customCss: rest };
};

const KEYFRAMES_AT_RULE = /@(?:-webkit-)?keyframes\s+(["']?)(-?[_a-zA-Z][\w-]*)\1\s*\{/g;

/** Every keyframes name a stylesheet declares, hand-written or not. */
export const keyframesNamesIn = (stylesheet: string): string[] =>
  Array.from(stylesheet.matchAll(KEYFRAMES_AT_RULE), match => match[2]);

/** The names an `animation-name` value plays: each of its comma-separated layers but `none` and what a `var()` hides. */
export const animationNamesIn = (value: string): string[] =>
  value
    .split(',')
    .map(name => name.trim().replace(/^(["'])(.*)\1$/, '$2'))
    .filter(name => name && name !== 'none' && !name.includes('(') && isKeyframesName(name));

/** Where the block that opens at `open` (its `{`) closes, past braces inside it and quotes; -1 when it never does. */
const blockEnd = (css: string, open: number): number => {
  let depth = 0;
  for (let at = open; at < css.length; at++) {
    const char = css[at];
    if (char === '"' || char === "'") {
      const close = css.indexOf(char, at + 1);
      at = close === -1 ? css.length : close;
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return at;
      }
    }
  }

  return -1;
};

/** A frame's declarations read: `opacity: 0; transform: scale(.9)`, by `;` outside parentheses and quotes. */
const declarationsOf = (body: string): KeyframeRules | undefined => {
  const rules: KeyframeRules = {};
  let depth = 0;
  let start = 0;
  const parts: string[] = [];
  for (let at = 0; at <= body.length; at++) {
    const char = body[at];
    if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
    } else if ((char === ';' && depth === 0) || at === body.length) {
      parts.push(body.slice(start, at));
      start = at + 1;
    }
  }

  for (const part of parts.map(each => each.trim()).filter(Boolean)) {
    const colon = part.indexOf(':');
    const property = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (colon <= 0 || !/^-?[a-z][a-z0-9-]*$/.test(property) || !value) {
      return undefined;
    }

    rules[property] = value.replace(/\s*!important$/i, '');
  }

  return rules;
};

/** A keyframes rule's body read as its frames — none when something in it is not a frame of declarations. */
const framesOf = (body: string): KeyframesFrames | undefined => {
  const frames: KeyframesFrames = {};
  let at = 0;
  while (at < body.length) {
    const open = body.indexOf('{', at);
    if (open === -1) {
      return body.slice(at).trim() === '' ? frames : undefined;
    }

    const close = blockEnd(body, open);
    const selector = body
      .slice(at, open)
      .trim()
      .replace(/\s*,\s*/g, ', ');
    const rules = close === -1 ? undefined : declarationsOf(body.slice(open + 1, close));
    if (!rules || !isFrameSelector(selector) || Object.hasOwn(frames, selector)) {
      return undefined;
    }

    frames[selector] = rules;
    at = close + 1;
  }

  return Object.keys(frames).length > 0 ? frames : undefined;
};

/** A keyframes written by hand in a space's CSS, apart from the block its editor keeps. */
export type HandWrittenKeyframes = {
  name: string;
  /** Its frames, when they read as frames of declarations the editor can keep; none, and it stays as written. */
  frames: KeyframesFrames | undefined;
  /** Where the rule is in the CSS: from its `@keyframes` to its closing brace, included. */
  start: number;
  end: number;
};

/**
 * The keyframes a space's CSS declares by hand — `@keyframes spin { to { transform: rotate(360deg) } }`, outside the
 * block `withKeyframesCss` writes —, each read as its frames where it can be. A space whose keyframes were written as
 * CSS before they had an editor has every one of them here.
 */
export const handWrittenKeyframes = (customCss: string): HandWrittenKeyframes[] => {
  const found: HandWrittenKeyframes[] = [];
  for (const match of customCss.matchAll(KEYFRAMES_AT_RULE)) {
    const open = match.index + match[0].length - 1;
    const close = blockEnd(customCss, open);
    if (close === -1) {
      continue;
    }

    found.push({
      name: match[2],
      frames: framesOf(customCss.slice(open + 1, close)),
      start: match.index,
      end: close + 1
    });
  }

  return found;
};

/** The CSS without the hand-written keyframes of that name — and the blank lines it leaves. */
export const withoutHandWrittenKeyframes = (customCss: string, name: string): string =>
  handWrittenKeyframes(customCss)
    .filter(rule => rule.name === name)
    .reverse()
    .reduce((css, rule) => `${css.slice(0, rule.start)}${css.slice(rule.end)}`, customCss)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
