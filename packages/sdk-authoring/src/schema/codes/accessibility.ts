import type { AuthoringCodeEntry } from './entry';

/** Accessibility. */
export const ACCESSIBILITY_CODES = {
  'control-without-name': {
    kind: 'warned',
    means: 'a button, a link or a disclosure’s summary with no words, or a field nothing names',
    fix: '`label` on the control (a button’s `title` adds the tooltip), `label` (with `hideLabel: true`) on the field'
  },
  'embed-without-title': {
    kind: 'warned',
    means: 'an `embed` with no `title` — a frame a screen reader cannot describe',
    fix: 'say what it shows in `title`'
  },
  'image-without-alt': {
    kind: 'warned',
    means:
      'an image that is not `decorative` and has no `alt` (an empty `alt` included), or a picture a `markdown` draws with its brackets empty (`![]`)',
    fix: 'say what it shows, or `decorative: true` — HTML\'s `alt=""`; a second copy of a named picture (a marquee\'s loop) is made decorative by its fix'
  },
  'click-on-static-element': {
    kind: 'warned',
    means: 'a click flow on a container, text, heading, image or list item — no keyboard reaches it',
    fix: 'the flow on a `button` (it holds children) or a `link`'
  },
  'label-ignored': {
    kind: 'warned',
    means: 'a `label` on a container whose tag is named by what it holds (`li`, a heading)',
    fix: 'the words inside, or a landmark tag (`nav`, `section`…)'
  },
  'dropdown-without-control': {
    kind: 'warned',
    means: 'a dropdown opened from a box or an icon — no keyboard opens it',
    fix: 'a `button` as what opens it (`title` if it is only an icon)'
  },
  'control-in-decorative': {
    kind: 'warned',
    means: 'a control inside a `decorative` container — Tab lands on something nothing announces',
    fix: 'move it out of the illustration'
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
