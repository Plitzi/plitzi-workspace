import { useCallback } from 'react';

import type { MouseEvent } from 'react';

export type CommentPinProps = {
  elementId: string;
  count: number;
  /** Where its element's top right corner is, in the canvas. */
  x: number;
  y: number;
  onOpen: (elementId: string) => void;
};

/** One element's open comments, counted: pressed, its threads come forward. */
const CommentPin = ({ elementId, count, x, y, onOpen }: CommentPinProps) => {
  const handleClick = useCallback(
    (e: MouseEvent) => {
      // The canvas under it would take the click as selecting what is beneath.
      e.stopPropagation();
      onOpen(elementId);
    },
    [elementId, onOpen]
  );

  return (
    <button
      type="button"
      className="plitzi-component--comment-pin"
      style={{ left: `${x}px`, top: `${y}px` }}
      title={`${count} open ${count === 1 ? 'comment' : 'comments'} on “${elementId}”`}
      aria-label={`${count} open ${count === 1 ? 'comment' : 'comments'} on “${elementId}”`}
      onClick={handleClick}
    >
      {count}
    </button>
  );
};

export default CommentPin;
