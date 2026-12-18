import clsx from 'clsx';
import { useCallback } from 'react';

export type FrameMarkerProps = {
  offset: string;
  /** The place on the timeline it marks, as a percentage: a frame written for two places has a marker at each. */
  at: number;
  selected: boolean;
  onSelect: (offset: string, at: number) => void;
};

/** A frame on the timeline, where it plays: picked to edit it, and the preview taken to it. */
const FrameMarker = ({ offset, at, selected, onSelect }: FrameMarkerProps) => {
  const handleClick = useCallback(() => onSelect(offset, at), [at, offset, onSelect]);

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Frame at ${offset}`}
      title={`Frame at ${offset}`}
      className="absolute top-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center"
      style={{ left: `${String(at)}%` }}
      onClick={handleClick}
    >
      <span
        aria-hidden
        className={clsx(
          'block h-2.5 w-2.5 rotate-45 rounded-[2px] border',
          selected ? 'border-violet-500 bg-violet-500' : 'border-ui-line-strong bg-ui-panel hover:border-violet-400'
        )}
      />
    </button>
  );
};

export default FrameMarker;
