import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import BlockOption from './components/BlockOption';
import { libraryMatches } from '../../helpers/library';
import { SKETCH_UI, keepFromPage } from '../../helpers/pointer';

import type { SketchBlockEntry } from '@plitzi/sdk-authoring';
import type { ChangeEvent, KeyboardEvent } from 'react';

export type BlockPickerProps = {
  /** What it asks: "Put a block here", "Swap it for". */
  label: string;
  /** The blocks offered, in the order they are offered. */
  blocks: readonly SketchBlockEntry[];
  onPick: (blockId: string) => void;
  onClose: () => void;
};

/**
 * A short list of the library's blocks to pick one from, searched as it is typed — over the sketch where a block goes,
 * gone with Escape or a press elsewhere.
 */
const BlockPicker = ({ label, blocks, onPick, onClose }: BlockPickerProps) => {
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const shown = useMemo(
    () => blocks.filter(block => libraryMatches(query, block.title, block.what, block.section)),
    [blocks, query]
  );

  useEffect(() => {
    const handleAway = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) {
        onClose();
      }
    };

    window.addEventListener('pointerdown', handleAway, true);

    return () => window.removeEventListener('pointerdown', handleAway, true);
  }, [onClose]);

  const handleQuery = useCallback((e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value), []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }

      if (e.key === 'Enter' && shown.length > 0) {
        onPick(shown[0].id);
      }
    },
    [onClose, onPick, shown]
  );

  return (
    <div
      {...SKETCH_UI}
      ref={root}
      role="dialog"
      aria-label={label}
      className="border-ui-line bg-ui-overlay text-ui-fg flex w-64 flex-col gap-1 rounded-lg border p-1.5 shadow-lg"
      onPointerDown={keepFromPage}
    >
      <p className="text-ui-fg-muted px-1 text-[11px] font-medium">{label}</p>
      <input
        autoFocus
        value={query}
        placeholder="Search blocks"
        aria-label="Search blocks"
        className="border-ui-line bg-ui-field text-ui-fg h-7 rounded-md border px-2 text-xs outline-none"
        onChange={handleQuery}
        onKeyDown={handleKeyDown}
      />
      <div role="listbox" aria-label="Blocks" className="flex max-h-72 flex-col overflow-y-auto">
        {shown.map(block => (
          <BlockOption key={block.id} id={block.id} title={block.title} what={block.what} onPick={onPick} />
        ))}
        {shown.length === 0 && <p className="text-ui-fg-subtle px-2 py-3 text-xs">No block says that.</p>}
      </div>
    </div>
  );
};

export default BlockPicker;
