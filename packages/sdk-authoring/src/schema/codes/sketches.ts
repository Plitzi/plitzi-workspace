import type { AuthoringCodeEntry } from './entry';

/**
 * Sketches (`docs/en/sketches.md`): what a page of a sketch is made of — refused for anyone, whatever an
 * intent says — and how it reads and will convert — warned, and refused of an agent unless the object carries an intent
 * for that code.
 */
export const SKETCH_CODES = {
  'sketch-parent': {
    kind: 'refused',
    means: 'a layer or object held by something that is not its page or a layer of it — or inside itself',
    fix: "its page's id, or a layer's (`plitzi://sketches/{env}/{id}/pages/{page}` lists them)"
  },
  'sketch-node-unknown': {
    kind: 'refused',
    means: 'an operation naming a layer or object the page does not have',
    fix: "an id from the page's lines"
  },
  'sketch-page-unknown': {
    kind: 'refused',
    means: 'a page, note, reference or flow the sketch does not have',
    fix: "an id from the sketch's lines"
  },
  'sketch-stale': {
    kind: 'refused',
    means: 'a write made against an older version of an object: someone changed it since it was read',
    fix: 'read the page again and write against what is there now'
  },
  'sketch-unreadable': {
    kind: 'refused',
    means:
      'a page of the sketch kept in a shape this version cannot read: nothing else is written to the sketch while it is there',
    fix: 'delete that page — `plitzi space sketch delete <sketch> --page <page> --yes`, or from the sketch in the builder'
  },
  'sketch-size': {
    kind: 'refused',
    means: 'a box with no size, or a number that is not finite',
    fix: 'a width and a height of at least 1px'
  },
  'sketch-limit': {
    kind: 'refused',
    means:
      'past what one sketch holds: its surface, the layers and objects of a page, its pages, the depth of layers or the length of words',
    fix: 'fewer — or another page or sketch; the refusal says what is used and what is left'
  },
  'sketch-token': {
    kind: 'refused',
    means: 'a colour, font or shadow named as a token the space does not have',
    fix: "one of the space's tokens (the refusal lists the nearest), or a value: `#1e3a8a`"
  },
  'sketch-class': {
    kind: 'refused',
    means: 'a class the space does not have',
    fix: "one of the space's classes, or a look of the object's own"
  },
  'sketch-component': {
    kind: 'refused',
    means: 'a component the space does not have, or a prop it does not declare',
    fix: "one of the space's components and its declared props"
  },
  'sketch-picture': {
    kind: 'refused',
    means: 'a picture the sketch does not keep',
    fix: "a picture placed on the sketch, or one of the space's media by its address (`src`)"
  },
  'sketch-link': {
    kind: 'refused',
    means: 'a link to a page that is not in the same sketch',
    fix: 'a page of this sketch — a link never leaves its sketch'
  },
  'sketch-arranged-position': {
    kind: 'refused',
    means: 'a member of a column, row or grid layer given a place of its own',
    fix: 'x and y 0 — the layer places it; or a free layer'
  },
  'sketch-data': {
    kind: 'refused',
    means: 'words bound to data (`{{ … }}`): a sketch is static',
    fix: "the words as they should read; wiring is done on the space's page once it is one"
  },
  'sketch-converted': {
    kind: 'refused',
    means: '`converted` names both a page and a component of the space, or neither',
    fix: 'one of the two: `spacePageId` for the page it was made, `componentId` for the component it was made or written into'
  },
  'sketch-field': {
    kind: 'refused',
    means: "a field the object's kind does not carry — a picture on a heading, a placeholder on a button",
    fix: 'the fields its kind takes: words for text kinds, a picture or `src` and `alt` for an image'
  },
  'sketch-text-overflow': {
    kind: 'warned',
    means: 'words that do not fit their box at their size',
    fix: 'a larger box, fewer words, or a smaller size'
  },
  'sketch-covered': {
    kind: 'warned',
    means: 'words covered by another object above them',
    fix: 'move one, or send the cover back; an intent when it overlaps on purpose'
  },
  'sketch-outside': {
    kind: 'warned',
    means: 'an object outside its layer or its page, cut where it leaves it',
    fix: 'inside, or a larger layer; an intent when it bleeds off the edge on purpose'
  },
  'sketch-small-control': {
    kind: 'warned',
    means: 'a button, link or field smaller than 44px each way: hard to press',
    fix: 'at least 44px high and wide'
  },
  'sketch-no-words': {
    kind: 'warned',
    means: 'a button or link with no words, or an image without words for people who cannot see it',
    fix: 'its words, or the image\'s `alt` ("" for one that only decorates, said on purpose with an intent)'
  },
  'sketch-contrast': {
    kind: 'warned',
    means: 'words under 4.5:1 against what is behind them',
    fix: 'a darker or lighter colour, or another ground'
  },
  'sketch-blurred': {
    kind: 'warned',
    means: 'a picture shown larger than it was kept: it blurs',
    fix: 'smaller, or a larger picture'
  },
  'sketch-not-token': {
    kind: 'warned',
    means: "a colour picked by hand that is all but one of the space's tokens",
    fix: 'the token by its name, so the page follows the design and both schemes'
  },
  'sketch-positioned': {
    kind: 'warned',
    means:
      'a free layer whose layers and objects overlap: it converts with each where it was drawn, and does not adapt at phone width',
    fix: 'move them apart, so what shares a height reads as a row that stacks on a phone; an intent when they overlap on purpose'
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
