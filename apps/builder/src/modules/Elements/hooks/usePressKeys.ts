import { useCallback } from 'react';

import type { KeyboardEvent } from 'react';

/** Enter and Space on something that acts as a button without being one: a tile that is also dragged. */
const usePressKeys = (onPress: () => void) =>
  useCallback(
    (e: KeyboardEvent) => {
      if (e.target === e.currentTarget && !e.repeat && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onPress();
      }
    },
    [onPress]
  );

export default usePressKeys;
