/**
 * What a page embedded in another site tells that site — a salon's booking in the salon's own website: how tall it is,
 * so the frame grows with it, and what happened in it (`hostAction`: a booking made). Only a site the server lets frame
 * the page (`server.embed.origins`), by its origin: never `*`, so what is said reaches no site it was not meant for.
 *
 * Every message is `{ source: 'plitzi', type, ... }`; the site listens with `window.addEventListener('message', …)` and
 * checks `event.origin` is the page's.
 */

export const EMBED_SOURCE = 'plitzi';

export type EmbedMessage =
  | { type: 'resize'; height: number }
  | { type: 'action'; action: string; value?: unknown }
  /**
   * Where the page is scrolled to, which page it is, and whether it was found — not the space's "not found" page: what
   * keeps two frames level and on the same page (the builder's comparison).
   */
  | { type: 'scroll'; top: number; path: string; found: boolean }
  /** Which of the elements it was asked to mark (`highlight`) are on the page now: what the builder lists apart. */
  | { type: 'highlighted'; found: string[] };

/**
 * What the site framing the page may ask of it, posted to the page as `{ source: 'plitzi', type, ... }` — the builder
 * setting the draft and a branch against each other — heard from that site alone:
 * - `scroll-to` — scroll to a place, keeping the two level as either scrolls;
 * - `scrollbar` — hide the page's own scrollbar (the builder draws one on the outer edge) or show it again;
 * - `highlight` — outline these elements, by their names (none: no outline): what the branch changes;
 * - `reveal` — bring this element into view, in the middle of the frame;
 * - `still` — hold the page still: no motion, animation or transition — each at its end — nor the platform's badge
 *   over it: what a difference of two frames shows is then what differs, not the moment each is at.
 */
export type EmbedCommand =
  | { type: 'scroll-to'; top: number }
  | { type: 'scrollbar'; hidden: boolean }
  | { type: 'highlight'; ids: string[] }
  | { type: 'reveal'; id: string }
  | { type: 'still'; on: boolean };

/** The page's scroll stays a page's: never past what a page could be, nor anything but a number. */
const MOST_SCROLL = 1_000_000;

/** How many elements one `highlight` marks at most: what a branch changes on a page, never a page's every element. */
export const MOST_HIGHLIGHTED = 200;

/** An element's name as the page knows it — letters, digits, `-` and `_` — and nothing that could be read as CSS. */
const ELEMENT_NAME = /^[A-Za-z0-9_-]{1,128}$/;

/** What of a message posted to the page is a command, checked field by field; nothing else is. */
export const embedCommandOf = (data: unknown): EmbedCommand | undefined => {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const { source, type, top, hidden, ids, id, on } = data as Record<string, unknown>;
  if (source !== EMBED_SOURCE) {
    return undefined;
  }

  if (type === 'scroll-to') {
    return typeof top === 'number' && Number.isFinite(top)
      ? { type, top: Math.min(Math.max(top, 0), MOST_SCROLL) }
      : undefined;
  }

  if (type === 'scrollbar') {
    return typeof hidden === 'boolean' ? { type, hidden } : undefined;
  }

  if (type === 'highlight') {
    return Array.isArray(ids) &&
      ids.length <= MOST_HIGHLIGHTED &&
      ids.every(each => typeof each === 'string' && ELEMENT_NAME.test(each))
      ? { type, ids: ids as string[] }
      : undefined;
  }

  if (type === 'still') {
    return typeof on === 'boolean' ? { type, on } : undefined;
  }

  if (type === 'reveal') {
    return typeof id === 'string' && ELEMENT_NAME.test(id) ? { type, id } : undefined;
  }

  return undefined;
};

/** Where the page is told it is framed: the browser's own list of the sites above it, else the referrer's origin. */
const framingOrigin = (view: Window): string | undefined => {
  // Firefox lists none (`ancestorOrigins` is not there): the referrer is what it says.
  if ('ancestorOrigins' in view.location && view.location.ancestorOrigins.length > 0) {
    return view.location.ancestorOrigins[0];
  }

  try {
    return view.document.referrer ? new URL(view.document.referrer).origin : undefined;
  } catch {
    return undefined;
  }
};

/** Whether `origin` is one `frame-ancestors` names: exactly, `*`, or a sub-domain of a `https://*.example.com`. */
const allowed = (origin: string, sources: readonly string[]): boolean =>
  sources.some(source => {
    if (source === '*' || source === origin) {
      return true;
    }

    const wildcard = /^(https?:\/\/)\*\.(.+)$/.exec(source);

    return wildcard !== null && origin.startsWith(wildcard[1]) && origin.endsWith(`.${wildcard[2]}`);
  });

/** The site framing the page in `view`, when it is one the page may tell; nothing otherwise. */
export const embedTargetOf = (origins: readonly string[], view: Window): string | undefined => {
  const origin = framingOrigin(view);

  return origin !== undefined && allowed(origin, origins) ? origin : undefined;
};

let connected: { view: Window; origin: string } | undefined;

/**
 * Connects the page to the site framing it — `origins`, the server's `server.embed.origins` — or disconnects it with
 * none. Answers whether it is connected: a frame of a site the page may not tell is said once, and told nothing.
 */
export const connectEmbedHost = (origins: readonly string[] | undefined, view?: Window): boolean => {
  connected = undefined;
  if (!origins || !view || view.parent === view) {
    return false;
  }

  const origin = embedTargetOf(origins, view);
  if (origin === undefined) {
    console.warn(
      `[embed] this page is framed by a site it may not tell what happens in it: it tells ${origins.join(', ')} alone`
    );

    return false;
  }

  connected = { view, origin };

  return true;
};

/**
 * Hears what the site framing the page asks (`EmbedCommand`): that site alone — posted from the page's own parent, at
 * the origin it was connected to — never another site, nor a frame inside the page. Answers how to stop; nothing is
 * heard while the page is not connected.
 */
export const listenToEmbedHost = (onCommand: (command: EmbedCommand) => void): (() => void) => {
  if (!connected) {
    return () => undefined;
  }

  const { view, origin } = connected;
  const listener = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== view.parent) {
      return;
    }

    const command = embedCommandOf(event.data);
    if (command) {
      onCommand(command);
    }
  };
  view.addEventListener('message', listener);

  return () => view.removeEventListener('message', listener);
};

/** Tells the site framing the page `message` — and answers whether there is one to tell. */
export const tellEmbedHost = (message: EmbedMessage): boolean => {
  if (!connected) {
    return false;
  }

  connected.view.parent.postMessage({ source: EMBED_SOURCE, ...message }, connected.origin);

  return true;
};
