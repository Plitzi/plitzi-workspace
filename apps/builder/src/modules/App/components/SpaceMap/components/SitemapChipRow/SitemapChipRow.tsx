import clsx from 'clsx';
import { Children, useLayoutEffect, useRef, useState } from 'react';

import { chipsThatFit } from './helpers';
import SitemapChip from '../SitemapChip';

import type { MeasuredChip } from './helpers';
import type { ReactNode } from 'react';

export type SitemapChipRowProps = {
  /** The chips, most telling first: those that do not fit the row are the last ones, counted. */
  children: ReactNode;
};

/**
 * A card's chips on one line: every card of the map is as tall as the others, and a second line was cut at its foot.
 * Those that do not fit are counted at the end ("+2"), what they say in its title. Measured with every chip shown,
 * again as the chips change.
 */
const SitemapChipRow = ({ children }: SitemapChipRowProps) => {
  const row = useRef<HTMLDivElement>(null);
  const chips = Children.toArray(children);
  const [fit, setFit] = useState(chips.length);
  const [left, setLeft] = useState<string[]>([]);
  const measured = useRef<MeasuredChip[]>([]);
  const [count, setCount] = useState(chips.length);
  // Other chips: all shown again, to be measured.
  if (count !== chips.length) {
    setCount(chips.length);
    setFit(chips.length);
  }

  useLayoutEffect(() => {
    const drawn = row.current;
    if (!drawn) {
      return undefined;
    }

    const slots = [...drawn.querySelectorAll<HTMLElement>(':scope > [data-chip]')];
    if (fit === slots.length) {
      measured.current = slots.map(slot => ({
        width: slot.getBoundingClientRect().width,
        says: slot.querySelector('[title]')?.getAttribute('title') ?? slot.textContent.trim()
      }));
    }

    const check = () => {
      const gap = parseFloat(getComputedStyle(drawn).columnGap) || 0;
      const next = chipsThatFit(measured.current, drawn.clientWidth, gap);
      // A chip that draws nothing is no chip left out.
      const leftOut = measured.current
        .slice(next)
        .filter(chip => chip.width > 0)
        .map(chip => chip.says);
      setFit(current => (current === next ? current : next));
      setLeft(current => (current.join('\n') === leftOut.join('\n') ? current : leftOut));
    };
    check();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(check);
    observer.observe(drawn);

    return () => observer.disconnect();
  }, [fit, count]);

  return (
    <div ref={row} className="mt-auto flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden">
      {chips.map((chip, index) => (
        <span key={index} data-chip className={clsx('flex shrink-0 empty:hidden', { hidden: index >= fit })}>
          {chip}
        </span>
      ))}
      {left.length > 0 && (
        <SitemapChip icon="fa-solid fa-ellipsis" title={left.join(' · ')}>
          {`+${String(left.length)}`}
        </SitemapChip>
      )}
    </div>
  );
};

export default SitemapChipRow;
