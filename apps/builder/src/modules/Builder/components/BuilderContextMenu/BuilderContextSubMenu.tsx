import Card from '@plitzi/plitzi-ui/Card';
import { useCallback, useState } from 'react';

import BuilderContextMenuItem from './BuilderContextMenuItem';

import type { KeyboardEvent, MouseEvent } from 'react';

export type BuilderContextSubMenuProps = {
  items?: { key: string; value: string }[];
  width?: number;
  onClick?: (e: MouseEvent, id: string) => void;
};

const BuilderContextSubMenu = ({ items, width = 150, onClick }: BuilderContextSubMenuProps) => {
  const [showMenu, setShowMenu] = useState(false);

  const handleMouseEnter = useCallback(() => setShowMenu(true), []);

  const handleMouseLeave = useCallback(() => setShowMenu(false), []);

  const toggle = useCallback(() => setShowMenu(shown => !shown), []);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      setShowMenu(true);
    } else if (event.key === 'ArrowLeft') {
      setShowMenu(false);
    }
  }, []);

  return (
    <div className="relative mx-1" onMouseLeave={handleMouseLeave} onMouseOver={handleMouseEnter}>
      <button
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={showMenu}
        className="hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-400/15 dark:hover:text-primary-200 text-ui-fg flex h-8 w-full items-center justify-between gap-6 rounded-md px-2.5 text-left text-xs transition-colors duration-100 select-none focus-visible:-outline-offset-2"
        onClick={event => {
          event.stopPropagation();
          toggle();
        }}
        onKeyDown={handleKeyDown}
      >
        Select parent element
        <i className="fa-solid fa-chevron-right text-ui-fg-subtle text-[11px]" />
      </button>
      {showMenu && items && items.length > 0 && (
        <Card
          className="border-ui-line bg-ui-overlay absolute -top-1 left-full z-99999999 ml-1 flex overflow-hidden rounded-lg border py-1 shadow-xl"
          style={{ width: `${width}px` }}
          size="custom"
        >
          <Card.Body className="w-full">
            <div role="menu" aria-label="Parents" className="flex w-full flex-col">
              {items.map(item => (
                <BuilderContextMenuItem key={item.key} id={item.key} title={item.value} onClick={onClick} />
              ))}
            </div>
          </Card.Body>
        </Card>
      )}
    </div>
  );
};

export default BuilderContextSubMenu;
