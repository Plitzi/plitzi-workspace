import { useCallback } from 'react';

import type { KeyboardEvent } from 'react';

/** Escape lets go of a form drawn in its list, as Cancel does — and only of it: the key goes no further. */
const useFormEscape = (onClose: (() => void) | undefined): ((e: KeyboardEvent) => void) =>
  useCallback(
    (e: KeyboardEvent) => {
      // A picker open from it is drawn elsewhere, and takes its own.
      if (e.key === 'Escape' && e.target instanceof Node && e.currentTarget.contains(e.target)) {
        e.stopPropagation();
        onClose?.();
      }
    },
    [onClose]
  );

export default useFormEscape;
