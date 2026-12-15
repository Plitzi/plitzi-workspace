import clsx from 'clsx';
import { useCallback } from 'react';

import { SKETCH_UI, keepFromPage } from '../../../../../../helpers/pointer';

export type GapButtonProps = {
  /** Where between the bands, on the page. */
  y: number;
  x: number;
  zoom: number;
  open: boolean;
  onOpen: (y: number) => void;
};

/** A "+" between two bands of a page: a block put there, what is under it moved down. */
const GapButton = ({ y, x, zoom, open, onOpen }: GapButtonProps) => {
  const handleClick = useCallback(() => onOpen(y), [onOpen, y]);

  return (
    <button
      {...SKETCH_UI}
      type="button"
      title="Put a block here"
      aria-label="Put a block here"
      aria-expanded={open}
      className={clsx(
        'absolute flex size-6 cursor-pointer items-center justify-center rounded-full border text-xs shadow-sm',
        {
          'border-sky-500 bg-sky-500 text-white': open,
          'border-ui-line bg-ui-panel text-ui-fg-muted hover:text-ui-fg hover:border-sky-500': !open
        }
      )}
      style={{ left: x, top: y, transform: `translate(-50%, -50%) scale(${String(1 / zoom)})`, zIndex: 2147482000 }}
      onPointerDown={keepFromPage}
      onClick={handleClick}
    >
      <i className="fa-solid fa-plus" aria-hidden />
    </button>
  );
};

export default GapButton;
