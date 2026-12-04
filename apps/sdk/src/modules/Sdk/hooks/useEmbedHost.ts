import { useEffect } from 'react';

import { connectEmbedHost, tellEmbedHost } from '@plitzi/sdk-shared/embed';

import type { Server } from '@plitzi/sdk-shared';

/**
 * A page embedded in another site (`server.embed`: an iframe the server lets frame it) tells that site how tall it is
 * whenever that changes, so the frame grows with the page instead of scrolling inside the site — and is connected for
 * `hostAction` to tell it what happened. A page that is not embedded does nothing of it.
 */
const useEmbedHost = (embed: Server['embed']) => {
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

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      connectEmbedHost(undefined);
    };
  }, [origins]);
};

export default useEmbedHost;
