import { useMemo } from 'react';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { branchTonesOf } from '../helpers';

import type { LaneTone } from '../helpers';
import type { BranchSummary } from '@plitzi/sdk-shared/branches';
import type { TCollaborationTool } from '@plitzi/sdk-shared/network';

const branchesOf = (response: { SpaceBranches: { branches: BranchSummary[]; gate: TCollaborationTool } } | undefined) =>
  response?.SpaceBranches.branches;

/**
 * The space's open branches — the ones a comparison is drawn for, each with its preview address — and each branch's
 * colour as the panel's graph draws it. Read as the Branches panel reads them: the same request, answered once.
 */
const useOpenBranches = (): {
  branches: BranchSummary[] | undefined;
  tones: Record<string, LaneTone>;
  failed: boolean;
} => {
  const { data, error } = useGraphQL('SpaceBranches', branchesOf, undefined, { revalidateOnMount: true });

  return useMemo(
    () => ({
      branches: data?.filter(branch => !branch.merged),
      tones: branchTonesOf(data ?? []),
      failed: error !== undefined
    }),
    [data, error]
  );
};

export default useOpenBranches;
