import { useCallback } from 'react';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import type { TSpaceIssues } from '@plitzi/sdk-shared/network';

/** The document being edited: a published snapshot was read when it was published, and cannot change. */
export const ISSUES_VARIABLES = { environment: 'main' };

/**
 * What is wrong with the space as it is SAVED, read by the same linter the publish gate runs.
 *
 * Kept fresh by `useIssuesReadAgain`, once for the whole builder. `refresh` answers with the fresh list, for a caller
 * that has to decide on it — publishing — rather than just show it.
 */
const useSpaceIssues = () => {
  const { data, error, mutate } = useGraphQL('SpaceIssues', undefined, ISSUES_VARIABLES, { revalidateOnFocus: false });

  const refresh = useCallback(async (): Promise<TSpaceIssues | undefined> => {
    const fresh = await mutate();

    return fresh?.SpaceIssues ?? undefined;
  }, [mutate]);

  return { issues: data?.SpaceIssues ?? undefined, error, refresh };
};

export default useSpaceIssues;
