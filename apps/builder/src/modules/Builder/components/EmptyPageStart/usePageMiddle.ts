import { useLayoutEffect, useState } from 'react';

import { frameScaleOf } from '../../helpers/canvasView';

import type { RefObject } from 'react';

/** How often the page is looked for while the canvas draws it. */
const LOOK_MS = 150;

/**
 * Where the middle of a page's part of the canvas is, in pixels from the canvas's top: an empty page inside a layout is
 * the gap between its header and its footer, not the whole canvas. None until the page is drawn.
 */
const usePageMiddle = (frame: RefObject<HTMLIFrameElement | null>, pageId: string): number | undefined => {
  const [middle, setMiddle] = useState<number>();

  useLayoutEffect(() => {
    let observer: ResizeObserver | undefined;
    const look = window.setInterval(() => {
      const element = frame.current;
      const view = element?.contentWindow;
      const page = view?.document.querySelector(`[data-id="${CSS.escape(pageId)}"]`);
      if (!element || !view || !page) {
        return;
      }

      window.clearInterval(look);
      const measure = (): void => {
        const { top, bottom } = page.getBoundingClientRect();
        const from = Math.max(top, 0);
        const to = Math.min(Math.max(bottom, from), view.innerHeight);
        setMiddle(((from + to) / 2) * frameScaleOf(element));
      };
      measure();
      observer = new ResizeObserver(measure);
      observer.observe(page);
      observer.observe(element);
    }, LOOK_MS);

    return () => {
      window.clearInterval(look);
      observer?.disconnect();
    };
  }, [frame, pageId]);

  return middle;
};

export default usePageMiddle;
