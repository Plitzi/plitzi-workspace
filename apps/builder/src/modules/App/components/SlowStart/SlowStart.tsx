import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useEffect, useState } from 'react';

import EmptyState from '../EmptyState';

/** How long a space may take to open with nothing said: most are read in well under a second. */
export const SLOW_START_MS = 8000;

/**
 * Drawn while the space is read: nothing at first, and once that takes too long what is going on and a way to ask again
 * — a request nobody answered left a blank window for as long as it was open.
 */
const SlowStart = () => {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_START_MS);

    return () => clearTimeout(timer);
  }, []);
  const handleReload = useCallback(() => window.location.reload(), []);

  return isSlow ? (
    <div className="bg-ui-panel flex h-screen w-full items-center justify-center" role="status">
      <EmptyState
        icon="fa-solid fa-hourglass-half"
        title="Your space is taking long to open"
        description="Plitzi has not answered yet. It opens here as soon as it does. Your saved work is safe."
        action={
          <Button size="sm" onClick={handleReload}>
            Reload
          </Button>
        }
      />
    </div>
  ) : null;
};

export default SlowStart;
