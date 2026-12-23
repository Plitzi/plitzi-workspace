import clsx from 'clsx';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { usePrePaint } from '@plitzi/sdk-shared/hooks';

import { hashName } from './hashName';
import { openTabFromHash } from './openTabFromHash';
import withElement from '../../../../Element/hocs/withElement';
import RootElement from '../../../../Element/RootElement';

import type { Dispatch, KeyboardEvent, RefObject, SetStateAction, ReactNode } from 'react';

export type TabContainerItemProps = {
  ref: RefObject<HTMLElement>;
  className: string;
  children: ReactNode;
  /**
   * The address's hash that opens this tab — `domains` for `#domains`: a link to the page with it opens on this tab,
   * and choosing the tab writes it in the address (replacing it, so Back leaves the page rather than the tab). Only a tab
   * of the header reads it.
   */
  hash?: string;
  // Custom Props
  baseId?: string;
  tabSelected?: number;
  /** The item's position among its siblings — not the HTML attribute, which the tabs set themselves. */
  tabIndex?: number;
  /** How many tabs the header holds, so the arrow keys can go round them. */
  tabCount?: number;
  isHeader?: boolean;
  onSelect?: Dispatch<SetStateAction<number>>;
};

/** Where each key sends the focus in a row of tabs, the way every tab list on the web does. */
const targetOf = (key: string, position: number, count: number): number | undefined => {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (position + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (position - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return undefined;
  }
};

const TabContainerItem = ({
  className = '',
  children,
  ref,
  baseId = '',
  tabSelected,
  tabIndex: position = 0,
  tabCount = 0,
  isHeader,
  onSelect,
  hash = ''
}: TabContainerItemProps) => {
  const selected = tabSelected === position;
  const name = hash.replace(/^#/, '').trim();
  const linked = Boolean(isHeader && name);
  // Drawn by the server, the page opens the tab its address names before it paints: the server never sees the hash.
  usePrePaint('tab-hash', openTabFromHash, linked);

  // Opened by the address before the browser paints — a page the server drew had it opened as it was parsed
  // (`openTabFromHash`), one drawn here is opened now — and whenever the hash changes.
  useLayoutEffect(() => {
    if (!linked || typeof window === 'undefined') {
      return undefined;
    }

    const follow = () => {
      if (hashName(window.location.hash) === name) {
        onSelect?.(position);
      }
    };
    follow();
    window.addEventListener('hashchange', follow);

    return () => window.removeEventListener('hashchange', follow);
  }, [linked, name, onSelect, position]);

  // Chosen, it says so in the address — never on the first draw, which would write the open tab into every visit.
  const wasSelected = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    const before = wasSelected.current;
    wasSelected.current = selected;
    if (!linked || !selected || before !== false || typeof window === 'undefined') {
      return;
    }

    if (hashName(window.location.hash) !== name) {
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, '', `${pathname}${search}#${encodeURIComponent(name)}`);
    }
  }, [linked, name, selected]);
  const tabId = `${baseId}_tab_${position}`;
  const panelId = `${baseId}_panel_${position}`;

  const handleClick = useCallback(() => {
    if (!isHeader || selected) {
      return;
    }

    onSelect?.(position);
  }, [isHeader, selected, position, onSelect]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect?.(position);

        return;
      }

      const target = targetOf(event.key, position, tabCount);
      if (target === undefined || tabCount === 0) {
        return;
      }

      event.preventDefault();
      onSelect?.(target);
      event.currentTarget.ownerDocument.getElementById(`${baseId}_tab_${target}`)?.focus();
    },
    [baseId, position, tabCount, onSelect]
  );

  const semantics = isHeader
    ? {
        id: tabId,
        role: 'tab',
        'aria-selected': selected,
        'aria-controls': panelId,
        tabIndex: selected ? 0 : -1,
        onKeyDown: handleKeyDown,
        // What the page's script finds the tab its address names by, before React is there.
        ...(linked ? { 'data-tab-hash': name } : {})
      }
    : // A panel not on show is `hidden`: out of the reading order and the find-in-page, and what keeps it out of the
      // `current` state, which selects the panel on show (`[role="tabpanel"]:not([hidden])`)
      { id: panelId, role: 'tabpanel', 'aria-labelledby': tabId, tabIndex: 0, hidden: !selected };

  return (
    <RootElement
      ref={ref}
      onClick={handleClick}
      className={clsx('plitzi-component__tab-container-item', className, {
        active: selected
      })}
      {...(baseId ? semantics : {})}
    >
      {children}
    </RootElement>
  );
};

export default withElement(TabContainerItem);

export { TabContainerItem };
