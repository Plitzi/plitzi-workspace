import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback } from 'react';

import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';

export type SitemapToolbarProps = {
  pageCount: number;
  folderCount: number;
  /** The space's server actions, drawn beside its pages. */
  actionCount?: number;
  query: string;
  /** How many entries the query found, and which of them is being shown. */
  matchCount: number;
  matchIndex: number;
  onQueryChange: (query: string) => void;
  onNextMatch: (backwards: boolean) => void;
  onAddPage: () => void;
  onAddFolder: () => void;
  onClose?: () => void;
  /** What the map says beside its search: what the space refers to and does not have. */
  children?: ReactNode;
};

// A press on the toolbar is the toolbar's, not the start of panning the map under it.
const keepPress = (e: PointerEvent) => e.stopPropagation();

/** Back to the canvas, what the space holds, a search across it, the two things made from here, and what is broken. */
const SitemapToolbar = ({
  pageCount,
  folderCount,
  actionCount = 0,
  query,
  matchCount,
  matchIndex,
  onQueryChange,
  onNextMatch,
  onAddPage,
  onAddFolder,
  onClose,
  children
}: SitemapToolbarProps) => {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Enter walks the matches, Escape gives the keys back to the map; neither is the map's while typing.
      e.stopPropagation();
      if (e.key === 'Enter') {
        onNextMatch(e.shiftKey);
      } else if (e.key === 'Escape') {
        onQueryChange('');
      }
    },
    [onNextMatch, onQueryChange]
  );

  const pages = pageCount === 1 ? '1 page' : `${pageCount} pages`;
  const folders = folderCount === 1 ? '1 folder' : `${folderCount} folders`;
  const actions = actionCount === 1 ? '1 action' : `${actionCount} actions`;
  const matches = matchCount === 0 ? 'No match' : `${matchIndex + 1} of ${matchCount}`;

  return (
    <div
      className="border-ui-line dark:bg-ui-panel/95 absolute top-3 left-3 z-20 flex items-center gap-2 rounded-xl border bg-white/95 p-1.5 shadow-sm backdrop-blur"
      onPointerDown={keepPress}
    >
      {onClose && (
        <Button size="sm" intent="secondary" title="Back to the canvas" onClick={onClose} iconPlacement="before">
          <Button.Icon icon="fa-solid fa-arrow-left" />
          Canvas
        </Button>
      )}
      <div className="flex w-56 items-center gap-2" onKeyDown={handleKeyDown}>
        <Input
          className="grow"
          size="sm"
          placeholder="Find a page or an action"
          value={query}
          onChange={onQueryChange}
          title="Enter for the next match, Shift+Enter for the previous one"
        >
          <Input.Icon icon="fa-solid fa-magnifying-glass" />
        </Input>
      </div>
      {query && <span className="text-ui-fg-subtle min-w-14 text-xs tabular-nums">{matches}</span>}
      <span className="bg-ui-active mx-1 h-5 w-px" />
      <Button size="sm" onClick={onAddPage} iconPlacement="before">
        <Button.Icon icon="fa-solid fa-plus" />
        Page
      </Button>
      <Button size="sm" intent="secondary" onClick={onAddFolder} iconPlacement="before">
        <Button.Icon icon="fa-solid fa-folder-plus" />
        Folder
      </Button>
      <span className="text-ui-fg-subtle hidden px-1 text-xs xl:inline">
        {pages} · {folders} · {actions}
      </span>
      {children}
    </div>
  );
};

export default SitemapToolbar;
