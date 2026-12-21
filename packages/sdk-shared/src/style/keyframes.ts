/**
 * A space's own `@keyframes`: named animations its classes play with `animation-name`, kept in its style document
 * (`style.keyframes`) and compiled into its stylesheet by {@link keyframesCss}.
 *
 * Declared motion (`motion` on an element) covers how an element arrives and the loops it keeps — prefer it where it
 * says what is meant. Keyframes are for the rest: a tab panel sliding in, a caret blinking, a gradient drifting. One
 * written by hand in the space's `customCss` is still CSS, and plays — {@link handWrittenKeyframes} reads it.
 */

import type { KeyframeRules, KeyframesFrames, SpaceKeyframes } from '../types';

export type { KeyframeRules, KeyframesFrames, SpaceKeyframes };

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

/** The keyframes as the CSS a stylesheet holds them in, or `''` when there are none. */
export const keyframesCss = (keyframes: SpaceKeyframes | undefined): string =>
  Object.entries(keyframes ?? {})
    .map(([name, frames]) => ruleCss(name, frames))
    .join('\n\n');

const KEYFRAMES_AT_RULE = /@(?:-webkit-)?keyframes\s+(["']?)(-?[_a-zA-Z][\w-]*)\1\s*\{/g;

/** What a comment may not start in — a quoted string, an unquoted `url(…)` — or a comment, to its end or the CSS's. */
const COMMENT_OR_QUOTED = /"(?:\\[^]|[^"\\\n])*"|'(?:\\[^]|[^'\\\n])*'|url\(\s*[^"'\s)][^)]*\)|\/\*[^]*?(?:\*\/|$)/gi;

/**
 * The CSS with its comments blanked, each by as many spaces: a rule commented out declares nothing, and an apostrophe in
 * a comment opens no string — while every other character stays where it was, so a place found here is one in the CSS.
 */
const withoutComments = (css: string): string =>
  css.replace(COMMENT_OR_QUOTED, found => (found.startsWith('/*') ? ' '.repeat(found.length) : found));

/** Every keyframes name a stylesheet declares, hand-written or not. */
export const keyframesNamesIn = (stylesheet: string): string[] =>
  Array.from(withoutComments(stylesheet).matchAll(KEYFRAMES_AT_RULE), match => match[2]);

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
    // A custom property keeps its case (`--lpBeam` is not `--lpbeam`); any other is read as CSS reads it, in any case.
    const written = part.slice(0, colon).trim();
    const property = written.startsWith('--') ? written : written.toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (colon <= 0 || !/^(?:--[\w-]+|-?[a-z][a-z0-9-]*)$/.test(property) || !value) {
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
 * The keyframes a space's `customCss` declares by hand — `@keyframes spin { to { transform: rotate(360deg) } }` —,
 * each read as its frames where it can be: what moves into its style's `keyframes`, where the editor keeps them.
 */
export const handWrittenKeyframes = (customCss: string): HandWrittenKeyframes[] => {
  const css = withoutComments(customCss);
  const found: HandWrittenKeyframes[] = [];
  for (const match of css.matchAll(KEYFRAMES_AT_RULE)) {
    const open = match.index + match[0].length - 1;
    const close = blockEnd(css, open);
    if (close === -1) {
      continue;
    }

    found.push({
      name: match[2],
      frames: framesOf(css.slice(open + 1, close)),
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
