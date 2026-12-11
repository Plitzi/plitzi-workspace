import { useCallback } from 'react';

import type { MouseEvent } from 'react';

export type CommentPinProps = {
  /** The element it is on — or the elements close together it gathers. */
  elementIds: string[];
  count: number;
  /** Where its element's top right corner is, in the canvas. */
  x: number;
  y: number;
  onOpen: (elementIds: string[]) => void;
};

/** One element's open comments, counted — or those of a few elements close together: pressed, they come forward. */
const CommentPin = ({ elementIds, count, x, y, onOpen }: CommentPinProps) => {
  const handleClick = useCallback(
    (e: MouseEvent) => {
      // The canvas under it would take the click as selecting what is beneath.
      e.stopPropagation();
      onOpen(elementIds);
    },
    [elementIds, onOpen]
  );

  const comments = `${String(count)} open ${count === 1 ? 'comment' : 'comments'}`;
  const where =
    elementIds.length === 1 ? `on “${elementIds[0]}”` : `on ${String(elementIds.length)} elements close together`;

  return (
    <button
      type="button"
      className="plitzi-component--comment-pin"
      style={{ left: `${String(x)}px`, top: `${String(y)}px` }}
      title={`${comments} ${where}`}
      aria-label={`${comments} ${where}`}
      onClick={handleClick}
    >
      {count}
    </button>
  );
};

export default CommentPin;
