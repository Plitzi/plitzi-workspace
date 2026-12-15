import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import MenuAction from './components/MenuAction';
import { CONTEXT_MENU_GROUPS, menuSpot } from '../../helpers/contextMenu';
import { SKETCH_UI, isOnSketchUi } from '../../helpers/pointer';

import type { SketchAction } from '../../helpers/keys';
import type { SketchCommands } from '../../hooks/useSketchCommands';
import type { RefObject } from 'react';

export type SketchContextMenuProps = {
  commands: SketchCommands;
  /** Where a right click opens it: the sketch, not its own controls drawn over it. */
  area: RefObject<HTMLElement | null>;
};

/**
 * The menu a right click on the sketch opens, as a design tool's: what may be done to what is selected — copy, paste,
 * duplicate, its look, a layer, the order, delete — each with its keys, the same actions the keys and ⌘K run.
 */
const SketchContextMenu = ({ commands, area }: SketchContextMenuProps) => {
  const [at, setAt] = useState<{ x: number; y: number }>();
  const [spot, setSpot] = useState<{ left: number; top: number }>();
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = area.current;
    if (!element) {
      return undefined;
    }

    const handleContextMenu = (e: MouseEvent) => {
      if (isOnSketchUi(e.target)) {
        return;
      }

      e.preventDefault();
      setSpot(undefined);
      setAt({ x: e.clientX, y: e.clientY });
    };

    element.addEventListener('contextmenu', handleContextMenu);

    return () => element.removeEventListener('contextmenu', handleContextMenu);
  }, [area]);

  // Placed once it is drawn and its size known, inside the window.
  useLayoutEffect(() => {
    if (at && menu.current) {
      const { width, height } = menu.current.getBoundingClientRect();
      setSpot(menuSpot(at, { width, height }, { width: window.innerWidth, height: window.innerHeight }));
    }
  }, [at]);

  useEffect(() => {
    if (!at) {
      return undefined;
    }

    const handleAway = (e: Event) => {
      if (!(e.target instanceof Node) || !menu.current?.contains(e.target)) {
        setAt(undefined);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setAt(undefined);
      }
    };

    window.addEventListener('pointerdown', handleAway, true);
    window.addEventListener('wheel', handleAway, true);
    window.addEventListener('keydown', handleKey, true);

    return () => {
      window.removeEventListener('pointerdown', handleAway, true);
      window.removeEventListener('wheel', handleAway, true);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [at]);

  const handleRun = useCallback(
    (action: SketchAction) => {
      commands.run({ type: action });
      setAt(undefined);
    },
    [commands]
  );

  if (!at) {
    return null;
  }

  return (
    <div
      {...SKETCH_UI}
      ref={menu}
      role="menu"
      aria-label="What is selected"
      className="border-ui-line bg-ui-overlay fixed z-50 flex w-56 flex-col rounded-lg border p-1 shadow-lg"
      style={spot ?? { left: at.x, top: at.y, visibility: 'hidden' }}
    >
      {CONTEXT_MENU_GROUPS.map((actions, index) => (
        <Fragment key={actions.join()}>
          {index > 0 && <hr className="border-ui-line my-1" />}
          {actions.map(action => (
            <MenuAction key={action} action={action} disabled={!commands.can(action)} onRun={handleRun} />
          ))}
        </Fragment>
      ))}
    </div>
  );
};

export default SketchContextMenu;
