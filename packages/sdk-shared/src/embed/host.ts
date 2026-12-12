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
  | { type: 'scroll'; top: number; path: string; found: boolean };

/**
 * What the site framing the page may ask of it, posted to the page as `{ source: 'plitzi', type, ... }`: scroll to a
 * place — the builder keeping the draft and a branch level as either scrolls. Heard from that site alone.
 */
export type EmbedCommand = { type: 'scroll-to'; top: number };

/** The page's scroll stays a page's: never past what a page could be, nor anything but a number. */
const MOST_SCROLL = 1_000_000;

/** What of a message posted to the page is a command, checked field by field; nothing else is. */
export const embedCommandOf = (data: unknown): EmbedCommand | undefined => {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const { source, type, top } = data as Record<string, unknown>;
  if (source !== EMBED_SOURCE || type !== 'scroll-to' || typeof top !== 'number' || !Number.isFinite(top)) {
    return undefined;
  }

  return { type, top: Math.min(Math.max(top, 0), MOST_SCROLL) };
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
