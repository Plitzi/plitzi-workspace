import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';

export type SavedElsewhereProps = {
  /** A file somebody else saved while it was being edited here. */
  file: string;
  onTake: (file: string) => void;
};

/** Said of a file two people wrote at once: which one saving keeps, and the way to theirs. */
const SavedElsewhere = ({ file, onTake }: SavedElsewhereProps) => {
  const handleTake = useCallback(() => onTake(file), [file, onTake]);

  return (
    <Notice tone="caution">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>
          Somebody else saved <b className="font-semibold">{file}</b> while you were changing it. You see yours: saving
          replaces theirs.
        </span>
        <Button size="xs" intent="secondary" onClick={handleTake}>
          Use theirs
        </Button>
      </span>
    </Notice>
  );
};

export default SavedElsewhere;
