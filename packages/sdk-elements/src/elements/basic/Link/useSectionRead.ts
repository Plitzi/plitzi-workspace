import { useCallback, useSyncExternalStore } from 'react';

import type { RefObject } from 'react';

/**
 * Which section of a page is being read, for the links that lead to its sections — an "On this page", a one-page menu:
 * one reader per document (the builder's canvas is a frame of its own), measured on scroll and resize, once a frame.
 *
 * A section is read once its top has come up past the reading line: a quarter of the window down, or just under where a
 * link lands it (its `scroll-margin-top`), whichever is lower — a section a link scrolled to is the one read. The last
 * section past the line is read; at the foot of a page that scrolls, the last one on screen, which may never reach the
 * line. It is "the chosen one of a set": a section that holds others (the main content a skip link lands on) is never
 * one of them, and with fewer than two sections to choose from, none is read.
 */

type Reader = {
  /** The sections links lead to, each with how many links do. */
  sections: Map<string, number>;
  listeners: Set<() => void>;
  /** The section read, once measured: undefined before the first measure, null when none is. */
  read: string | null | undefined;
  frame: number | undefined;
  /** Measures again on the next frame, once however often it is asked. */
  schedule: () => void;
  stop: () => void;
};

const readers = new WeakMap<Document, Reader>();

/** How far down the window the reading line is, at least. */
export const READING_LINE = 0.25;

/** The section read in `doc` among `sections`, measured now. */
export const sectionRead = (doc: Document, sections: Iterable<string>): string | null => {
  const view = doc.defaultView;
  if (!view) {
    return null;
  }

  const nodes = [...sections]
    .map(id => ({ id, node: doc.getElementById(id) }))
    .filter((entry): entry is { id: string; node: HTMLElement } => entry.node !== null);
  // A section that holds another is where they are, not one of them: a page's main content around its chapters.
  const candidates = nodes.filter(({ node }) => !nodes.some(other => other.node !== node && node.contains(other.node)));
  if (candidates.length < 2) {
    return null;
  }

  const height = view.innerHeight;
  const placed = candidates
    .map(({ id, node }) => ({
      id,
      top: node.getBoundingClientRect().top,
      margin: Number.parseFloat(view.getComputedStyle(node).scrollMarginTop) || 0
    }))
    .sort((one, other) => one.top - other.top);
  const root = doc.scrollingElement ?? doc.documentElement;
  const scrolls = root.scrollHeight > height + 2;
  if (scrolls && view.scrollY > 0 && view.scrollY + height >= root.scrollHeight - 2) {
    const onScreen = placed.filter(({ top }) => top < height);
    const last = onScreen.at(-1);
    if (last) {
      return last.id;
    }
  }

  let read: string | null = null;
  for (const { id, top, margin } of placed) {
    if (top <= Math.max(height * READING_LINE, margin + 1)) {
      read = id;
    }
  }

  return read;
};

const readerOf = (doc: Document): Reader => {
  const known = readers.get(doc);
  if (known) {
    return known;
  }

  const view = doc.defaultView;
  const reader: Reader = {
    sections: new Map(),
    listeners: new Set(),
    read: undefined,
    frame: undefined,
    schedule: () => {},
    stop: () => {}
  };
  const measure = () => {
    reader.frame = undefined;
    const read = sectionRead(doc, reader.sections.keys());
    if (read !== reader.read) {
      reader.read = read;
      reader.listeners.forEach(listener => {
        listener();
      });
    }
  };
  const schedule = () => {
    if (reader.frame === undefined && view) {
      reader.frame = view.requestAnimationFrame(measure);
    }
  };
  reader.schedule = schedule;
  view?.addEventListener('scroll', schedule, { passive: true });
  view?.addEventListener('resize', schedule, { passive: true });
  reader.stop = () => {
    view?.removeEventListener('scroll', schedule);
    view?.removeEventListener('resize', schedule);
    if (reader.frame !== undefined) {
      view?.cancelAnimationFrame(reader.frame);
    }
  };
  readers.set(doc, reader);

  return reader;
};

const follow = (doc: Document, section: string, listener: () => void): (() => void) => {
  const reader = readerOf(doc);
  reader.sections.set(section, (reader.sections.get(section) ?? 0) + 1);
  reader.listeners.add(listener);
  // A section more to choose from may change which one is read.
  reader.schedule();

  return () => {
    const left = (reader.sections.get(section) ?? 1) - 1;
    if (left > 0) {
      reader.sections.set(section, left);
    } else {
      reader.sections.delete(section);
    }

    reader.listeners.delete(listener);
    if (reader.listeners.size === 0) {
      reader.stop();
      readers.delete(doc);
    }
  };
};

/**
 * Whether `section` is the one read in the document the link is drawn in: undefined until it is measured — the
 * server's render, and the first in the browser — so the address's own section says it until then.
 */
const useSectionRead = (
  ref: RefObject<HTMLElement | null | undefined> | undefined,
  section: string,
  enabled: boolean
): boolean | undefined => {
  const subscribe = useCallback(
    (listener: () => void) => {
      const doc = ref?.current?.ownerDocument;
      if (!enabled || !doc) {
        return () => {};
      }

      return follow(doc, section, listener);
    },
    [enabled, ref, section]
  );

  const snapshot = useCallback(() => {
    const doc = ref?.current?.ownerDocument;
    const read = enabled && doc ? readers.get(doc)?.read : undefined;

    return read === undefined ? undefined : read === section;
  }, [enabled, ref, section]);

  return useSyncExternalStore(subscribe, snapshot, () => undefined);
};

export default useSectionRead;
