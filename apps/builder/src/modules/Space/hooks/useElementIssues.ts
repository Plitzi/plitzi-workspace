import { useMemo } from 'react';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { ISSUES_VARIABLES } from './useSpaceIssues';

import type { TSpaceIssue, TSpaceIssues } from '@plitzi/sdk-shared/network';

export type ElementIssues = {
  /** The element's own that stop a publish, and those that most likely do not do what was meant. */
  errors: TSpaceIssue[];
  warnings: TSpaceIssue[];
  /** The space's whole list, to open from the element's. */
  space: TSpaceIssues | undefined;
};

/**
 * What the space's check says of one element, read from the list the header keeps fresh: selecting an element asks the
 * server nothing — the check is a reading of the whole space.
 */
const useElementIssues = (elementId: string): ElementIssues => {
  const { data } = useGraphQL('SpaceIssues', undefined, ISSUES_VARIABLES, {
    revalidateOnFocus: false,
    revalidateIfStale: false
  });
  const space = data?.SpaceIssues ?? undefined;

  return useMemo(
    () => ({
      errors: space?.errors.filter(issue => issue.elementId === elementId) ?? [],
      warnings: space?.warnings.filter(issue => issue.elementId === elementId) ?? [],
      space
    }),
    [space, elementId]
  );
};

export default useElementIssues;
