import { use } from 'react';

import { useInSketch } from '@pmodules/App/helpers/activeView';
import KeyboardKey from '@pmodules/Keyboard';
import { ShortcutsContext, shortcutGroups } from '@pmodules/Shortcuts';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

const KEY_CLASS = 'border-ui-line bg-ui-raised text-ui-fg-subtle';

/** The groups taught here: the keys that act on what gets selected. The rest are one `?` away. */
const TAUGHT = new Set(['Canvas', 'History']);

/**
 * What the tools say before anything is chosen: how to choose, and the keys that work on what is chosen — the place
 * an author looks while learning the canvas, so the place the shortcuts are taught.
 */
const NothingSelected = () => {
  const { openHelp } = use(ShortcutsContext);
  const { may } = useSpaceAccess();
  const inSketch = useInSketch();
  const designs = may('spaceUpdate');
  const does = designs ? 'change its style and settings' : may('spaceContent') ? 'change its content' : 'read it';
  const shortcuts = shortcutGroups(designs)
    .filter(group => TAUGHT.has(group.title))
    .flatMap(group => group.shortcuts);

  // What is selected there is changed on the sketch, by its own inspector: said, so its layer is not looked for here.
  if (inSketch) {
    return (
      <div className="border-ui-line bg-ui-raised text-ui-fg-muted m-3 flex flex-col items-center gap-2 rounded-lg border p-4 text-center text-xs">
        <span className="bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-300 flex h-9 w-9 items-center justify-center rounded-lg">
          <i className="fa-solid fa-pen-ruler" />
        </span>
        <span className="text-ui-fg text-sm font-medium">You are in a sketch</span>
        <span>What you select in it is changed on the sketch itself. These tools are for the pages of the space.</span>
      </div>
    );
  }

  return (
    <div className="border-ui-line bg-ui-raised text-ui-fg-muted m-3 flex flex-col gap-4 rounded-lg border p-4 text-xs">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-300 flex h-9 w-9 items-center justify-center rounded-lg">
          <i className="fa-solid fa-arrow-pointer" />
        </span>
        <span className="text-ui-fg text-sm font-medium">Nothing selected</span>
        <span>Click an element on the canvas, or pick one in Layers, to {does}.</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {shortcuts.map(shortcut => (
          <li key={shortcut.label} className="flex items-center justify-between gap-2">
            <span>{shortcut.label}</span>
            <span className="flex gap-1">
              {shortcut.keys.map(key => (
                <KeyboardKey key={key.char} className={KEY_CLASS} commandChar={!!key.command} char={key.char} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="hover:text-primary-600 dark:hover:text-primary-300 flex items-center justify-between gap-2 text-left"
        onClick={openHelp}
      >
        <span>All shortcuts</span>
        <KeyboardKey className={KEY_CLASS} commandChar={false} char="?" />
      </button>
    </div>
  );
};

export default NothingSelected;
