import { use, useEffect, useRef } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import ReviewsContext from '../../ReviewsContext';

/** How long the draft rests before the pages' standing is read again: one read for a burst of edits. */
const SETTLE_MS = 3000;

/** Reads the pages' standing again a moment after the draft changes — anyone's edit, this editor's too. Draws nothing. */
const PageStatusSync = () => {
  const [flat] = useBuilderStore('schema.flat');
  const { refreshPages } = use(ReviewsContext);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;

      return undefined;
    }

    const timer = setTimeout(refreshPages, SETTLE_MS);

    return () => clearTimeout(timer);
  }, [flat, refreshPages]);

  return null;
};

export default PageStatusSync;
