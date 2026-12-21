import type { AuthoringCodeEntry } from './entry';

/** CSS. */
export const CSS_CODES = {
  'style-variable-category': {
    kind: 'refused',
    means: 'style variables under a category that is none — `colors` for `color` — which never reach the page',
    fix: 'one of `color`, `spacing`, `shadow`, `custom`'
  },
  'style-variable-name': {
    kind: 'refused',
    means:
      'a style variable whose name is no custom property’s — `--brand` or `brand color` — so `var(--…)` never reads it',
    fix: 'letters, digits, `-` and `_`, not starting with a `-`, and without the `--`: `brand-ink`, `2xl`'
  },
  'style-variable-value': {
    kind: 'refused',
    means:
      'a style variable whose value is no CSS value: empty, a number or a list — or one per scheme with a key other than `default`, `light` and `dark`, or none of them',
    fix: 'a CSS value as text — `"8px"`, never 8 — or `{ default, light?, dark? }`, each side text'
  },
  'css-value': {
    kind: 'refused',
    means: 'an empty CSS value, or one with `;` or `{}`',
    fix: 'one value per property; leave a property out instead of writing it empty'
  },
  'css-property-twice': {
    kind: 'refused',
    means: "one property written twice in a rule set — `paddingTop` beside `'padding-top'` — so one would silently win",
    fix: 'keep one'
  },
  'css-property-unknown': {
    kind: 'refused',
    means:
      "a CSS property outside Plitzi's style vocabulary — the properties the builder's style inspector edits: a typo, or standard CSS it does not edit",
    fix: "the property it suggests; standard CSS outside the vocabulary in the space's `customCss`, under the class; a custom property starts with `--`"
  },
  UNKNOWN_CSS_PROPERTY: {
    kind: 'refused',
    means: 'a property in the style document the style editor cannot read back',
    fix: 'the property it suggests'
  },
  'shorthand-ambiguous': {
    kind: 'refused',
    means:
      'a shorthand one of whose parts is a bare `var(--x)` — `background: var(--surface)` — which longhand it is depends on what the variable holds',
    fix: "the longhand it is: `'background-color': 'var(--x)'` for a colour, `'background-image'` for a gradient or a picture"
  },
  'shorthand-unread': {
    kind: 'refused',
    means:
      'a `font` shorthand with a part the expansion reads as none of its longhands — a `var()` size, a system font — or without the size and family CSS requires',
    fix: "the longhands it means: `'font-size': 'var(--size)'`, `'font-family': …`; a CSS-wide keyword (`font: inherit`) is read whole"
  },
  'style-key-unknown': {
    kind: 'refused',
    means:
      'a style holding a key that is no part of one — `slots` written inside `styles()` — beside its `css` or states',
    fix: "the element's `slots` beside its `class`, each a `styles()` of its own; a style takes `css`, `states`, `variants`, `ancestors`, `pseudos`, `conditions`"
  },
  'rule-set-mixed': {
    kind: 'refused',
    means: 'a style that writes its rules beside `states`, `variants` or `ancestors` instead of under `css`',
    fix: '`{ css: { desktop: { … } }, states: { hover: { … } } }` — the rules under `css`, each of the others beside it'
  },
  'style-state-unknown': {
    kind: 'refused',
    means: 'a state a selector does not react to',
    fix: 'one of the states it lists (`hover`, `focus`, `active`…)'
  },
  'ancestor-not-class': {
    kind: 'refused',
    means: "an ancestor condition keyed by something that is neither a class name nor `'>'` (the parent)",
    fix: "`[card.name]` for a `styles()` declaration, or `'>'` for the parent whatever it wears"
  },
  'ancestor-shape': {
    kind: 'refused',
    means:
      "an ancestor condition given keys other than `css`, `states` and `variants` — `pseudos` (an ancestor's rules reach the element, never its `::before`/`::after`) or `conditions` — which were dropped without a word",
    fix: "for `pseudos`, a custom property the ancestor's state sets — `ancestors: { [card.name]: { states: { hover: { '--fill-opacity': '1' } } } }` — read by the class's own pseudo-element: `pseudos: { before: { css: { opacity: 'var(--fill-opacity, 0.6)' } } }`; for `conditions`, the condition on the class's own `css` — `conditions: { 'motion-reduce': { css: { transition: 'none' } } }`"
  },
  'state-shape': {
    kind: 'refused',
    means: "a state given a rule set's keys (`pseudos`, `variants`, `ancestors`…): a state holds plain CSS",
    fix: "a pseudo-element's state goes under the pseudo-element — `pseudos: { before: { states: { hover: { opacity: '1' } } } }`; an ancestor's, under `ancestors`"
  },
  'popup-position-set': {
    kind: 'warned',
    means:
      "a class on a `dropdownPopup` setting where it is drawn — `position`, `top`, `left`, `right`, `bottom`, `inset` or `transform` — over the place its dropdown puts it at, at the space's root",
    fix: 'its look on the class, its place on the dropdown: `popupPlacement`, `containerTopOffset`, `containerLeftOffset`, and `popupWidth: "trigger"` for its width'
  },
  'icon-font-replaced': {
    kind: 'warned',
    means:
      "a class on a `fontAwesome` icon setting `font-family` — the icon's glyphs are Font Awesome's font, and another draws a fallback character in their place",
    fix: "the class's `font-family` on the text around the icon, never on the icon; its size and colour on the icon are fine"
  },
  'focus-on-field-box': {
    kind: 'warned',
    means:
      "a `focus` or `focus-visible` state on a text field's or a select's `input` slot — the box the field is drawn in, which never takes focus, so no ring is ever shown",
    fix: "`'focus-within'` on the same class, or the state on the `field` slot"
  },
  'heading-level-overridden': {
    kind: 'warned',
    means:
      "a markdown's or richText's `heading` slot and a level's (`heading3`) both setting one property, the general class written later in the stylesheet — the level's value is lost",
    fix: 'set the property on one of the two: the level slot for that level alone, `heading` for every heading'
  },
  'style-pseudo-unknown': {
    kind: 'refused',
    means: 'a pseudo-element a class cannot dress',
    fix: 'one of `before`, `after`, `marker`, `placeholder`, `first-letter`, `first-line`, `selection` — without the `::`'
  },
  'style-pseudo-property': {
    kind: 'refused',
    means: 'a property the pseudo-element ignores — the browser drops it without a word',
    fix: 'one it honours (`::selection` paints, `::marker` and `::placeholder` take text and font), or style the element'
  },
  'style-pseudo-content': {
    kind: 'refused',
    means:
      'a `content` CSS cannot read — text without its quotes draws nothing — or a `before`/`after` with no `content`, which is not there at all',
    fix: 'the text in quotes inside the string — `content: \'"→"\'`, `\'""\'` for an empty box — or a function such as `counter(step)`'
  },
  'style-condition-unknown': {
    kind: 'refused',
    means: "a condition a class's rules cannot hold under",
    fix: '`motion-reduce`, `motion-safe`, or a container width — `container (max-width: 30rem)`, `container card (min-width: 480px)`'
  },
  'style-part-shape': {
    kind: 'refused',
    means:
      "a condition or a pseudo-element given `variants`, `ancestors` or `conditions` — it holds its selector's own `css`, its `states` and (a condition) its `pseudos`",
    fix: "the class's own `css` under the condition — `{ 'motion-reduce': { css: { transition: 'none' } } }` drops what an ancestor's or a variant's rule would animate — or the rule under `ancestors`/`variants` at the top of the class"
  },
  'keyframes-shape': {
    kind: 'refused',
    means: 'keyframes with a name CSS does not accept or the SDK keeps for itself, or a frame that is not an offset',
    fix: "a plain name (`slide-in`), frames keyed `from`, `to` or a percentage (`'50%'`, `'0%, 100%'`)"
  },
  'animation-name-unknown': {
    kind: 'warned',
    means: '`animation-name` naming keyframes the space does not declare — nothing plays',
    fix: "declare them in the space's `keyframes`, or name one it has"
  },
  'tablet-rule-skips-mobile': {
    kind: 'warned',
    means:
      'a tablet rule phones never get — mobile inherits desktop, not tablet (a grid’s columns are left alone where the phone is not a grid)',
    fix: 'write it under `compact` (tablet and mobile together)'
  },
  'tw-unknown-class': {
    kind: 'refused',
    means: 'a class `tw()` does not know as Tailwind',
    fix: 'the class it suggests; a colour of the space through `createTw({ colors })`; any CSS as `[property:value]`'
  },
  'tw-no-equivalent': {
    kind: 'refused',
    means: 'a Tailwind class or variant with no exact equivalent in a Plitzi style (`sm:`, `dark:`, `space-x-4`)',
    fix: 'what the message names: `md:`/`lg:`/`max-md:`/`max-lg:`, a token with both themes, `gap`'
  },
  'tw-class-conflict': {
    kind: 'refused',
    means: 'two classes set the same property and neither is the narrower one (`p-2 p-4`)',
    fix: 'keep one'
  },
  'unknown-variable': {
    kind: 'warned',
    means: 'a `var(--x)` nothing in the space declares — the property it is in is dropped',
    fix: 'declare it under `variables`, fix the name, or give it a fallback: `var(--x, …)`'
  },
  'font-weight-not-loaded': {
    kind: 'warned',
    means: 'a `font-weight` no face the space loads has — the browser draws the nearest one, or fakes a bolder one',
    fix: 'the weight in the font’s `weights`, or a weight it loads'
  },
  'colour-without-dark': {
    kind: 'warned',
    means: 'a colour token with no dark value',
    fix: '`{ light, dark, default }`'
  },
  'color-variable-not-object': {
    kind: 'warned',
    means: 'a colour token written as a bare value — the builder shows no swatch for it and opens it empty',
    fix: '`{ default, light, dark }` — `plitzi space fix` and the builder’s Fix keep it as its `default`'
  },
  STYLE_WITHOUT_TAG: {
    kind: 'warned',
    means: 'style on a provider that renders no element of its own',
    fix: "`subType: 'div'` on the provider, or style its parent"
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
