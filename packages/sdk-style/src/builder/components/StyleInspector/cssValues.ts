import { get } from '@plitzi/plitzi-ui/helpers';

import { VARIABLE_REGEX } from '@plitzi/sdk-shared/schema';

import type { ColorScheme, StyleCategory, StyleValue, StyleVariables } from '@plitzi/sdk-shared';

/**
 * Reading CSS values that hold lists — shadows, filters, transitions, background layers — where a comma or a space
 * inside a function (`rgba(0, 0, 0, .5)`, `cubic-bezier(.4, 0, .2, 1)`) is not a separator.
 */

const splitOutsideParens = (value: string, separator: string, keepEmpty: boolean): string[] => {
  const result: string[] = [];
  let current = '';
  let depth = 0;

  for (const char of value) {
    if (char === separator && depth === 0) {
      if (keepEmpty || current) {
        result.push(current);
      }
      current = '';
      continue;
    }

    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    }

    current += char;
  }

  if (current) {
    result.push(current);
  }

  return result;
};

/** `a,,b` keeps the empty middle: a list written with a gap in it is read with the gap. */
export const splitByCommaOutsideParens = (value: string): string[] => splitOutsideParens(value, ',', true);

/** Runs of spaces are one separator. */
export const splitBySpaceOutsideParens = (value: string): string[] => splitOutsideParens(value, ' ', false);

/**
 * A value with its tokens (`var(--accent)`, `{{ accent }}`) replaced by what the space's variables say they are — for
 * what the editor itself draws (a swatch, a preview), whose document has none of the space's custom properties. A
 * token the space does not declare stays as it was.
 */
/**
 * What a property shows when the selector sets none of its own: its own value, else a binding's, else what it inherits —
 * nothing when none says. The one order the inspector reads a value in.
 */
export const shownValueOf = (
  key: StyleCategory,
  own: Partial<Record<StyleCategory, StyleValue>>,
  bindingData: Partial<Record<StyleCategory, StyleValue>>,
  inheritData: Partial<Record<StyleCategory, { value?: StyleValue }[]>>
): StyleValue | undefined => {
  if (own[key] !== undefined) {
    return own[key];
  }

  if (bindingData[key] !== undefined) {
    return bindingData[key];
  }

  return inheritData[key]?.[0]?.value;
};

/** The first token a value reads — `var(--x)` or `{{x}}` — or none. */
export const tokenIn = (value: unknown): string | undefined =>
  typeof value === 'string' ? (VARIABLE_REGEX.exec(value)?.[0] ?? undefined) : undefined;

/** What a value's tokens read as: `var(--x)` a style token's, `{{x}}` a schema variable's. */
export type TokenLookup = {
  /** Each style token's value in the scheme the canvas shows (`tokenValuesOf`). */
  tokens: Readonly<Record<string, string>>;
  variables: Readonly<Record<string, unknown>>;
};

/** How deep a token read through another is followed: `--hover: var(--brand)`. */
const TOKEN_DEPTH = 5;

/**
 * A value with its tokens replaced by what they hold — a token another one names read through it. One that holds nothing
 * readable stays as it is written.
 */
export const resolveTokens = (value: string, { tokens, variables }: TokenLookup): string => {
  let resolved = value;
  for (let depth = 0; depth < TOKEN_DEPTH; depth++) {
    const next = resolved.replace(new RegExp(VARIABLE_REGEX, 'g'), (whole, token?: string, variable?: string) => {
      const replacement: unknown = token ? tokens[token] : variable ? get(variables, variable) : undefined;

      return typeof replacement === 'string' || typeof replacement === 'number' ? String(replacement) : whole;
    });
    if (next === resolved) {
      break;
    }

    resolved = next;
  }

  return resolved;
};

/**
 * The space's style tokens as one scheme shows them — a colour is kept per scheme (`{ default, light, dark }`), and a
 * shadow may be: the scheme's own value, else its `default`. A selector's own tokens over the space's, as the page reads
 * them.
 */
export const tokenValuesOf = (
  scheme: ColorScheme,
  ...groups: (Partial<StyleVariables> | undefined)[]
): Record<string, string> => {
  const tokens: Record<string, string> = {};
  for (const variables of groups) {
    for (const group of Object.values(variables ?? {})) {
      for (const [name, value] of Object.entries(group)) {
        const read = typeof value === 'object' ? (value[scheme] ?? value.default ?? value.light ?? value.dark) : value;
        if (read !== undefined) {
          tokens[name] = read;
        }
      }
    }
  }

  return tokens;
};

/** What a control answered as the text a stylesheet holds: a word or a number, and nothing for anything else. */
export const asText = (value: StyleValue | Record<StyleCategory, StyleValue> | boolean | undefined): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';
