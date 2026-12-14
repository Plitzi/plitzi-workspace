import { useEffect, useState } from 'react';

import type { RefObject } from 'react';

/** How wide an element is now, followed as it is resized: 0 until it is laid out. */
const useMeasuredWidth = (ref: RefObject<HTMLElement | null>): number => {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);

    return () => observer.disconnect();
  }, [ref]);

  return width;
};

export default useMeasuredWidth;
