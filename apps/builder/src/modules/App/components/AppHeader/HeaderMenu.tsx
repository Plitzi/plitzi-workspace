import clsx from 'clsx';
import { useCallback, useId } from 'react';
import { createPortal } from 'react-dom';

import useAnchoredOverlay from './useAnchoredOverlay';

import type { KeyboardEvent, ReactNode } from 'react';

export type HeaderMenuItem = {
  id: string;
  label: string;
  /** A second line, quieter: what the item does, or to what. */
  detail?: string;
  icon?: ReactNode;
  /** A choice among others in its section (the theme): marked when it is the one in force. */
  checked?: boolean;
  /** It takes something away. */
  danger?: boolean;
  onSelect: () => void;
};

export type HeaderMenuSection = { label?: string; items: readonly HeaderMenuItem[] };

export type HeaderMenuProps = {
  id: string;
  /** Its accessible name and title: what the menu is for. */
  label: string;
  /** What the button shows. */
  trigger: ReactNode;
  triggerClassName: string;
  /** Which edge of the button the menu lines up with: its start under a button on the left, its end on the right. */
  align?: 'start' | 'end';
  sections: readonly HeaderMenuSection[];
};

/**
 * A menu under a button — the logo's: the way back to the spaces, the export, the help, the theme; a branch card's. Opened, focus
 * moves into it; arrows move between its items, Escape and a press outside close it, and choosing an item closes it. It
 * is drawn on the window (a portal on the body), never inside what holds the button: the header's left side scrolls
 * when it is short of room, and a side panel clips and covers what overflows it.
 */
const HeaderMenu = ({ id, label, trigger, triggerClassName, align = 'start', sections }: HeaderMenuProps) => {
  const {
    open,
    close,
    toggle,
    place,
    buttonRef,
    rootRef,
    panelRef: menuRef
  } = useAnchoredOverlay(align, '[role^="menuitem"]');
  const menuId = useId();

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (step === 0) {
        return;
      }

      event.preventDefault();
      const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? [])];
      const at = items.findIndex(item => item === document.activeElement);
      items[(at + step + items.length) % items.length]?.focus();
    },
    [menuRef]
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        id={id}
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={triggerClassName}
        onClick={toggle}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            style={place}
            className="border-ui-line bg-ui-panel fixed z-[700] flex min-w-56 flex-col gap-1 rounded-lg border p-1 shadow-lg"
            onKeyDown={handleKeyDown}
          >
            {sections.map((section, index) => (
              <div
                key={section.label ?? index}
                role="group"
                aria-label={section.label}
                className={clsx(index > 0 && 'border-ui-line border-t pt-1')}
              >
                {section.label && (
                  <span className="text-ui-fg-subtle block px-2 py-1 text-[11px] font-bold tracking-wider uppercase">
                    {section.label}
                  </span>
                )}
                {section.items.map(item => (
                  <button
                    key={item.id}
                    id={item.id}
                    type="button"
                    role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
                    aria-checked={item.checked}
                    className={clsx(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                      item.danger
                        ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15'
                        : 'text-ui-fg hover:bg-ui-hover'
                    )}
                    onClick={() => {
                      close();
                      item.onSelect();
                    }}
                  >
                    {typeof item.icon === 'object' ? (
                      <span className="text-ui-fg-subtle flex w-4 shrink-0 justify-center text-xs">{item.icon}</span>
                    ) : (
                      <i
                        className={clsx(
                          item.icon ?? 'fa-solid',
                          'w-4 shrink-0 text-center text-xs',
                          !item.danger && 'text-ui-fg-subtle'
                        )}
                      />
                    )}
                    <span className="flex min-w-0 grow flex-col">
                      <span className="truncate">{item.label}</span>
                      {item.detail && <span className="text-ui-fg-subtle truncate text-xs">{item.detail}</span>}
                    </span>
                    {item.checked && <i className="fa-solid fa-check text-primary-500 text-xs" />}
                  </button>
                ))}
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
};

export default HeaderMenu;
