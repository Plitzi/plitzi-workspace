import { createFramePage, waitForSelectorIn } from '@plitzi/sdk-authoring';

import type { E2ePage, PageWindow } from '@plitzi/sdk-authoring';

/**
 * The builder's canvas as the page an e2e test is played on: the player of a frame's page (`createFramePage`, which the
 * server's test page plays with too), over the canvas' iframe.
 *
 * The canvas is the editor's own page, not a tab of its own: what needs one — reloading, a held clock, the space's
 * actions answered by the test — is the server's run's, and said so.
 */

export type CanvasPageOptions = {
  iframe: HTMLIFrameElement;
  /** Opens a path of the space in the canvas, as a link in it does. */
  navigate: (path: string) => void;
  back: () => void;
  /** The canvas drawn at a width: the builder's device. */
  resize: (width: number) => void;
  scheme: (scheme: 'light' | 'dark') => void;
  /** Where the page is, its path and query: the canvas' window is the builder's own, and says the editor's. */
  address: () => string;
};

/** The path and query of the page on the canvas, from the address the builder says it has (`navigation.href`). */
export const addressOf = (href: string | undefined): string => {
  const url = href === undefined ? undefined : URL.parse(href);

  return url ? `${url.pathname}${url.search}` : '/';
};

/** What only a page of its own plays: the canvas cannot. */
export const playedOnServer = (what: string): Error =>
  new Error(`${what} needs its own browser. Press “Run on the server” to play this test`);

/** How long the canvas takes to start drawing the page it was sent to, and the longest it is waited for. */
const TURN_MS = 50;
const DRAWN_MS = 10_000;

export const createCanvasPage = ({ iframe, navigate, back, resize, scheme, address }: CanvasPageOptions): E2ePage => {
  const view = (): PageWindow | undefined => iframe.contentDocument?.defaultView ?? undefined;
  const moved = async (go: () => void): Promise<true> => {
    go();
    await new Promise(resolve => setTimeout(resolve, TURN_MS));
    await waitForSelectorIn(view, '[data-plitzi-el]', DRAWN_MS);

    return true;
  };

  return createFramePage({
    view,
    address,
    goto: url => {
      const { pathname, search } = new URL(url);

      return moved(() => navigate(`${pathname}${search}`));
    },
    goBack: () => moved(back),
    reload: () => Promise.reject(playedOnServer('Reloading the page')),
    // The canvas asks nothing a page would wait for: the editor's own requests are not the page's.
    on: () => undefined,
    off: () => undefined,
    route: () => Promise.reject(playedOnServer("Answering the space's actions")),
    setViewportSize: ({ width }) => {
      resize(width);

      return Promise.resolve();
    },
    emulateMedia: ({ colorScheme }) => {
      scheme(colorScheme);

      return Promise.resolve();
    },
    clock: {
      install: () => Promise.reject(playedOnServer("Holding the page's clock")),
      runFor: () => Promise.reject(playedOnServer("Moving the page's clock"))
    }
  });
};
