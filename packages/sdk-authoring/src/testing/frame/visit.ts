import { createFrameClock } from './clock';
import { createFramePage } from './framePage';
import { createFrameNetwork } from './network';

import type { E2ePage, PageWindow } from '../e2e';

/**
 * A visitor's tab in a frame: a page that goes to addresses, back and again, with a clock and answers of its own — what
 * the builder's canvas, which is the editor's page, cannot do. The pages it opens say each window as it is made
 * (`born`, before any script of theirs), which is when its clock is held and what it asks is watched.
 */

/** The longest a page is waited for before it counts as answering nothing. */
const PAGE_MS = 30_000;

export interface FrameVisitOptions {
  frame: HTMLIFrameElement;
  /** The address a page is opened at, for one that needs more than its path: what names the draft it is drawn from. */
  addressOf?: (url: string) => string;
  /** The same undone: the address as a visitor would read it. */
  shownAs?: (address: string) => string;
}

export interface FrameVisit {
  page: E2ePage;
  /** Called by each page of the frame with its window, first thing in its head. */
  born: (view: PageWindow) => void;
}

/** A page's dialogs answered as nobody would: one left open holds the page, and the journey, for good. */
const dismissDialogs = (view: PageWindow): void => {
  Object.assign(view, { alert: () => undefined, confirm: () => false, prompt: () => null, print: () => undefined });
};

const withoutHash = (url: string): string => url.replace(/#.*$/, '');

/** A visitor's tab in `frame`: its page, to play a journey on, and what each page it opens says its window to. */
export const createFrameVisit = ({
  frame,
  addressOf = url => url,
  shownAs = url => url
}: FrameVisitOptions): FrameVisit => {
  const clock = createFrameClock();
  const network = createFrameNetwork();
  let arriving: (() => void) | undefined;

  const view = (): PageWindow | undefined => frame.contentDocument?.defaultView ?? undefined;

  /** Goes somewhere and waits until its document is in: whether one this page may read came. */
  const gone = (go: () => void): Promise<true | null> =>
    new Promise(resolve => {
      const settle = (): void => {
        clearTimeout(late);
        frame.removeEventListener('load', settle);
        arriving = undefined;
        resolve(view() ? true : null);
      };
      const late = setTimeout(settle, PAGE_MS);
      arriving = settle;
      frame.addEventListener('load', settle);
      go();
    });

  const goto = (url: string): Promise<true | null> => {
    const address = addressOf(url);
    const here = view()?.location;
    if (here && address.includes('#') && withoutHash(here.href) === withoutHash(address)) {
      here.assign(address);

      return Promise.resolve(true);
    }

    return gone(() => {
      if (here && here.href !== 'about:blank') {
        here.assign(address);
      } else {
        frame.src = address;
      }
    });
  };

  /** Back as a browser's button goes: to the entry before, drawn again or moved to by the page itself. */
  const goBack = (): Promise<true | null> => {
    const window = view();
    const navigation: unknown = window ? Reflect.get(window, 'navigation') : undefined;
    // Asked first: past the frame's own first page, back would take the page around it away.
    if (
      !window ||
      (typeof navigation === 'object' && navigation !== null && Reflect.get(navigation, 'canGoBack') === false)
    ) {
      return Promise.reject(new Error('there is no page before this one to go back to'));
    }

    return gone(() => {
      window.addEventListener('popstate', () => arriving?.(), { once: true });
      window.history.back();
    });
  };

  /** Loaded again from the address it is at: a link moved the page off what names its draft, and it goes with it. */
  const reload = (): Promise<true | null> =>
    gone(() => {
      const here = view()?.location;
      const address = here && addressOf(here.href);
      if (here && address !== here.href) {
        here.replace(address ?? here.href);
      } else {
        here?.reload();
      }
    });

  const page = createFramePage({
    view,
    address: () => {
      const { pathname, search } = new URL(shownAs(view()?.location.href ?? frame.src));

      return `${pathname}${search}`;
    },
    goto,
    goBack,
    reload,
    on: network.on,
    off: network.off,
    route: network.route,
    clock: { install: clock.install, runFor: clock.runFor },
    setViewportSize: ({ width, height }) => {
      Object.assign(frame.style, { width: `${String(width)}px`, height: `${String(height)}px` });

      return Promise.resolve();
    },
    // The browser's own, as it was opened: a page cannot say the scheme of another it draws.
    emulateMedia: () => Promise.resolve()
  });

  return {
    page,
    born: made => {
      dismissDialogs(made);
      clock.hold(made);
      network.watch(made);
      made.document.addEventListener('DOMContentLoaded', () => arriving?.(), { once: true });
    }
  };
};
