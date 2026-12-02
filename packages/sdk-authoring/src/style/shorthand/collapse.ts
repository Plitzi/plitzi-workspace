import { SIDES } from './helpers';
import { expandShorthand, shorthandLonghands } from './index';
import { cssPropertyName } from '../properties';

/** One shorthand that writes, exactly, longhands a rule set spells out one by one. */
export interface ShorthandFold {
  /** The shorthand, as CSS writes it: `padding`, `border-bottom`. */
  shorthand: string;
  /** Its value: what expands to the longhands it replaces, value for value. */
  value: string;
  /** The keys it replaces, as the rule set writes them — `paddingTop` or `'padding-top'`. */
  replaces: string[];
}

const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const;

/** Four sides as CSS shortens them: one value, two, three or four. */
const boxValue = ([top, right, bottom, left]: readonly string[]): string => {
  if (top === right && top === bottom && top === left) {
    return top;
  }

  if (top === bottom && right === left) {
    return `${top} ${right}`;
  }

  if (right === left) {
    return `${top} ${right} ${bottom}`;
  }

  return `${top} ${right} ${bottom} ${left}`;
};

/** A shorthand to try, from the longhands it would replace: their names, and the value made of theirs. */
interface Candidate {
  shorthand: string;
  longhands: readonly string[];
  value: (values: readonly string[]) => string;
}

const sideBorder = (side: string): Candidate => ({
  shorthand: `border-${side}`,
  longhands: [`border-${side}-width`, `border-${side}-style`, `border-${side}-color`],
  value: values => values.join(' ')
});

const sidesOf = (suffix: string): string[] => SIDES.map(side => `border-${side}-${suffix}`);

/**
 * Largest first: a whole `border` before a side of it, a side before the `border-width` of four. Only shorthands whose
 * value is made of the longhands' values as they are — never one whose omitted parts reset others (`flex`, `font`,
 * `background`), where a fold would be a guess.
 */
const CANDIDATES: readonly Candidate[] = [
  {
    shorthand: 'border',
    longhands: SIDES.flatMap(side => sideBorder(side).longhands),
    value: values => values.slice(0, 3).join(' ')
  },
  ...SIDES.map(sideBorder),
  ...(['padding', 'margin'] as const).map((box): Candidate => ({
    shorthand: box,
    longhands: SIDES.map(side => `${box}-${side}`),
    value: boxValue
  })),
  { shorthand: 'inset', longhands: [...SIDES], value: boxValue },
  {
    shorthand: 'border-radius',
    longhands: CORNERS.map(corner => `border-${corner}-radius`),
    value: boxValue
  },
  ...(['width', 'style', 'color'] as const).map((suffix): Candidate => ({
    shorthand: `border-${suffix}`,
    longhands: sidesOf(suffix),
    value: boxValue
  })),
  {
    shorthand: 'gap',
    longhands: ['row-gap', 'column-gap'],
    value: ([row, column]) => (row === column ? row : `${row} ${column}`)
  },
  {
    shorthand: 'overflow',
    longhands: ['overflow-x', 'overflow-y'],
    value: ([x, y]) => (x === y ? x : `${x} ${y}`)
  }
];

/**
 * The shorthands that write, exactly, longhands a rule set spells out one by one — `paddingTop`, `paddingRight`,
 * `paddingBottom`, `paddingLeft` all there is `padding: '8px 16px'`. Read by `plitzi space lint` (`longhand-css`) to
 * say so and to write it, and by the decompiler, which writes a space's rules back as a person would.
 *
 * Each fold is proven, never assumed: its value is expanded by the same expansion `css()` writes a document with, and
 * it is offered only when that gives back exactly the longhands it replaces, value for value — so the document written
 * from the fold is the document written from the longhands. The longhands must be written one after another, in the
 * order the shorthand expands to (`padding-top`, `-right`, `-bottom`, `-left`): the stylesheet a document keeps lists
 * its declarations in the order they were written, and a fold anywhere else would write them in another — the same
 * page, not the same document. Nothing is folded in a rule set that already holds a shorthand over the same longhands
 * (which one wins depends on the order they are written in), nor a value that is not a string (a bare number is a
 * length in pixels to `css()`, a string is not).
 */
export const shorthandFolds = (rules: Readonly<Record<string, unknown>>): ShorthandFold[] => {
  const written = new Map<string, { key: string; value: string; at: number }>();
  const shorthandsWritten = new Set<string>();
  for (const [at, [key, value]] of Object.entries(rules).entries()) {
    const property = cssPropertyName(key);
    if (shorthandLonghands(property) !== undefined) {
      shorthandsWritten.add(property);
    }

    if (typeof value === 'string' && value.trim() !== '') {
      written.set(property, { key, value, at });
    }
  }

  const covered = new Set([...shorthandsWritten].flatMap(shorthand => shorthandLonghands(shorthand) ?? []));
  const used = new Set<string>();
  const folds: ShorthandFold[] = [];
  for (const candidate of CANDIDATES) {
    const parts = candidate.longhands.map(longhand => written.get(longhand));
    if (candidate.longhands.some(longhand => used.has(longhand) || covered.has(longhand))) {
      continue;
    }

    const values = parts.flatMap(part => (part ? [part.value] : []));
    const first = parts[0]?.at ?? -1;
    const inOrder = parts.every((part, index) => part?.at === first + index);
    if (values.length !== candidate.longhands.length || !inOrder) {
      continue;
    }

    const value = candidate.value(values);
    const expanded = expandShorthand({ [candidate.shorthand]: value });
    const exact =
      Object.keys(expanded).length === candidate.longhands.length &&
      candidate.longhands.every((longhand, index) => expanded[longhand] === values[index]);
    if (!exact) {
      continue;
    }

    for (const longhand of candidate.longhands) {
      used.add(longhand);
    }

    folds.push({
      shorthand: candidate.shorthand,
      value,
      replaces: parts.flatMap(part => (part ? [part.key] : []))
    });
  }

  return folds;
};

/**
 * A style written in a longer shape than it needs, and the shape that writes the same blocks: a style that is
 * `{ css: rules }` alone is `rules` (`styles()` reads plain CSS as its `css`), and a rule set that is
 * `{ desktop: rules }` alone is `rules` (plain rules are the desktop's). Read by `plitzi space lint`
 * (`longer-style-shape`) to say so, and to write it.
 */
export const longerStyleShape = (spec: Readonly<Record<string, unknown>>): 'css-only' | 'desktop-only' | undefined => {
  const keys = Object.keys(spec);
  const only = keys.length === 1 ? keys[0] : undefined;
  const value = only === undefined ? undefined : spec[only];
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }

  if (only === 'css') {
    return 'css-only';
  }

  // A value per breakpoint inside it would be a different shape once unwrapped: only plain values are the same rules.
  const plain = Object.values(value).every(rule => typeof rule === 'string' || typeof rule === 'number');

  return only === 'desktop' && plain ? 'desktop-only' : undefined;
};
