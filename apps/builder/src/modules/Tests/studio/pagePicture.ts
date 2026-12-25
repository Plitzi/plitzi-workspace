import { canvasElementOf, withoutRing } from './spotlight';

import type { SpotlightTone } from './spotlight';

/**
 * The page as it was at a step of a test, kept to be seen again: the page's own document, copied as it stands — what
 * its fields hold, where it is scrolled — with nothing in it that runs. Drawn small beside the step, or whole in the
 * canvas' place. One the server took is an image.
 */

export type Box = { left: number; top: number; width: number; height: number };

export type PagePicture =
  | {
      kind: 'page';
      head: string;
      body: string;
      /** The window it was drawn in, and how far down and across the page was. */
      width: number;
      height: number;
      scroll: { left: number; top: number };
      /** The element the step is about, where it was in that window; none for a step about the page. */
      spot?: Box;
      /** Whether its words are in its middle, as a button's are. */
      centred: boolean;
      tone: SpotlightTone;
    }
  | { kind: 'image'; src: string };

/** What runs, or is another document: a picture holds neither. */
const LIVE = 'script, noscript, iframe, object, embed, template';

/** What a visitor filled in is the field's property: a copy reads its attributes. */
const copyField = (from: Element, to: Element): void => {
  if (from.localName === 'textarea') {
    to.textContent = (from as HTMLTextAreaElement).value;
  } else if (from.localName === 'option') {
    to.toggleAttribute('selected', (from as HTMLOptionElement).selected);
  } else if (from.localName === 'input') {
    const input = from as HTMLInputElement;
    to.toggleAttribute('checked', input.checked);
    // A secret typed is as many dots, never the secret.
    to.setAttribute('value', input.type === 'password' ? '•'.repeat(input.value.length) : input.value);
  }
};

/** What a canvas had drawn, as an image: one holding another site's picture cannot be read, and stays empty. */
const copyDrawing = (from: Element, to: Element): void => {
  try {
    const image = from.ownerDocument.createElement('img');
    image.src = (from as HTMLCanvasElement).toDataURL();
    image.className = from.getAttribute('class') ?? '';
    image.style.cssText = (from as HTMLCanvasElement).style.cssText;
    to.replaceWith(image);
  } catch {
    to.replaceChildren();
  }
};

/** Rules written into a sheet from code are in no text: read from the sheet. */
const copyStyle = (from: Element, to: Element): void => {
  const { sheet } = from as HTMLStyleElement;
  if (!from.textContent.trim() && sheet) {
    to.textContent = [...sheet.cssRules].map(rule => rule.cssText).join('\n');
  }

  to.textContent = to.textContent.replaceAll('</', '<\\/');
};

/** Each kind of element whose copy is not the whole of it, copied by hand. */
const COPIED: [string, (from: Element, to: Element) => void][] = [
  ['input, textarea, option', copyField],
  ['style', copyStyle],
  ['canvas', copyDrawing]
];

const boxOf = (node: Element | undefined): Box | undefined => {
  const box = node?.getBoundingClientRect();

  return box && box.width > 0 && box.height > 0
    ? { left: box.left, top: box.top, width: box.width, height: box.height }
    : undefined;
};

/** The page as it is now, with the element `target` names marked in `tone`. */
export const takePicture = (
  document: Document | null | undefined,
  target: string | undefined,
  tone: SpotlightTone
): PagePicture | undefined => {
  const view = document?.defaultView;
  if (!document || !view) {
    return undefined;
  }

  const root = document.documentElement;
  const copy = root.cloneNode(true) as HTMLElement; // A clone is what it was cloned from.
  for (const [selector, copied] of COPIED) {
    const from = [...root.querySelectorAll(selector)];
    [...copy.querySelectorAll(selector)].forEach((to, at) => copied(from[at], to));
  }

  copy.querySelectorAll(LIVE).forEach(node => node.remove());
  copy.querySelectorAll('[autoplay]').forEach(node => node.removeAttribute('autoplay'));
  const head = copy.querySelector('head');
  const body = copy.querySelector('body');
  if (!head || !body) {
    return undefined;
  }

  withoutRing(copy);
  const about = target === undefined ? undefined : canvasElementOf(document, target);
  const spot = boxOf(about);
  const opening = (copy.cloneNode(false) as HTMLElement).outerHTML.replace(/<\/html>$/, '');

  return {
    kind: 'page',
    head: `<!doctype html>${opening}${head.outerHTML}`,
    body: `${body.outerHTML}</html>`,
    width: view.innerWidth,
    height: view.innerHeight,
    scroll: { left: view.scrollX, top: view.scrollY },
    ...(spot ? { spot } : {}),
    centred: about !== undefined && view.getComputedStyle(about).textAlign === 'center',
    tone
  };
};

/** The narrowest and the widest piece of a page shown small: less says nothing of where it is, more is not read. */
const PIECE = 420;
const WIDEST = 640;

/**
 * What of a page a small picture shows, and how small: the element it is about with room around it — words too
 * wide to be read from where they are — or the middle of the page's top.
 */
export const cropOf = (
  { width, height, spot, centred = false }: { width: number; height: number; spot?: Box; centred?: boolean },
  box: { width: number; height: number }
): { scale: number; left: number; top: number } => {
  const ratio = box.width / box.height;
  const wanted = spot ? Math.max(PIECE, spot.width * 1.3, spot.height * 1.3 * ratio) : WIDEST;
  const piece = Math.min(width, wanted, WIDEST);
  const tall = piece / ratio;
  const within = (at: number, most: number): number => Math.max(0, Math.min(at, Math.max(0, most)));
  const from = (at: number, size: number, shown: number): number =>
    centred ? at + size / 2 - shown / 2 : Math.min(at + size / 2 - shown / 2, at - shown * 0.05);

  return {
    scale: box.width / piece,
    left: within(spot ? from(spot.left, spot.width, piece) : (width - piece) / 2, width - piece),
    top: within(spot ? from(spot.top, spot.height, tall) : 0, height - tall)
  };
};

type Size = { width: number; height: number };

/** The size a page takes shown whole in a room. */
export const fitted = (page: Size, room: Size): Size => {
  const scale = Math.min(room.width / page.width, room.height / page.height);

  return { width: page.width * scale, height: page.height * scale };
};
