import { useEffect } from 'react';

import { pConsole } from '@plitzi/sdk-shared/devTools';

export type FailureLogParams = { id: string; label: string; errorMessage: string };

/**
 * Says in the dev tools that a section was left without its data, and why: on the page it looks like one with nothing
 * in it, or like a record that does not exist.
 */
const useFailureLog = ({ id, label, errorMessage }: FailureLogParams) => {
  useEffect(() => {
    if (errorMessage) {
      pConsole.warning('network', `"${label}" was left without its data`, {
        event: id,
        issues: [{ path: id, message: errorMessage }]
      });
    }
  }, [id, label, errorMessage]);
};

export default useFailureLog;
