import { useEffect } from 'react';

import { connectEmbedHost, listenToEmbedHost, tellEmbedHost } from '@plitzi/sdk-shared/embed';

import type { Server } from '@plitzi/sdk-shared';

/** Where the page is scrolled to and which page it is, told to the site framing it: none when it is not framed. */
const tellScroll = () =>
  tellEmbedHost({ type: 'scroll', top: Math.round(window.scrollY), path: window.location.pathname });

/**
 * A page embedded in another site (`server.embed`: an iframe the server lets frame it) tells that site how tall it is
 * whenever that changes, so the frame grows with the page instead of scrolling inside the site — and is connected for
 * `hostAction` to tell it what happened. It also tells where it is scrolled to, and which page it is (`currentPageId`
 * changing), and scrolls where that site asks: what keeps the draft and a branch level in the builder's comparison. A
 * page that is not embedded does nothing of it.
 */
const useEmbedHost = (embed: Server['embed'], currentPageId?: string) => {
  const origins = embed?.origins.join(' ');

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
          tellScroll();
        });
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    const stopListening = listenToEmbedHost(command => {
      window.scrollTo({ top: command.top, behavior: 'instant' });
    });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrolled);
      window.removeEventListener('scroll', handleScroll);
      stopListening();
      connectEmbedHost(undefined);
    };
  }, [origins]);

  // Another page opened is told at once, where it starts: the site framing it may be showing another beside it.
  useEffect(() => {
    if (origins !== undefined) {
      tellScroll();
    }
  }, [origins, currentPageId]);
};

export default useEmbedHost;
