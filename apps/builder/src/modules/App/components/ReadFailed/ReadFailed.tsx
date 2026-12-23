import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import Notice from '../Notice';

export type ReadFailedProps = {
  /** What was not read, as the sentence starts: "The assets". */
  what: string;
  onRetry: () => unknown;
  className?: string;
};

/**
 * Said where a list or an editor would be, when what it shows could not be read: an empty panel says that there is
 * nothing, and one with an example to start from had it saved over what the space has.
 */
const ReadFailed = ({ what, onRetry, className }: ReadFailedProps) => {
  const handleRetry = useCallback(() => void onRetry(), [onRetry]);

  return (
    <Notice tone="danger" className={className}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>{`${what} could not be read. Nothing was changed.`}</span>
        <Button size="xs" intent="secondary" onClick={handleRetry}>
          Try again
        </Button>
      </span>
    </Notice>
  );
};

export default ReadFailed;
