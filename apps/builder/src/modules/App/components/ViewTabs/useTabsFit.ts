import { useLayoutEffect, useRef, useState } from 'react';

import type { RefObject } from 'react';

/** How wide the row would be with every label whole: each tab as wide as its words, its gaps and its padding. */
const wholeWidthOf = (row: HTMLElement): number => {
  const tabs = [...row.querySelectorAll<HTMLElement>('[role="tab"]')];
  const words = tabs.reduce((sum, tab) => {
    const label = tab.querySelector<HTMLElement>('.truncate');
    const cut = label ? label.scrollWidth - label.clientWidth : 0;

    return sum + tab.getBoundingClientRect().width + cut;
  }, 0);
  const style = getComputedStyle(row);
  const gaps = (parseFloat(style.columnGap) || 0) * Math.max(0, tabs.length - 1);
  const frame =
    parseFloat(style.paddingLeft) +
    parseFloat(style.paddingRight) +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.borderRightWidth);

  return words + gaps + frame;
};

/**
 * Whether the row's tabs fit it with their whole labels. Measured on the row itself while it shows every label, and
 * that width kept: once a narrow row shows icons instead, the panel growing past it shows the labels again. Asked again
 * as the panel's width changes, and from the start as the tabs do (`key`).
 */
const useTabsFit = (row: RefObject<HTMLElement | null>, key: string) => {
  const [fits, setFits] = useState(true);
  const whole = useRef<number | undefined>(undefined);
  const [measuredFor, setMeasuredFor] = useState(key);
  // Other tabs, other words: measured again with every label shown.
  if (measuredFor !== key) {
    setMeasuredFor(key);
    setFits(true);
  }

  useLayoutEffect(() => {
    const drawn = row.current;
    if (!drawn) {
      return undefined;
    }

    if (fits) {
      whole.current = wholeWidthOf(drawn);
    }

    const check = () => {
      if (whole.current !== undefined) {
        setFits(whole.current <= drawn.getBoundingClientRect().width + 1);
      }
    };
    check();
    // Measured once where nothing observes sizes (an old browser, a test's document): its labels then stay whole.
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(check);
    observer.observe(drawn);

    return () => observer.disconnect();
  }, [row, fits, measuredFor]);

  return fits;
};

export default useTabsFit;
