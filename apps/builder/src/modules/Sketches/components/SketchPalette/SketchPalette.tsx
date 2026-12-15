import { useCallback, useEffect, useMemo, useState } from 'react';

import PaletteItem from './components/PaletteItem';
import { isTyping } from '../../helpers/keys';
import { paletteEntries, stopClick } from '../../helpers/palette';
import { SKETCH_UI } from '../../helpers/pointer';

import type { PaletteEntry } from '../../helpers/palette';
import type { SketchCommands } from '../../hooks/useSketchCommands';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { ChangeEvent, KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react';

export type SketchPaletteProps = {
  commands: SketchCommands;
  pages: readonly Pick<SketchPage, 'id' | 'title'>[];
  /** The editor: ⌘K pressed in it, or with nothing focused, opens it. */
  root: RefObject<HTMLElement | null>;
  /** What is found done: a tool taken up, a page gone to, a block or a whole page put down, everything shown. */
  onEntry: (entry: Exclude<PaletteEntry, { kind: 'action' }>) => void;
};

/**
 * ⌘K, as a design tool's: everything the sketch does by its name — an action on what is selected, a tool, a page to go
 * to, a block or a whole page of the library — found as it is typed, run with Enter or a click.
 */
const SketchPalette = ({ commands, pages, root, onEntry }: SketchPaletteProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string>();
  const entries = useMemo(
    () => (open ? paletteEntries(query, pages, commands.can) : []),
    [commands.can, open, pages, query]
  );
  const active = entries.find(entry => entry.id === activeId) ?? entries.at(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const ours =
        e.target === window.document.body || (e.target instanceof Node && root.current?.contains(e.target) === true);
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK' && ours && !isTyping(e.target)) {
        e.preventDefault();
        setQuery('');
        setActiveId(undefined);
        setOpen(current => !current);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [root]);

  const handleClose = useCallback(() => {
    setOpen(false);
    root.current?.focus();
  }, [root]);

  const handleRun = useCallback(
    (entry: PaletteEntry) => {
      handleClose();
      if (entry.kind === 'action') {
        commands.run({ type: entry.action });
      } else {
        onEntry(entry);
      }
    },
    [commands, handleClose, onEntry]
  );

  const handleQuery = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setActiveId(undefined);
  }, []);

  const handleKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLInputElement>) => {
      const index = active ? entries.indexOf(active) : -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = entries.at(
          (index + (e.key === 'ArrowDown' ? 1 : -1) + entries.length) % Math.max(1, entries.length)
        );
        setActiveId(next?.id);
      } else if (e.key === 'Enter' && active) {
        e.preventDefault();
        handleRun(active);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      }
    },
    [active, entries, handleClose, handleRun]
  );

  // The one found and chosen kept in sight as the arrows go past the list's edge.
  useEffect(() => {
    if (active) {
      window.document.getElementById(`sketch-palette-${active.id}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [active]);

  if (!open) {
    return null;
  }

  return (
    <div
      {...SKETCH_UI}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/20 px-4 pt-[12vh]"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-label="Do anything on the sketch"
        className="border-ui-line bg-ui-overlay flex max-h-[60vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={stopClick}
      >
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="sketch-palette-list"
          aria-activedescendant={active ? `sketch-palette-${active.id}` : undefined}
          value={query}
          placeholder="Do anything: an action, a tool, a page, a block…"
          className="border-ui-line text-ui-fg h-11 border-b bg-transparent px-4 text-sm outline-none"
          onChange={handleQuery}
          onKeyDown={handleKeyDown}
        />
        <div id="sketch-palette-list" role="listbox" aria-label="Found" className="flex flex-col overflow-y-auto p-1">
          {entries.map((entry, index) => (
            <PaletteItem
              key={entry.id}
              entry={entry}
              active={entry.id === active?.id}
              heading={index === 0 || entries[index - 1].group !== entry.group}
              onRun={handleRun}
              onHover={setActiveId}
            />
          ))}
          {entries.length === 0 && (
            <p className="text-ui-fg-subtle px-3 py-6 text-center text-sm">Nothing says that.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default SketchPalette;
