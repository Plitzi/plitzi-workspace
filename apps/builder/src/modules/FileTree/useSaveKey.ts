import { useEffect } from 'react';

import { isSaveKey } from './helpers';

/** ⌘S / Ctrl+S saves, as in every editor — and never asks the browser to save the page. */
const useSaveKey = (save: () => Promise<unknown>): void => {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (isSaveKey(event)) {
        event.preventDefault();
        void save();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [save]);
};

export default useSaveKey;
