import { useCallback, useEffect, useMemo, useState } from 'react';

import { createKeptWork } from './keptWork';
import useKeptKey from './useKeptKey';
import { modifiedIn, NO_WORK, onSaved, takingSaved } from './workingFiles';

import type { Files, WorkingFiles } from './workingFiles';

const kept = createKeptWork<WorkingFiles>();

/**
 * The files of an editor over a saved copy that others save too: what is written here stays through their saves, and
 * through closing the section it is written in (`createKeptWork`).
 */
const useWorkingFiles = (editor: string, saved: Files | undefined) => {
  const key = useKeptKey(editor);
  const [work, setWork] = useState<WorkingFiles>(() => kept.find(key) ?? NO_WORK);
  const modified = useMemo(() => modifiedIn(work), [work]);

  useEffect(() => {
    if (saved) {
      setWork(current => onSaved(current, saved));
    }
  }, [saved]);

  useEffect(() => {
    if (modified.length > 0) {
      kept.keep(key, work);
    } else {
      kept.drop(key);
    }
  }, [key, modified.length, work]);

  const setFiles = useCallback(
    (next: (files: Files) => Files) => setWork(current => ({ ...current, files: next(current.files) })),
    []
  );
  const takeSaved = useCallback((file: string) => setWork(current => takingSaved(current, file)), []);
  const discard = useCallback(() => setWork(({ from }) => ({ from, files: from, clashes: [] })), []);

  return { files: work.files, modified, clashes: work.clashes, setFiles, takeSaved, discard };
};

export default useWorkingFiles;
