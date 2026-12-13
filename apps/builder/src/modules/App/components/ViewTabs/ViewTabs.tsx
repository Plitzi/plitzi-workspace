import useTheme from '@plitzi/plitzi-ui/hooks/useTheme';
import { useCallback } from 'react';

import type { ReactNode } from 'react';

export type ViewTab<T extends string> = {
  id: T;
  label: string;
  /** Said beside the label: what in the tab needs a look. */
  mark?: ReactNode;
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
  onSelect: (id: T) => void;
};

/** One tab: a button a keyboard reaches and a reader names, drawn with `ContainerTabs`' own theme. */
const TabButton = <T extends string>({ tab, active, size, dense, onSelect }: TabButtonProps<T>) => {
  // As wide as its words, sharing what is left; in a panel too narrow for them all each gives way and cuts its label
  // short (the whole label in its title) — a scrolling row drew its scrollbar over the tabs.
  const className = useTheme('ContainerTabs', {
    componentKey: 'tab',
    // 8 px a side at xs, not the theme's 12: three tabs of a 320-px panel (Threads, Review links, Settings) fit whole.
    className: `min-w-0 basis-auto whitespace-nowrap focus-visible:outline-primary-500 focus-visible:outline-2${dense ? ' px-1.5' : size === 'xs' ? ' px-2' : ''}`,
    variants: { active, size }
  });
  const handleClick = useCallback(() => onSelect(tab.id), [tab.id, onSelect]);

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      title={tab.label}
      className={className}
      onClick={handleClick}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span className="truncate">{tab.label}</span>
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
    // Its tabs give way rather than scroll (TabButton): nothing in the row overflows it.
    className: `min-w-0 overflow-hidden${dense || size === 'xs' ? ' p-0.5' : ''}`,
    variants: { size }
  });

  return (
    <div className={className} role="tablist" aria-label={label}>
      {tabs.map(tab => (
        <TabButton key={tab.id} tab={tab} active={tab.id === selected} size={size} dense={dense} onSelect={onSelect} />
      ))}
    </div>
  );
};

export default ViewTabs;
