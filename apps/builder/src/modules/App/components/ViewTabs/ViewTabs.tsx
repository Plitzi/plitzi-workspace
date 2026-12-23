import useTheme from '@plitzi/plitzi-ui/hooks/useTheme';
import clsx from 'clsx';
import { useCallback, useRef } from 'react';

import useTabsFit from './useTabsFit';

import type { ReactNode } from 'react';

export type ViewTab<T extends string> = {
  id: T;
  label: string;
  /** Said beside the label: what in the tab needs a look. */
  mark?: ReactNode;
  /**
   * Its icon (a Font Awesome class), for a row too narrow for every label: the tabs show their icons then — the one
   * chosen beside its label, the others alone, named in their title. With room, labels alone, as every row.
   */
  icon?: string;
};

export type ViewTabsProps<T extends string> = {
  tabs: readonly ViewTab<T>[];
  selected: T;
  onSelect: (id: T) => void;
  size?: 'xs' | 'sm';
  /** Tighter tabs, for a narrow panel with many of them — the element's tools. */
  dense?: boolean;
  /** What the tabs choose between, for a reader. */
  label?: string;
};

type TabButtonProps<T extends string> = {
  tab: ViewTab<T>;
  active: boolean;
  size: 'xs' | 'sm';
  dense: boolean;
  /** Its icon alone, for a row too narrow for every label — never the tab chosen, nor one without an icon. */
  iconOnly: boolean;
  onSelect: (id: T) => void;
};

/** One tab: a button a keyboard reaches and a reader names, drawn with `ContainerTabs`' own theme. */
const TabButton = <T extends string>({ tab, active, size, dense, iconOnly, onSelect }: TabButtonProps<T>) => {
  // As wide as its words, sharing what is left; in a panel too narrow for them all each gives way and cuts its label
  // short (the whole label in its title) — a scrolling row drew its scrollbar over the tabs.
  const className = useTheme('ContainerTabs', {
    componentKey: 'tab',
    // 8 px a side at xs, not the theme's 12: three tabs of a 320-px panel (Threads, Review links, Settings) fit whole.
    className: `min-w-0 basis-auto whitespace-nowrap focus-visible:outline-primary-500 focus-visible:outline-2${dense ? ' px-1' : size === 'xs' ? ' px-2' : ''}${size === 'xs' ? ' rounded-xs' : ''}`,
    variants: { active, size }
  });
  const handleClick = useCallback(() => onSelect(tab.id), [tab.id, onSelect]);
  const alone = iconOnly && !active && tab.icon !== undefined;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      aria-label={alone ? tab.label : undefined}
      title={tab.label}
      className={clsx(className, { 'shrink-0': alone })}
      onClick={handleClick}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5">
        {iconOnly && tab.icon && <i className={clsx(tab.icon, 'shrink-0 text-[10px]')} aria-hidden />}
        {!alone && <span className="truncate">{tab.label}</span>}
        {Boolean(tab.mark) && <span className="flex shrink-0">{tab.mark}</span>}
      </span>
    </button>
  );
};

/**
 * The builder's tabs — the segmented row of `ContainerTabs`, with its theme — as buttons with a tab's role, and room
 * beside a label for what the tab holds that needs a look. The same row wherever the builder switches between
 * subjects: a view's sections, a panel's, an element's tools.
 */
const ViewTabs = <T extends string>({
  tabs,
  selected,
  onSelect,
  size = 'xs',
  dense = false,
  label
}: ViewTabsProps<T>) => {
  const className = useTheme('ContainerTabs', {
    componentKey: 'tabs',
    // Its tabs give way rather than scroll (TabButton): nothing in the row overflows it. At xs, the corners of the xs
    // fields it sits over.
    className: `min-w-0 overflow-hidden${dense || size === 'xs' ? ' p-0.5' : ''}${size === 'xs' ? ' rounded-sm' : ''}`,
    variants: { size }
  });
  const row = useRef<HTMLDivElement>(null);
  const fits = useTabsFit(row, tabs.map(tab => `${tab.id}:${tab.label}`).join('|'));

  return (
    <div ref={row} className={className} role="tablist" aria-label={label}>
      {tabs.map(tab => (
        <TabButton
          key={tab.id}
          tab={tab}
          active={tab.id === selected}
          size={size}
          dense={dense}
          iconOnly={!fits}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};

export default ViewTabs;
