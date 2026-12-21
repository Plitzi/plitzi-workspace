import { useEffect } from 'react';

import type { ScrollStepBehavior, ScrollStepPosition } from '@plitzi/sdk-shared/helpers';

/** How long a fragment waits for its element: a section behind a provider appears once its data does. */
export const HASH_WAIT_MS = 3000;

/** What tells that somebody has started moving on their own — past that, landing them somewhere would be a jolt. */
export const OWN_SCROLL_EVENTS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

/** The id a fragment names: `#caf%C3%A9` is `café`, and one that does not decode is taken as written. */
const idOf = (hash: string): string => {
  const raw = hash.replace(/^#/, '');
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

/** The window a space is drawn in: the page's own, or the builder's canvas — an iframe its code does not run in. */
export type SpaceView = () => Window | null | undefined;

const ownWindow: SpaceView = () => (typeof window === 'undefined' ? undefined : window);

/**
 * The element a fragment names in `view`'s document, scrolled to as the link said (`behavior`, `block`) — `auto` as the
 * document's `scroll-behavior` says; the section's `scroll-margin-top` keeps it clear of a fixed header.
 */
const scrollToAnchor = (
  view: Window,
  id: string,
  how: { behavior: ScrollStepBehavior; block: ScrollStepPosition }
): boolean => {
  const element = view.document.getElementById(id);
  element?.scrollIntoView(how);

  return element !== null;
};

/** Scrolls this page to the section a fragment names, for whoever has no router to land on it with. */
export const scrollToSection = (
  hash: string,
  { behavior = 'auto', block = 'start' }: { behavior?: ScrollStepBehavior; block?: ScrollStepPosition } = {}
): boolean => {
  const view = ownWindow();

  return view ? scrollToAnchor(view, idOf(hash), { behavior, block }) : false;
};

/**
 * Lands on the element a URL's `#fragment` names, after each navigation that carries one — on arrival too.
 *
 * The browser does this by itself only for a page it loaded whole, and only for what is in it at that moment: a
 * client-side navigation never asks it to, and a section that renders once its data arrives is not there yet. So the
 * element is looked for now and, if absent, as the page fills in, for {@link HASH_WAIT_MS}; somebody who scrolls in the
 * meantime has gone somewhere else, and is left there. `navigationKey` makes a second click on the same link land again.
 * `view` is the window the space is drawn in — the builder's canvas, whose code runs in the builder's window, looked
 * for the section in the builder's document and never found it. `behavior` and `block` are the link's (`SectionScroll`).
 */
export const useScrollToHash = ({
  hash,
  navigationKey,
  enabled,
  view = ownWindow,
  behavior = 'auto',
  block = 'start'
}: {
  hash: string;
  navigationKey?: string;
  enabled: boolean;
  view?: SpaceView;
  behavior?: ScrollStepBehavior;
  block?: ScrollStepPosition;
}): void => {
  useEffect(() => {
    const id = idOf(hash);
    const into = view();
    const how = { behavior, block };
    if (!enabled || !id || !into || scrollToAnchor(into, id, how)) {
      return undefined;
    }

    // One abort ends the wait however it ends: found, timed out, the person moved, or the page went away.
    const controller = new AbortController();
    const observer = new MutationObserver(() => {
      if (scrollToAnchor(into, id, how)) {
        controller.abort();
      }
    });
    const timer = setTimeout(() => controller.abort(), HASH_WAIT_MS);
    controller.signal.addEventListener('abort', () => {
      observer.disconnect();
      clearTimeout(timer);
    });

    observer.observe(into.document.body, { childList: true, subtree: true });
    OWN_SCROLL_EVENTS.forEach(event =>
      into.addEventListener(event, () => controller.abort(), { once: true, passive: true, signal: controller.signal })
    );

    return () => controller.abort();
  }, [hash, navigationKey, enabled, view, behavior, block]);
};

export default useScrollToHash;
