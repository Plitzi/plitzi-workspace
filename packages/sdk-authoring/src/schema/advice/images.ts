import type { Suggestion } from './types';
import type { Element, Schema, Style, StyleObject, StyleValue } from '@plitzi/sdk-shared';

/**
 * How a page's pictures load, read as Lighthouse reads them: the picture a visitor waits for most asked for first, the
 * rest left until they scroll near, and each holding its room before it arrives.
 * Nothing here is wrong — the page renders as written; it arrives later, or moves as it arrives.
 *
 * Read off what the document says. Which picture is the largest a visitor sees first (Lighthouse's "Largest Contentful
 * Paint") is the browser's to measure, so it is taken to be the first picture a page draws of its own — its layouts
 * hold the shell, a logo — that is not small: no class draws it narrower than `SMALL_PX`, nor are both its declared
 * `width` and `height` under it (an avatar, an icon). A vector (`.svg`) is never the one. And only in the block the page
 * opens with (`openingOf`): a page whose hero is words alone opens on text, and the first picture of its seventh
 * section — a team's first photo — is one most visitors scroll to, not one they wait for.
 */

/** Below this, drawn or declared, a picture is an avatar or an icon: never what a visitor waits for, and light to fetch. */
const SMALL_PX = 200;
const ROOT_PX = 16;
/** The width an image is drawn at when no class gives it one: the SDK's stylesheet (`apps/sdk` `_image.scss`). */
const IMAGE_DEFAULT_PX = 140;

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

/** A plain length in px — `96px`, `6rem` — or `undefined` for anything fluid or computed. */
const pixels = (value: StyleValue | undefined): number | undefined => {
  if (typeof value === 'number') {
    return value;
  }

  const match = /^\s*(\d+(?:\.\d+)?)(px|rem)\s*$/.exec(value ?? '');
  if (!match) {
    return undefined;
  }

  return match[2] === 'px' ? Number(match[1]) : Number(match[1]) * ROOT_PX;
};

const positive = (value: unknown): number | undefined => (typeof value === 'number' && value > 0 ? value : undefined);

/** A picture as a page draws it, with what its classes say of its box. */
type Picture = {
  element: Element;
  /** Drawn inside a `list` or a `table`: once a row, however many rows the data has. */
  repeated: boolean;
  /** In the block the page opens with — what a visitor sees before they scroll. */
  opening: boolean;
  /** The width its classes fix at the desktop, in px. */
  drawnPx: number | undefined;
  /** The width a `mobile` rule fixes instead, in px. */
  drawnMobilePx: number | undefined;
  /**
   * Its classes hold its room before it arrives: an `aspect-ratio`, or a width and a height neither of them `auto`
   * (`100%` of a framed box too) — what Lighthouse counts as sized.
   */
  boxed: boolean;
  /** No class gives it a `width` at any width: it is drawn at the element's own (`IMAGE_DEFAULT_PX`), a thumbnail. */
  widthless: boolean;
};

const rulesAt = (rules: Style['platform']['desktop'], className: string): StyleObject | undefined =>
  Object.hasOwn(rules, className) && Object.hasOwn(rules[className].attributes, 'base')
    ? rules[className].attributes.base.default
    : undefined;

/** The last of its classes that sets `property` decides it, as the stylesheet's order does for one element. */
const readClasses = (
  rules: Style['platform']['desktop'],
  classes: readonly string[],
  property: string
): StyleValue | undefined =>
  classes.reduce<StyleValue | undefined>((found, name) => {
    const value = (rulesAt(rules, name) as Record<string, StyleValue | undefined> | undefined)?.[property];

    return value === undefined ? found : value;
  }, undefined);

/** Set to something that decides the box: neither left out nor `auto`. */
const decides = (value: StyleValue | undefined): boolean => {
  const text = String(value ?? '').trim();

  return text !== '' && text !== 'auto';
};

const pictureOf = (element: Element, repeated: boolean, opening: boolean, style: Style): Picture => {
  const classes = textOf(element.definition.styleSelectors.base).split(/\s+/).filter(Boolean);
  const { desktop, tablet, mobile } = style.platform;
  const width = readClasses(desktop, classes, 'width');
  const drawnPx = pixels(width);
  const mobilePx = pixels(readClasses(mobile, classes, 'width'));

  return {
    element,
    repeated,
    opening,
    drawnPx,
    drawnMobilePx: mobilePx !== drawnPx ? mobilePx : undefined,
    boxed:
      decides(readClasses(desktop, classes, 'aspect-ratio')) ||
      (decides(width) && decides(readClasses(desktop, classes, 'height'))),
    widthless: [desktop, tablet, mobile].every(rules => readClasses(rules, classes, 'width') === undefined)
  };
};

const isVector = (element: Element): boolean => /\.svg(\?|#|$)/i.test(textOf(element.attributes.src));

/** Not an avatar nor an icon: drawn, or declared both ways, at `SMALL_PX` or more — or said nothing of at all. */
const isSizeable = ({ element, drawnPx, drawnMobilePx }: Picture): boolean => {
  if (isVector(element)) {
    return false;
  }

  const drawn = Math.max(drawnPx ?? 0, drawnMobilePx ?? 0);
  if (drawnPx !== undefined && drawn < SMALL_PX) {
    return false;
  }

  const width = positive(element.attributes.width);
  const height = positive(element.attributes.height);

  return width === undefined || height === undefined || Math.max(width, height) >= SMALL_PX;
};

/** Hidden as the page opens — `visible: false`, shown later — with all it holds: not on screen when it arrives. */
const startsHidden = (element: Element): boolean =>
  element.definition.initialState?.visibility === false &&
  !(element.definition.bindings?.initialState ?? []).some(binding => binding.to === 'visibility');

const itemsOf = (flat: Schema['flat'], id: string): string[] =>
  Object.hasOwn(flat, id) ? (flat[id].definition.items ?? []) : [];

/**
 * The block a page opens with: its first child, past the wrappers that hold everything (a `main` around the page, a
 * container around that) — the hero, or whatever a visitor sees before they scroll. A block whose first child holds
 * nothing (a picture, a line of words) is itself the opening, all of it.
 */
const openingOf = (flat: Schema['flat'], pageId: string): string => {
  let block = pageId;
  while (itemsOf(flat, block).length === 1 && itemsOf(flat, itemsOf(flat, block)[0]).length > 0) {
    block = itemsOf(flat, block)[0];
  }

  const first = itemsOf(flat, block).at(0);

  return first !== undefined && itemsOf(flat, first).length > 0 ? first : block;
};

/**
 * A page's own pictures in the order it draws them — a component's as each instance places it, an element a
 * `reference` copies with it — leaving out what starts hidden. Its layouts are left to the shell they are.
 */
const picturesOf = (schema: Schema, pageId: string, style: Style): Picture[] => {
  const pictures: Picture[] = [];
  const openingId = openingOf(schema.flat, pageId);
  const walk = (
    id: string,
    flat: Schema['flat'],
    repeated: boolean,
    path: ReadonlySet<string>,
    inOpening = false
  ): void => {
    const element = flat[id] as Element | undefined;
    if (!element || startsHidden(element)) {
      return;
    }

    const opening = inOpening || (flat === schema.flat && id === openingId);
    const { type } = element.definition;
    if (type === 'image') {
      pictures.push(pictureOf(element, repeated, opening, style));
    }

    const referenceId = textOf(element.attributes.referenceId);
    if (type === 'reference' && referenceId && !path.has(referenceId)) {
      const component = element.attributes.referenceType === 'component' ? schema.components[referenceId] : undefined;
      const deeper = new Set([...path, referenceId]);
      if (component) {
        walk(component.rootId, component.flat, repeated, deeper, opening);
      } else {
        walk(referenceId, flat, repeated, deeper, opening);
      }
    }

    const inRows = repeated || type === 'list' || type === 'table';
    (element.definition.items ?? []).forEach(item => walk(item, flat, inRows, path, opening));
  };
  walk(pageId, schema.flat, false, new Set());

  return pictures;
};

const named = (ids: readonly string[]): string => {
  const shown = ids.slice(0, 6).map(id => `"${id}"`);

  return ids.length > 6 ? `${shown.join(', ')} and ${String(ids.length - 6)} more` : shown.join(', ');
};

/**
 * The first picture a page draws of its own, when nothing on the page is asked for first (`fetchPriority: 'high'`):
 * the browser fetches it with everything else, after the stylesheets and the scripts — or, `loadMode: 'lazy'`, only
 * once the layout says it is on screen. Lighthouse: "fetchpriority=high should be applied", "Largest Contentful Paint
 * image was lazily loaded". One drawn in a `list`'s rows is left out: the first row is, and every other is not.
 */
const unprioritized = (pageId: string, pictures: Picture[], first: Picture | undefined): Suggestion[] => {
  if (!first || first.repeated || pictures.some(({ element }) => element.attributes.fetchPriority === 'high')) {
    return [];
  }

  const { id } = first.element;
  const lazy = first.element.attributes.loadMode === 'lazy';

  return [
    {
      code: 'first-image-not-prioritized',
      elementIds: [id],
      saves: 0,
      message: `"${id}" is the first picture the page "${pageId}" draws, and likely the largest a visitor sees first (Lighthouse's Largest Contentful Paint)${lazy ? ", yet it waits for the layout to say it is on screen (`loadMode: 'lazy'`)" : ': the browser fetches it with everything else, after the stylesheets and scripts'}. Give it \`fetchPriority: 'high'\`${lazy ? " and `loadMode: 'eager'`" : ''} — once a page, on the picture above the fold.`
    }
  ];
};

/**
 * The pictures after a page's first, each fetched as the page opens though most are below the fold (`loadMode` left
 * `auto`): they compete with what the visitor sees first. One `eager` was chosen, and is left; so is one asked for
 * first on another page. Lighthouse: "Defer offscreen images".
 */
const eagerBelow = (pageId: string, later: Picture[]): Suggestion[] => {
  const ids = [...new Set(later.map(({ element }) => element.id))];
  if (ids.length === 0) {
    return [];
  }

  const one = ids.length === 1;

  return [
    {
      code: 'images-not-lazy',
      elementIds: ids,
      saves: 0,
      message: `${named(ids)} ${one ? 'is' : 'are'} drawn after the first picture of the page "${pageId}"${later.some(({ repeated }) => repeated) ? ', some once a row,' : ''} and fetched as the page opens all the same (\`loadMode\` left \`auto\`): ${one ? 'it competes' : 'they compete'} with what the visitor sees first for a picture most never scroll to. Give ${one ? 'it' : 'each'} \`loadMode: 'lazy'\` — or \`'eager'\`, said, for one that shows above the fold.`
    }
  ];
};

/**
 * A picture that keeps no room before it arrives: no `width` and `height` of its own, and no class holding its box (an
 * `aspect-ratio`, or a fixed width and height). The text under it jumps down when it loads — Lighthouse's "Image
 * elements do not have explicit width and height", counted in Cumulative Layout Shift.
 */
const unsized = (pictures: Picture[]): Picture[] =>
  pictures.filter(
    picture =>
      !picture.boxed &&
      !isVector(picture.element) &&
      (positive(picture.element.attributes.width) === undefined ||
        positive(picture.element.attributes.height) === undefined)
  );

/**
 * How a space's pages load their pictures (`first-image-not-prioritized`, `images-not-lazy`, `image-without-size`,
 * `image-default-width`), read
 * page by page as each draws them. A picture a component holds is said once, however many
 * pages place it — and never told to wait on one page when it is the one asked for first on another.
 */
export const suggestImages = (schema: Schema, style: Style): Suggestion[] => {
  const pages = schema.pages.map(pageId => {
    const pictures = picturesOf(schema, pageId, style);

    return { pageId, pictures, first: pictures.find(picture => picture.opening && isSizeable(picture)) };
  });
  const firsts = new Set(pages.flatMap(({ first }) => (first ? [first.element.id] : [])));
  const said = new Set<string>();
  const unsaid = (code: Suggestion['code'], id: string): boolean => {
    const key = `${code}:${id}`;
    const fresh = !said.has(key);
    said.add(key);

    return fresh;
  };

  const perPage = pages.flatMap(({ pageId, pictures, first }) => {
    // With no picture in the block it opens with, every picture of the page is one a visitor scrolls to.
    const later = pictures
      .slice(first ? pictures.indexOf(first) + 1 : 0)
      .filter(
        picture =>
          isSizeable(picture) &&
          !firsts.has(picture.element.id) &&
          (textOf(picture.element.attributes.loadMode) || 'auto') === 'auto' &&
          unsaid('images-not-lazy', picture.element.id)
      );

    return [
      ...unprioritized(pageId, pictures, first).filter(({ elementIds }) =>
        unsaid('first-image-not-prioritized', elementIds[0])
      ),
      ...eagerBelow(pageId, later),
      ...unsized(pictures)
        .filter(({ element }) => unsaid('image-without-size', element.id))
        .map(({ element }): Suggestion => ({
          code: 'image-without-size',
          elementIds: [element.id],
          saves: 0,
          message: `"${element.id}" keeps no room before its picture arrives — no \`width\` and \`height\` of its own, and no class holding its box: what is under it jumps down when it loads (Lighthouse's Cumulative Layout Shift). Give it the picture's own \`width\` and \`height\` in px (\`width: 1600, height: 1000\`: the browser keeps their ratio at whatever width its class draws it), or an \`aspect-ratio\` in its class.`
        })),
      ...pictures
        .filter(({ element, widthless }) => widthless && unsaid('image-default-width', element.id))
        .map(({ element }): Suggestion => ({
          code: 'image-default-width',
          elementIds: [element.id],
          saves: 0,
          message: `"${element.id}" is given no \`width\` by any class, so it is drawn at an image's own: ${String(IMAGE_DEFAULT_PX)}px wide, a thumbnail — its \`width\` attribute is the picture's ratio, not the width it is drawn at. Give its class the width it is drawn at: \`width: '100%'\` to fill where it sits, a length, or \`'auto'\` for the picture's own size.`
        }))
    ];
  });

  return perPage;
};
