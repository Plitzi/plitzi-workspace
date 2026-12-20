import { NoEquivalent } from './utilities';

/**
 * Tailwind v3's names, read as v4 has them. Most Tailwind on the web — what an agent is handed, what a generator wrote
 * before 2025 — is v3, and v4 changed it in two ways: names it gave up (`bg-gradient-to-r`, `flex-grow`), which no v4
 * class means, and names it kept one step down a scale (`shadow-sm` is v4's `shadow-xs`; `ring` is 3px in v3, 1px in
 * v4). The first are told apart on any page; the second only by being told the page is v3 —
 * `createTw({ version: 3 })`.
 */

/** v3 names v4 gave up, with the v4 class that draws the same. */
const RENAMED: readonly (readonly [RegExp, string])[] = [
  [/^bg-gradient-to-(t|tr|r|br|b|bl|l|tl)$/, 'bg-linear-to-$1'],
  [/^flex-(grow|shrink)(-\d+)?$/, '$1$2'],
  [/^overflow-ellipsis$/, 'text-ellipsis'],
  [/^decoration-(slice|clone)$/, 'box-decoration-$1']
];

/** v3 names v4 kept for something else: one step down its scale, or a different default. */
const RESCALED: readonly (readonly [RegExp, string])[] = [
  [/^(shadow|drop-shadow|blur|backdrop-blur|rounded(?:-(?:t|r|b|l|tl|tr|br|bl|s|e|ss|se|es|ee))?)-sm$/, '$1-xs'],
  [/^ring$/, 'ring-3'],
  [/^outline-none$/, 'outline-hidden']
];

/** v3's separate opacity classes: v4 writes the opacity on the colour itself. */
const OPACITY = /^(bg|text|border|divide|ring|placeholder)-opacity-(\d+)$/;

const opacityHint = (part: string, amount: string): string =>
  `v4 writes the opacity on the colour: \`${part}-black/${amount}\` rather than \`${part}-black ${part}-opacity-${amount}\`.`;

const renamedBy = (rules: readonly (readonly [RegExp, string])[], utility: string): string | undefined => {
  for (const [pattern, replacement] of rules) {
    if (pattern.test(utility)) {
      return utility.replace(pattern, replacement);
    }
  }

  return undefined;
};

/**
 * What a class v4 does not know was in v3, said as the sentence a refusal ends with — or `undefined` for a name v3
 * did not have either.
 */
export const v3Hint = (utility: string): string | undefined => {
  const renamed = renamedBy(RENAMED, utility);
  if (renamed !== undefined) {
    return ` It is Tailwind v3's name: v4 writes \`${renamed}\`. A page written in v3 reads as written with \`createTw({ version: 3 })\`.`;
  }

  const opacity = OPACITY.exec(utility);

  return opacity ? ` It is Tailwind v3's: ${opacityHint(opacity[1], opacity[2])}` : undefined;
};

/** A v3 class as the v4 class that draws the same, or why there is none to write it as. */
export const fromV3 = (utility: string): string | NoEquivalent => {
  const opacity = OPACITY.exec(utility);
  if (opacity) {
    return new NoEquivalent(opacityHint(opacity[1], opacity[2]));
  }

  return renamedBy(RENAMED, utility) ?? renamedBy(RESCALED, utility) ?? utility;
};

/**
 * v3's default border colour (`gray-200`, set on every element by its reset), for an edge a v3 class list gives a
 * width and no colour: v4's reset draws it in `currentColor`.
 */
export const V3_BORDER_COLOR = '#e5e7eb';
