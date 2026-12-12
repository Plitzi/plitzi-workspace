import { useEffect, useRef } from 'react';

import { connectEmbedHost, listenToEmbedHost, tellEmbedHost } from '@plitzi/sdk-shared/embed';
import { MOTION_STILL_CSS } from '@plitzi/sdk-shared/schema';

import type { Server } from '@plitzi/sdk-shared';

/**
 * Where the page is scrolled to — exactly, never rounded: a frame kept level by it is a pixel off otherwise, which
 * a difference of the two shows — which page it is and whether it was found, told to the site framing it: none when
 * it is not framed.
 */
const tellScroll = (found: boolean) =>
  tellEmbedHost({ type: 'scroll', top: window.scrollY, path: window.location.pathname, found });

/** An element of the page by its name, as the page draws it. */
const elementNamed = (id: string): Element | null => document.querySelector(`[data-plitzi-el="${CSS.escape(id)}"]`);

/**
 * An element brought into the middle of the page's own view — the page alone scrolled: `scrollIntoView` scrolls the
 * frame's ancestors too, and the frame showing the page moved inside what clips it, a blank where the page was.
 */
const revealElement = (id: string) => {
  const element = elementNamed(id);
  if (!element) {
    return;
  }

  const box = element.getBoundingClientRect();
  const most = document.documentElement.scrollHeight - window.innerHeight;
  const top = window.scrollY + box.top - (window.innerHeight - box.height) / 2;
  window.scrollTo({ top: Math.min(Math.max(top, 0), Math.max(most, 0)), behavior: 'instant' });
};

const HIGHLIGHT_STYLE_ID = 'plitzi-embed-highlight';
const STILL_STYLE_ID = 'plitzi-embed-still';

/**
 * The page held still, or let move again: the declared motion at its end, as the builder's canvas holds it, every other
 * animation and transition off, and the platform's badge — the same on any page — out of the way.
 */
const holdStill = (on: boolean) => {
  document.getElementById(STILL_STYLE_ID)?.remove();
  if (!on) {
    return;
  }

  const style = document.createElement('style');
  style.id = STILL_STYLE_ID;
  style.textContent = [
    MOTION_STILL_CSS,
    '*, *::before, *::after { animation: none !important; transition: none !important; }',
    '.plitzi-badge { display: none !important; }'
  ].join('\n');
  document.head.appendChild(style);
};

/** The elements the site framing the page asked to mark, outlined — none, and the outline goes. */
const paintHighlight = (ids: readonly string[]) => {
  document.getElementById(HIGHLIGHT_STYLE_ID)?.remove();
  if (ids.length === 0) {
    return;
  }

  const style = document.createElement('style');
  style.id = HIGHLIGHT_STYLE_ID;
  style.textContent = `${ids.map(id => `[data-plitzi-el="${CSS.escape(id)}"]`).join(',')}{outline:2px solid #8b5cf6 !important;outline-offset:2px !important}`;
  document.head.appendChild(style);
};

/** Which of the elements asked to be marked are on the page now, told to the site framing it. */
const tellHighlighted = (ids: readonly string[]) => {
  if (ids.length > 0) {
    tellEmbedHost({ type: 'highlighted', found: ids.filter(id => elementNamed(id) !== null) });
  }
};

/**
 * A page embedded in another site (`server.embed`: an iframe the server lets frame it) tells that site how tall it is
 * whenever that changes, so the frame grows with the page instead of scrolling inside the site — and is connected for
 * `hostAction` to tell it what happened. It also tells where it is scrolled to, which page it is (`currentPageId`
 * changing) and whether it was found (`found`: not the space's "not found" page), and does what that site asks —
 * scrolls, hides its own scrollbar, outlines the elements named and brings one into view: what keeps the draft and a
 * branch level, on the same page and with what the branch changes marked, in the builder's comparison. A page that is
 * not embedded does nothing of it.
 */
const useEmbedHost = (embed: Server['embed'], currentPageId?: string, found = true) => {
  const origins = embed?.origins.join(' ');
  const foundRef = useRef(found);
  foundRef.current = found;
  // The elements the site asked to mark: still marked, and told again, on every page opened.
  const marked = useRef<string[]>([]);

  useEffect(() => {
    if (origins === undefined || !connectEmbedHost(origins.split(' '), window)) {
      return undefined;
    }

    let told = 0;
    let frame = 0;
    // The content's own height: the document's is at least the frame's, and would never let it shrink.
    const measure = () => {
      frame = 0;
      const height = Math.ceil(document.body.getBoundingClientRect().height);
      if (height > 0 && height !== told) {
        told = height;
        tellEmbedHost({ type: 'resize', height });
      }
    };
    const observer = new ResizeObserver(() => {
      if (frame === 0) {
        frame = requestAnimationFrame(measure);
      }
    });
    observer.observe(document.body);
    measure();

    // Once a frame at most, as it scrolls.
    let scrolled = 0;
    const handleScroll = () => {
      if (scrolled === 0) {
        scrolled = requestAnimationFrame(() => {
          scrolled = 0;
          tellScroll(foundRef.current);
        });
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    const stopListening = listenToEmbedHost(command => {
      switch (command.type) {
        case 'scroll-to':
          window.scrollTo({ top: command.top, behavior: 'instant' });
          break;
        case 'scrollbar':
          document.documentElement.style.scrollbarWidth = command.hidden ? 'none' : '';
          break;
        case 'highlight':
          marked.current = command.ids;
          paintHighlight(command.ids);
          tellHighlighted(command.ids);
          break;
        case 'reveal':
          revealElement(command.id);
          break;
        case 'still':
          holdStill(command.on);
          break;
      }
    });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrolled);
      window.removeEventListener('scroll', handleScroll);
      stopListening();
      paintHighlight([]);
      holdStill(false);
      document.documentElement.style.scrollbarWidth = '';
      connectEmbedHost(undefined);
    };
  }, [origins]);

  // Another page opened is told at once, where it starts: the site framing it may be showing another beside it.
  useEffect(() => {
    if (origins !== undefined) {
      tellScroll(found);
      tellHighlighted(marked.current);
    }
  }, [origins, currentPageId, found]);
};

export default useEmbedHost;
