import { useLayoutEffect, useRef, useState } from 'react';

import type { RefObject } from 'react';

const widthOf = (element: Element): number => element.getBoundingClientRect().width;

const sidesOf = (style: CSSStyleDeclaration): number =>
  [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth].reduce(
    (sum, side) => sum + (parseFloat(side) || 0),
    0
  );

/** How wide a label's words are, cut short or not, to the fraction: `scrollWidth` rounds, and half a pixel cuts them. */
const wordsWidthOf = (label: HTMLElement): number => {
  const range = document.createRange();
  range.selectNodeContents(label);

  return range.getBoundingClientRect().width;
};

/** A tab as wide as its words and its mark, without the room it was given to grow into. */
const tabWidthOf = (tab: HTMLElement): number => {
  const label = tab.querySelector<HTMLElement>('.truncate');
  const content = tab.firstElementChild;
  if (!label || !content) {
    return widthOf(tab);
  }

  return sidesOf(getComputedStyle(tab)) + widthOf(content) - widthOf(label) + wordsWidthOf(label);
};

/** How wide the row would be with every label whole: its tabs, its gaps and its frame. */
const wholeWidthOf = (row: HTMLElement): number => {
  const tabs = [...row.querySelectorAll<HTMLElement>('[role="tab"]')];
  const style = getComputedStyle(row);
  const gaps = (parseFloat(style.columnGap) || 0) * Math.max(0, tabs.length - 1);

  return tabs.reduce((sum, tab) => sum + tabWidthOf(tab), 0) + gaps + sidesOf(style);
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
        setFits(whole.current <= widthOf(drawn));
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
