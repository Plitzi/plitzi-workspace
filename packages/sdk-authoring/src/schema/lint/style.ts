import {
  animationNamesIn,
  keyframesNamesIn,
  SDK_KEYFRAMES_PREFIX,
  styleVariableProblems
} from '@plitzi/sdk-shared/style';

import { didYouMean } from '../suggest';

import type { LintContext } from './context';
import type { StyleItem, StyleObject, StyleStates, StyleValue, StyleVariables } from '@plitzi/sdk-shared';

/**
 * A colour token with a light value and no dark one: a dark theme shows the light value, which is how a near-black
 * text ends up on a near-black background.
 */
const lintColours = (ctx: LintContext): void => {
  const colours: Record<string, unknown> = { ...ctx.style.variables.color };
  for (const [name, value] of Object.entries(colours)) {
    // A colour is an object of its schemes: written bare — an agent's, an import's, before the type said so — the
    // builder's Variables drew no swatch for it and its form opened empty. Fixed as its `default`.
    if (typeof value !== 'object' || value === null) {
      ctx.warn(
        'color-variable-not-object',
        `The colour "${name}" is written as a bare value, so the builder shows no swatch for it and opens it empty. A colour is an object of its schemes: \`${name}: { default: '${String(value)}', light: '…', dark: '…' }\`.`,
        undefined,
        { name }
      );
      continue;
    }

    if ('light' in value && !('dark' in value)) {
      ctx.warn(
        'colour-without-dark',
        `The colour "${name}" has a light value and no dark one, so a dark theme shows the light value. Give it both: \`${name}: { light: '…', dark: '…', default: '…' }\`.`,
        undefined,
        { name }
      );
    }
  }
};

/**
 * Style variables kept in a shape the page never reads (`styleVariableProblems`): under a category that is none, by a
 * name no `var(--…)` can name, or with a value that is no CSS value. Refused — what is declared is then silently not
 * there. Read on the space's variables and on each selector's own.
 */
const lintStyleVariables = (ctx: LintContext): void => {
  const problems = [
    ...styleVariableProblems(ctx.style.variables),
    ...Object.values(ctx.style.platform)
      .flatMap(items => Object.values(items))
      .flatMap(item => (item.variables ? styleVariableProblems(item.variables, `the ${item.type} "${item.name}"`) : []))
  ];
  for (const { code, message } of problems) {
    ctx.error(code, message);
  }
};

/** A `var()` with a fallback (`var(--x, 8px)`) says the variable may be missing, so only the bare form is read. */
const BARE_REFERENCE = /var\(\s*(--[\w-]+)\s*\)/g;
const DECLARATION = /(--[\w-]+)\s*:/g;

const variableNames = (variables: Partial<StyleVariables> | undefined): string[] =>
  Object.values(variables ?? {}).flatMap(group => Object.keys(group).map(name => `--${name}`));

/** Any part of a selector's block: its own, a variant, an ancestor's, a pseudo-element's, a condition's. */
interface RulesPart {
  default?: StyleObject;
  states?: StyleStates;
  variants?: Record<string, RulesPart>;
  ancestors?: Record<string, RulesPart>;
  pseudos?: Partial<Record<string, RulesPart>>;
  conditions?: Record<string, RulesPart>;
}

/** Every rule set a block holds, however deep — so a `var()` or an `animation-name` under a `::before` is read too. */
const objectsOf = (block: RulesPart): StyleObject[] => [
  ...(block.default ? [block.default] : []),
  ...Object.values(block.states ?? {}),
  ...[block.variants, block.ancestors, block.pseudos, block.conditions].flatMap(parts =>
    Object.values(parts ?? {}).flatMap(part => (part ? objectsOf(part) : []))
  )
];

/** Every rule set a selector holds — its own, its variants', its states', under every condition. */
export const rulesOf = (item: StyleItem): StyleObject[] => Object.values(item.attributes).flatMap(objectsOf);

/**
 * A `var(--x)` nothing declares: the property it is in is dropped by the browser, and the page shows the inherited
 * value — a typo in a token's name is a colour that silently is not there. Declared is a space variable, a variable of
 * a selector, a custom property a rule sets, or one `customCss` sets. Warned, not refused: a plugin's stylesheet can
 * declare one too, out of sight of the space.
 */
const lintVariables = (ctx: LintContext): void => {
  const items = Object.values(ctx.style.platform).flatMap(items => Object.values(items));
  const declared = new Set([
    ...variableNames(ctx.style.variables),
    ...items.flatMap(item => variableNames(item.variables)),
    ...items.flatMap(rulesOf).flatMap(rule => Object.keys(rule).filter(key => key.startsWith('--'))),
    ...Array.from(ctx.schema.settings.customCss.matchAll(DECLARATION), match => match[1])
  ]);

  const reported = new Set<string>();
  for (const item of items) {
    for (const value of rulesOf(item).flatMap(rule => Object.values(rule))) {
      for (const [, name] of String(value).matchAll(BARE_REFERENCE)) {
        if (declared.has(name) || reported.has(name)) {
          continue;
        }

        reported.add(name);
        const known = Array.from(declared).filter(other => other.startsWith('--'));
        ctx.warn(
          'unknown-variable',
          `The ${item.type} "${item.name}" reads \`var(${name})\`, which nothing in the space declares, so the property it is in is dropped. Declare it under \`variables\`${known.length > 0 ? ` or use one that exists: ${known.slice(0, 8).join(', ')}` : ''}; a variable that may be missing on purpose takes a fallback: \`var(${name}, …)\`.`,
          undefined,
          { name, selector: item.name }
        );
      }
    }
  }
};

/**
 * An `animation-name` playing keyframes nothing declares: the animation never runs, and nothing says so. Declared is a
 * keyframes rule of the space's — its `keyframes`, or one written by hand in `customCss` — or one of the SDK's own
 * (`plitzi-…`). Warned, not refused: a plugin's stylesheet can declare one out of sight of the space.
 */
const lintAnimations = (ctx: LintContext): void => {
  const declared = new Set([
    ...Object.keys(ctx.style.keyframes ?? {}),
    ...keyframesNamesIn(ctx.schema.settings.customCss)
  ]);
  const reported = new Set<string>();
  const items = Object.values(ctx.style.platform).flatMap(items => Object.values(items));
  for (const item of items) {
    for (const rule of rulesOf(item)) {
      const value = rule['animation-name'];
      if (value === undefined) {
        continue;
      }

      for (const name of animationNamesIn(String(value))) {
        if (declared.has(name) || name.startsWith(SDK_KEYFRAMES_PREFIX) || reported.has(name)) {
          continue;
        }

        reported.add(name);
        ctx.warn(
          'animation-name-unknown',
          `The ${item.type} "${item.name}" plays the keyframes "${name}", which the space does not declare, so nothing moves${didYouMean(name, declared)}. Declare them in the space's \`keyframes\` — \`keyframes: { '${name}': { from: { … }, to: { … } } }\` — or name ones it has.`,
          undefined,
          { name, selector: item.name }
        );
      }
    }
  }
};

const WEIGHT_KEYWORDS: Record<string, number> = { normal: 400, bold: 700 };

const weightOf = (value: StyleValue | undefined): number | undefined => {
  const text = String(value ?? '').trim();

  return WEIGHT_KEYWORDS[text] ?? (/^\d{3}$/.test(text) ? Number(text) : undefined);
};

/** The family a `font-family` draws first, a token's value followed — `var(--body)` is the family it holds. */
const firstFamily = (ctx: LintContext, value: StyleValue): string | undefined => {
  const tokens = new Map(Object.values(ctx.style.variables).flatMap(group => Object.entries(group)));
  const text = String(value).replace(BARE_REFERENCE, (whole, name: string) => {
    const token = tokens.get(name.slice(2));
    const held = typeof token === 'object' ? token.default : token;

    return typeof held === 'string' ? held : whole;
  });

  return text
    .split(',')[0]
    .trim()
    .replace(/^['"]|['"]$/g, '');
};

/**
 * A `font-weight` no loaded face has: the browser draws the nearest weight the family loads, or fakes a bolder one —
 * the page asks for 400 and shows 500. Read against the family the selector names, else against every family the space
 * loads, as it inherits one of them; a family the space does not load (a system stack) is the visitor's, unread.
 */
const lintFontWeights = (ctx: LintContext): void => {
  const loaded = new Map(
    (ctx.style.fonts ?? []).filter(font => font.source !== 'system').map(font => [font.family, font.weights] as const)
  );
  if (loaded.size === 0) {
    return;
  }

  const every = new Set([...loaded.values()].flat());
  const items = Object.values(ctx.style.platform).flatMap(items => Object.values(items));
  const reported = new Set<string>();
  for (const item of items) {
    const rules = rulesOf(item);
    const named = rules.map(rule => rule['font-family']).find(value => value !== undefined);
    const family = named === undefined ? undefined : firstFamily(ctx, named);
    if (family !== undefined && !loaded.has(family)) {
      continue;
    }

    const weights = family === undefined ? every : new Set(loaded.get(family));
    for (const weight of rules.map(rule => weightOf(rule['font-weight']))) {
      const key = `${item.name}:${String(weight)}`;
      if (weight === undefined || weights.has(weight) || reported.has(key)) {
        continue;
      }

      reported.add(key);
      const has = [...weights].sort((a, b) => a - b).join(', ');
      ctx.warn(
        'font-weight-not-loaded',
        `The ${item.type} "${item.name}" sets font-weight ${String(weight)}, which ${family === undefined ? `no family the space loads has (${[...loaded].map(([name, own]) => `"${name}" ${own.join('/')}`).join(', ')})` : `"${family}" does not load (it loads ${has})`}: the browser draws the nearest weight it has, or fakes a bolder one. Load the weight — \`weights\` on the font — or write one it has.`,
        undefined,
        { selector: item.name, weight, ...(family === undefined ? {} : { family }) }
      );
    }
  }
};

/**
 * A tablet rule a phone never sees.
 *
 * The breakpoints are RANGES, not a cascade: `tablet` is 48–64rem, `mobile` is up to 48rem, and each inherits only
 * from `desktop`. So a layout that collapses to a column at tablet and says nothing for mobile comes back as desktop
 * columns on a phone — the narrowest screen gets the widest layout, and every check passes. A warning and not a
 * refusal, because a rule meant for tablets alone is legal, just rarely what anybody meant. Read off the stylesheet, so
 * authoring and the builder say it of the same classes.
 */
/** The properties only a grid reads: what a grid's tracks and its placement of items are. */
const GRID_ONLY = /^grid-(template|auto)-/;

const lintTabletOnly = (ctx: LintContext): void => {
  const { tablet, mobile } = ctx.style.platform;
  Object.entries(tablet).forEach(([name, item]) => {
    const rules = Object.hasOwn(item.attributes, 'base') ? (item.attributes.base.default ?? {}) : {};
    const phone =
      Object.hasOwn(mobile, name) && Object.hasOwn(mobile[name].attributes, 'base')
        ? (mobile[name].attributes.base.default ?? {})
        : {};
    // Hidden on a phone, it shows nothing there for a tablet rule to have reached.
    if (phone.display === 'none') {
      return;
    }

    // A grid's own properties do nothing where the phone lays it out otherwise — a grid made a rail (`display: flex`).
    const notAGrid = typeof phone.display === 'string' && !phone.display.endsWith('grid');
    const skipped = Object.keys(rules).filter(
      property => !Object.hasOwn(phone, property) && !(notAGrid && GRID_ONLY.test(property))
    );
    if (skipped.length > 0) {
      ctx.warn(
        'tablet-rule-skips-mobile',
        `Class "${name}" sets ${skipped.join(', ')} for tablet but not for mobile. Tablet (48–64rem) and mobile (up to 48rem) are separate ranges and mobile inherits desktop, not tablet — so phones get the desktop value back. For both, write it once under \`compact\` (tablet and mobile together); repeat it under \`mobile\` otherwise.`,
        undefined,
        { properties: skipped }
      );
    }
  });
};

export const lintStyle = (ctx: LintContext): void => {
  lintStyleVariables(ctx);
  lintTabletOnly(ctx);
  lintColours(ctx);
  lintVariables(ctx);
  lintAnimations(ctx);
  lintFontWeights(ctx);
};
