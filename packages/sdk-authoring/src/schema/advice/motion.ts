import { declarationsIn, stylesheetSegments } from '../../style/stylesheet';

import type { Suggestion } from './types';
import type { StylesheetSegment } from '../../style/stylesheet';
import type { Schema, Style, StyleAncestors, StyleObject, StyleStates, StyleVariants } from '@plitzi/sdk-shared';

/**
 * The animations of a space that the browser cannot run on its own.
 *
 * Only `opacity` and `transform` are animated by the compositor, apart from the page's scripts; anything else in a
 * keyframe is repainted, or laid out again, on the main thread on every frame — and freezes while that thread is busy,
 * which it is most while the page hydrates. Three costs, each with its own way out:
 *
 * - a size or a position (`layout`) — the same move as a `transform`;
 * - a blur or a shadow (`blur`) — drawn once, on a layer whose `opacity` changes;
 * - anything else (`paint`: a colour, a gradient, a custom property) — cheap once, so only a loop counts, and a loop is
 *   fine as decoration that starts `paused` and runs under `[data-hydrated]`, the mark the SDK's root carries once the
 *   page is hydrated. A layout or a blur is heavy every time, after hydration too.
 *
 * A property that only switches (`visibility`) is not repainted per frame. Keyframes nothing runs cost nothing and are
 * not mentioned. An animation a class or an element's own style runs is about the elements wearing it: one each of them
 * quiets (`quiet: ['heavy-animation']`, written that way on purpose — an original's one entrance) is left out; one
 * `customCss` runs is about no element, and only a change says it no more.
 */

type Cost = 'layout' | 'blur' | 'paint';

/** What the compositor animates alone — and the two a keyframe may say about its own timing. */
const COMPOSITED = new Set([
  'opacity',
  'transform',
  'translate',
  'scale',
  'rotate',
  'animation-timing-function',
  'animation-composition'
]);

const LAYOUT =
  /^(?:(?:min-|max-)?(?:width|height)|top|right|bottom|left|inset(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|padding(?:-[a-z-]+)?|font-size|line-height|letter-spacing|word-spacing|gap|row-gap|column-gap|flex-basis|border(?:-(?:top|right|bottom|left))?-width|grid-template-[a-z-]+)$/;

/** Properties that switch between their values instead of passing through the ones between: no frame to repaint. */
const DISCRETE = new Set(['visibility', 'display', 'pointer-events', 'z-index', 'content-visibility']);

const BLUR = new Set(['filter', 'backdrop-filter', '-webkit-backdrop-filter', 'box-shadow', 'text-shadow']);

const KEYFRAMES = /@(?:-webkit-)?keyframes\s+([\w-]+)$/;

const ANIMATION_NAMES = new Set(['animation', 'animation-name', '-webkit-animation', '-webkit-animation-name']);

const PAUSED = /\bpaused\b/;

const RUNNING = /\brunning\b/;

const INFINITE = /\binfinite\b/;

const costOf = (property: string): Cost | undefined => {
  if (COMPOSITED.has(property) || DISCRETE.has(property)) {
    return undefined;
  }

  if (LAYOUT.test(property)) {
    return 'layout';
  }

  return BLUR.has(property) ? 'blur' : 'paint';
};

/** Keyframes by name, with what each animates off the compositor. */
const keyframesIn = (segments: StylesheetSegment[], found: Map<string, Map<string, Cost>>) => {
  for (const segment of segments) {
    if (segment.kind !== 'atRule') {
      continue;
    }

    const name = KEYFRAMES.exec(segment.prelude)?.[1];
    if (!name) {
      keyframesIn(stylesheetSegments(segment.body), found);
      continue;
    }

    const costs = new Map<string, Cost>();
    for (const frame of stylesheetSegments(segment.body)) {
      if (frame.kind !== 'rule') {
        continue;
      }

      for (const [property] of declarationsIn(frame.body)) {
        const cost = costOf(property);
        if (cost) {
          costs.set(property, cost);
        }
      }
    }

    if (costs.size > 0) {
      found.set(name, costs);
    }
  }

  return found;
};

/**
 * One place an animation is named: the keyframes it names, whether it loops, whether it starts paused there — and where
 * that is, said the way an author finds it (`the class \`badge\`, variant \`epic\``), with the CSS selector it is drawn
 * by when there is one to write a rule for.
 */
interface AnimationUse {
  names: string[];
  infinite: boolean;
  paused: boolean;
  where: string;
  selector?: string;
  /** The elements that wear it, for a class's or an element's own: none for `customCss`. */
  wearers?: string[];
}

const animationUseOf = (
  declarations: [string, string][],
  keyframes: Map<string, unknown>,
  at: { where: string; selector?: string; wearers?: string[] }
): AnimationUse | undefined => {
  const names = declarations
    .filter(([property]) => ANIMATION_NAMES.has(property))
    .flatMap(([, value]) => value.split(/[\s,]+/).filter(word => keyframes.has(word)));
  if (names.length === 0) {
    return undefined;
  }

  const says = (longhand: string, word: RegExp) =>
    declarations.some(([property, value]) => (property === longhand || property === 'animation') && word.test(value));

  return {
    names,
    infinite: says('animation-iteration-count', INFINITE),
    paused: says('animation-play-state', PAUSED),
    ...at
  };
};

interface CssUses {
  uses: AnimationUse[];
  /** A `[data-hydrated]` rule setting `animation-play-state: running` — what lets paused ones run. */
  hydratedGate: boolean;
}

/** The animations `customCss` starts, and whether it lets paused ones run once the page is hydrated. */
const cssUsesIn = (segments: StylesheetSegment[], keyframes: Map<string, unknown>): CssUses => {
  const uses: AnimationUse[] = [];
  let hydratedGate = false;
  for (const segment of segments) {
    if (segment.kind === 'atRule') {
      if (!KEYFRAMES.test(segment.prelude)) {
        const inner = cssUsesIn(stylesheetSegments(segment.body), keyframes);
        uses.push(...inner.uses);
        hydratedGate ||= inner.hydratedGate;
      }

      continue;
    }

    if (segment.kind !== 'rule') {
      continue;
    }

    const declarations = declarationsIn(segment.body);
    const use = animationUseOf(declarations, keyframes, {
      where: `the \`customCss\` rule \`${segment.selector}\``,
      selector: segment.selector
    });
    if (use) {
      uses.push(use);
    }

    if (
      segment.selector.includes('[data-hydrated]') &&
      declarations.some(([property, value]) => property === 'animation-play-state' && RUNNING.test(value))
    ) {
      hydratedGate = true;
    }
  }

  return { uses, hydratedGate };
};

type StyleLayer = {
  default?: StyleObject;
  states?: StyleStates;
  variants?: StyleVariants;
  ancestors?: StyleAncestors;
};

/** Every rule set of a selector — its own, its states', its variants' and its ancestors' — with what it is. */
const ruleSetsOf = (layer: StyleLayer, within = ''): [string, StyleObject][] => [
  ...(layer.default ? [[within, layer.default] as [string, StyleObject]] : []),
  ...Object.entries(layer.states ?? {}).map(([state, rules]): [string, StyleObject] => [
    `${within}, state \`${state}\``,
    rules
  ]),
  ...Object.entries(layer.variants ?? {}).flatMap(([variant, rules]) =>
    ruleSetsOf(rules, `${within}, variant \`${variant}\``)
  ),
  ...Object.entries(layer.ancestors ?? {}).flatMap(([ancestor, rules]) =>
    ruleSetsOf(rules, `${within}, inside \`${ancestor}\``)
  )
];

/** The animations the style schema starts — its classes, ids and element styles, at every breakpoint. */
/** Every element of the pages and the components, each with the classes it wears in any of its slots. */
const elementsOf = (schema: Schema) =>
  [schema.flat, ...Object.values(schema.components).map(component => component.flat)].flatMap(flat =>
    Object.values(flat)
  );

/** Who wears a style item: a class, the elements naming it in a slot; an element's own (`id`), that element. */
const wearersOf = (schema: Schema): ((item: { type: string; name: string }) => string[] | undefined) => {
  const byClass = new Map<string, string[]>();
  for (const element of elementsOf(schema)) {
    for (const selector of Object.values(element.definition.styleSelectors)) {
      for (const name of selector.split(/\s+/).filter(Boolean)) {
        byClass.set(name, [...(byClass.get(name) ?? []), element.id]);
      }
    }
  }

  return item =>
    item.type === 'class' ? (byClass.get(item.name) ?? []) : item.type === 'id' ? [item.name] : undefined;
};

const styleUsesIn = (style: Style, keyframes: Map<string, unknown>, schema: Schema): AnimationUse[] => {
  const wearers = wearersOf(schema);

  return Object.values(style.platform)
    .flatMap(items => Object.values(items))
    .flatMap(item =>
      Object.entries(item.attributes).flatMap(([slot, layer]) =>
        ruleSetsOf(layer).map(([within, rules]) => ({ item, slot, within, rules }))
      )
    )
    .flatMap(({ item, slot, within, rules }) => {
      const isClass = item.type === 'class';
      const owner = isClass ? `the class \`${item.name}\`` : `the ${item.type} \`${item.name}\``;
      const use = animationUseOf(
        Object.entries(rules).map(([property, value]) => [property, String(value)]),
        keyframes,
        {
          where: `${owner}${slot === 'base' ? '' : `, slot \`${slot}\``}${within}`,
          ...(isClass && slot === 'base' ? { selector: `.${item.name}` } : {}),
          ...(wearers(item) === undefined ? {} : { wearers: wearers(item) })
        }
      );

      return use ? [use] : [];
    });
};

const COST_ORDER: Cost[] = ['layout', 'blur', 'paint'];

/** The way out of each cost, given in `COST_ORDER`. */
const CLAUSES: Record<Cost, (selector: string) => string> = {
  layout: () => 'a size or a position is a `transform` (`translate`, `scale`) of an element already at its full size',
  blur: () => 'a blur or a shadow is drawn once, on a layer whose `opacity` changes',
  paint: selector =>
    'a loop that has to animate anything else is decoration — start it `paused` where it is declared ' +
    `(\`animation-play-state: paused\`) and run it once the page is hydrated: \`[data-hydrated] ${selector} { ` +
    'animation-play-state: running; }` in `customCss`'
};

/** The space's own keyframes (`style.keyframes`) with what each animates off the compositor, added to `found`. */
const styleKeyframesIn = (style: Style, found: Map<string, Map<string, Cost>>) => {
  for (const [name, frames] of Object.entries(style.keyframes ?? {})) {
    const costs = new Map<string, Cost>();
    for (const property of Object.values(frames).flatMap(rules => Object.keys(rules))) {
      const cost = costOf(property);
      if (cost) {
        costs.set(property, cost);
      }
    }

    if (costs.size > 0) {
      found.set(name, costs);
    }
  }

  return found;
};

export const suggestMotion = (schema: Schema, style: Style): Suggestion[] => {
  const segments = stylesheetSegments(schema.settings.customCss);
  // The style's keyframes, and those still written by hand in `customCss`.
  const keyframes = styleKeyframesIn(style, keyframesIn(segments, new Map()));
  if (keyframes.size === 0) {
    return [];
  }

  const { uses: written, hydratedGate } = cssUsesIn(segments, keyframes);
  // A use every wearer of quiets is said no more; the rest are about the wearers that do not.
  const quiet = new Set(
    elementsOf(schema)
      .filter(element => element.definition.quiet?.includes('heavy-animation') === true)
      .map(element => element.id)
  );
  const uses = [...written, ...styleUsesIn(style, keyframes, schema)].flatMap(use => {
    if (use.wearers === undefined || use.wearers.length === 0) {
      return [use];
    }

    const loud = use.wearers.filter(id => !quiet.has(id));

    return loud.length === 0 ? [] : [{ ...use, wearers: loud }];
  });

  const heavy = [...keyframes].flatMap(([name, costs]) => {
    const named = uses.filter(use => use.names.includes(name));
    if (named.length === 0) {
      return [];
    }

    const looping = named.some(use => use.infinite && !(hydratedGate && use.paused));
    const properties = [...costs].filter(([, cost]) => cost !== 'paint' || looping);

    return properties.length > 0 ? [{ name, properties, named }] : [];
  });
  if (heavy.length === 0) {
    return [];
  }

  const costs = new Set(heavy.flatMap(({ properties }) => properties.map(([, cost]) => cost)));
  const listed = heavy.map(
    ({ name, properties, named }) =>
      `\`${name}\` (${properties.map(([property]) => `\`${property}\``).join(', ')}) in ${named
        .map(use => use.where)
        .join(' and ')}`
  );
  // The fix written against a selector the space has, where there is one: a class's, or the `customCss` rule's.
  const selector =
    heavy.flatMap(({ named }) => named).find(use => use.selector !== undefined)?.selector ?? '.your-class';
  const one = heavy.length === 1;

  return [
    {
      code: 'heavy-animation',
      elementIds: [...new Set(heavy.flatMap(({ named }) => named.flatMap(use => use.wearers ?? [])))],
      saves: 0,
      message:
        `${String(heavy.length)} animation${one ? '' : 's'} ${one ? 'animates' : 'animate'} what the ` +
        `browser repaints or lays out again on every frame — ${listed.slice(0, 4).join(', ')}` +
        `${listed.length > 4 ? ', …' : ''} — on the main thread, so ${one ? 'it stutters' : 'they stutter'} whenever ` +
        "the page's scripts are busy, most of all while it loads. Animate `opacity` and `transform`: " +
        COST_ORDER.filter(cost => costs.has(cost))
          .map(cost => CLAUSES[cost](selector))
          .join('; ') +
        '.'
    }
  ];
};
