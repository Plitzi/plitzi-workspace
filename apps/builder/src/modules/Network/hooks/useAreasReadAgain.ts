import { useEffect } from 'react';
import { useSWRConfig } from 'swr';

import useBuilderNetwork from './useBuilderNetwork';
import { SPACE_AREA_VIEWS } from '../helpers/spaceAreas';

/** How long a burst of writes is gathered before it is read: one read for a push of many files. */
export const AREAS_GATHER_MS = 400;

/**
 * Reads again what the builder shows of an area of the space once anyone else writes it — another person, an agent, the
 * CLI — so data, actions or keys arrive as the canvas's edits do. A burst is read once, after it settles; what is not on
 * show is read when it opens.
 */
const useAreasReadAgain = (): void => {
  const { subscriptionManager } = useBuilderNetwork();
  const { mutate } = useSWRConfig();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let due = new Set<unknown>();
    const off = subscriptionManager.subscribe('SPACE_AREA_UPDATED', ({ area }) => {
      for (const query of SPACE_AREA_VIEWS[area].queries) {
        due.add(query);
      }

      clearTimeout(timer);
      timer = setTimeout(() => {
        const queries = due;
        due = new Set();
        // A query is kept under its name and its variables (`useGraphQL`): every reading of it, whatever it asked for.
        void mutate(key => Array.isArray(key) && queries.has(key[0]));
      }, AREAS_GATHER_MS);
    });

    return () => {
      clearTimeout(timer);
      off();
    };
  }, [mutate, subscriptionManager]);
};

export default useAreasReadAgain;
