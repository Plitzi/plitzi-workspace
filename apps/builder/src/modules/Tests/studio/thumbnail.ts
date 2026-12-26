/**
 * A picture of a page made an image, small: drawn once from the frame that shows it, and shown from then on at no cost
 * — a frame draws the whole page again each time it is. The browser draws it, from the page written into an SVG; one it
 * cannot draw whole (a file its site does not let be read) is left to its frame.
 */

export type Piece = { left: number; top: number; scale: number; width: number; height: number };

/** Drawn at twice its size: sharp on the screens that have the pixels. */
const SHARP = 2;

/** The files the pages are made of, read once each: the pictures of a space share most of theirs. */
const files = new Map<string, Promise<string>>();

const MOST_FILES = 200;

const readFile = async (url: string): Promise<string> => {
  const answer = await fetch(url);
  if (!answer.ok) {
    // Not there for the page either: it draws nothing of it. One that may not be read throws before this.
    return 'data:,';
  }

  const blob = await answer.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string); // `readAsDataURL` answers a string.
    reader.onerror = () => reject(reader.error ?? new Error(url));
    reader.readAsDataURL(blob);
  });
};

/** A file as its own text, which an image's page may hold: it reads nothing from outside. */
const fileOf = (url: string): Promise<string> => {
  if (url.startsWith('data:')) {
    return Promise.resolve(url);
  }

  const kept = files.get(url) ?? readFile(url);
  files.delete(url);
  files.set(url, kept);
  if (files.size > MOST_FILES) {
    files.delete([...files.keys()][0]);
  }

  return kept;
};

const FILE = /url\((['"]?)(?!data:|#)([^'")]+)\1\)/g;

const withFiles = async (text: string, base: string): Promise<string> => {
  const urls = [...new Set([...text.matchAll(FILE)].map(match => match[2]))];
  const read = new Map(await Promise.all(urls.map(async url => [url, await fileOf(new URL(url, base).href)] as const)));

  return text.replace(FILE, (_whole, _quote, url: string) => `url("${read.get(url) ?? url}")`);
};

/** The fonts the page drew something with: the rest are not read. */
const isDrawnWith = (page: Document, rule: CSSFontFaceRule): boolean => {
  const said = (name: string) => rule.style.getPropertyValue(name).replaceAll(/['"]/g, '').trim();

  return [...page.fonts].some(
    face =>
      face.status === 'loaded' &&
      face.family.replaceAll(/['"]/g, '') === said('font-family') &&
      (said('font-weight') || 'normal') === face.weight &&
      (said('font-style') || 'normal') === face.style &&
      (said('unicode-range') || 'U+0-10FFFF') === face.unicodeRange
  );
};

/** Whether anything on the page is what a rule is about, whatever state or part of it the rule names. */
const isUsed = (page: Document, selector: string): boolean => {
  try {
    return page.querySelector(selector.replaceAll(/::?[\w-]+(\([^()]*\))?/g, '') || '*') !== null;
  } catch {
    return true;
  }
};

/** Rules as text, their files in them — of those the page draws with. */
const rulesAsText = async (page: Document, rules: Iterable<CSSRule>, base: string): Promise<string> => {
  const written = [...rules].map(async rule => {
    const { cssText } = rule;
    if (!cssText.includes('url(')) {
      return cssText;
    }

    if (rule.constructor.name === 'CSSFontFaceRule') {
      return isDrawnWith(page, rule as CSSFontFaceRule) ? withFiles(cssText, base) : '';
    }

    if ('selectorText' in rule) {
      return isUsed(page, (rule as CSSStyleRule).selectorText) ? withFiles(cssText, base) : '';
    }

    // A group — `@layer`, `@media` —, each of its rules on its own.
    return 'cssRules' in rule
      ? `${cssText.slice(0, cssText.indexOf('{'))}{${await rulesAsText(page, (rule as CSSGroupingRule).cssRules, base)}}`
      : withFiles(cssText, base);
  });

  return (await Promise.all(written)).join('\n');
};

/** The rules of a sheet: one of another site is not read from the page, and is asked for as a file. */
const rulesIn = async (sheet: CSSStyleSheet): Promise<Iterable<CSSRule>> => {
  try {
    return sheet.cssRules;
  } catch {
    const read = new CSSStyleSheet();
    read.replaceSync(await (await fetch(sheet.href ?? '')).text());

    return read.cssRules;
  }
};

const rulesOf = async (page: Document): Promise<string> => {
  const sheets = [...page.styleSheets].map(async sheet =>
    rulesAsText(page, await rulesIn(sheet), sheet.href ?? page.baseURI)
  );

  return (await Promise.all(sheets)).join('\n');
};

/** How far a `sticky` element is from where it would be on a page not scrolled, which the image's is not. */
const stuckBy = (node: HTMLElement): { left: number; top: number } => {
  const stuck = node.getBoundingClientRect();
  const { position } = node.style;
  node.style.setProperty('position', 'static', 'important');
  const flat = node.getBoundingClientRect();
  node.style.position = position;

  return { left: stuck.left - flat.left, top: stuck.top - flat.top };
};

/** The page as it stands in its frame, scrolled, as a page of its own that stands so without being scrolled. */
const standing = (page: Document, view: Window): HTMLElement => {
  const root = page.documentElement;
  const copy = root.cloneNode(true) as HTMLElement; // A clone is what it was cloned from.
  const nodes = [...root.querySelectorAll<HTMLElement>('*')];
  const copies = [...copy.querySelectorAll<HTMLElement>('*')];
  const copyOf = new Map(nodes.map((node, at) => [node, copies[at]]));

  for (const animation of page.getAnimations()) {
    // What goes with the scroll stands where the scroll left it.
    const effect = animation.effect as KeyframeEffect | null;
    const target = effect?.target as HTMLElement | null | undefined;
    const to = target && !effect?.pseudoElement ? copyOf.get(target) : undefined;
    if (animation.timeline !== page.timeline && effect && target && to) {
      const now = view.getComputedStyle(target);
      to.style.setProperty('animation', 'none', 'important');
      effect
        .getKeyframes()
        .flatMap(frame => Object.keys(frame))
        .filter(name => !['offset', 'computedOffset', 'easing', 'composite'].includes(name))
        .map(name => name.replaceAll(/[A-Z]/g, letter => `-${letter.toLowerCase()}`))
        .forEach(name => to.style.setProperty(name, now.getPropertyValue(name)));
    }
  }

  if (view.scrollX !== 0 || view.scrollY !== 0) {
    nodes
      .filter(node => view.getComputedStyle(node).position === 'sticky')
      .forEach(node => {
        const { left, top } = stuckBy(node);
        copyOf.get(node)?.style.setProperty('position', 'relative', 'important');
        Object.assign(copyOf.get(node)?.style ?? {}, {
          inset: 'auto',
          left: `${String(left)}px`,
          top: `${String(top)}px`
        });
      });
  }

  const body = copy.querySelector('body');
  if (body && view.getComputedStyle(page.body).position === 'static') {
    body.style.position = 'relative';
  }

  if (body) {
    Object.assign(body.style, { left: `${String(-view.scrollX)}px`, top: `${String(-view.scrollY)}px` });
  }

  // A page's colour fills its window; in an image, only its own box.
  const colours = [root, page.body].map(node => view.getComputedStyle(node).backgroundColor);
  copy.style.minHeight = '100%';
  copy.style.backgroundColor = colours.find(colour => !/^(transparent|rgba\(.*, 0\))$/.test(colour)) ?? '#fff';

  return copy;
};

/** The page of `frame` as an SVG that needs nothing from outside. */
export const pageAsSvg = async (page: Document, view: Window): Promise<string> => {
  const copy = standing(page, view);
  const images = [...page.images];
  await Promise.all([
    ...[...copy.querySelectorAll('img')].map(async (to, at) => {
      const { currentSrc } = images[at];
      to.removeAttribute('srcset');
      to.removeAttribute('loading');
      to.closest('picture')
        ?.querySelectorAll('source')
        .forEach(source => source.remove());
      if (currentSrc) {
        to.setAttribute('src', await fileOf(currentSrc));
      }
    }),
    ...[...copy.querySelectorAll('[style*="url("]')].map(async to =>
      to.setAttribute('style', await withFiles(to.getAttribute('style') ?? '', page.baseURI))
    )
  ]);
  copy.querySelectorAll('style, link, meta, title').forEach(node => node.remove());
  const style = page.createElement('style');
  style.textContent = await rulesOf(page);
  copy.querySelector('head')?.append(style);
  const size = `width="${String(view.innerWidth)}" height="${String(view.innerHeight)}"`;

  return `<svg xmlns="http://www.w3.org/2000/svg" ${size}><foreignObject ${size}>${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
};

/** The piece of the page of `frame` a small picture shows, as an image; none where it cannot be drawn whole. */
export const thumbnailOf = async (frame: HTMLIFrameElement, piece: Piece): Promise<string | undefined> => {
  const { contentDocument: page, contentWindow: view } = frame;
  if (!page || !view) {
    return undefined;
  }

  try {
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await pageAsSvg(page, view))}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = piece.width * SHARP;
    canvas.height = piece.height * SHARP;
    const drawn = canvas.getContext('2d');
    drawn?.scale(piece.scale * SHARP, piece.scale * SHARP);
    drawn?.drawImage(image, -piece.left, -piece.top);

    return drawn ? canvas.toDataURL('image/webp', 0.9) : undefined;
  } catch {
    // Its frame goes on showing it.
    return undefined;
  }
};
