import { useEffect, useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import BranchCompare from './BranchCompare';
import { lanesFor, tonesFor, branchesShown } from '../../helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';
import type { TCollaborationTool } from '@plitzi/sdk-shared/network';

export type BranchCompareTabProps = { branch: string; path: string };

const branchesOf = (response: { SpaceBranches: { branches: BranchSummary[]; gate: TCollaborationTool } } | undefined) =>
  response?.SpaceBranches.branches;

/**
 * A tab the builder opened to compare a branch with the draft (`?compare=<branch>&path=<page>`), nothing else of the
 * builder in it: the branch's preview address read from the server — its key never in the tab's own address — and its
 * colour as the panel's graph draws it.
 */
const BranchCompareTab = ({ branch, path }: BranchCompareTabProps) => {
  const [definition] = useBuilderStore('schema.definition');
  const { data: branches, error } = useGraphQL('SpaceBranches', branchesOf, undefined, { revalidateOnMount: true });
  const found = branches?.find(each => each.name === branch && !each.merged);
  const tone = useMemo(() => {
    const { shown } = branchesShown(branches ?? []);
    const sorted = [...shown].sort((a, b) => a.createdAt - b.createdAt);

    return tonesFor(sorted, lanesFor(sorted).laneOf)[branch] ?? 'sky';
  }, [branch, branches]);

  useEffect(() => {
    document.title = `${branch} vs the draft — Plitzi`;
  }, [branch]);

  if (found?.previewUrl && definition.permanentUrl) {
    return (
      <BranchCompare
        branch={branch}
        tone={tone}
        previewUrl={found.previewUrl}
        path={path}
        permanentUrl={definition.permanentUrl}
      />
    );
  }

  const said = error
    ? 'The branches could not be read: reload the tab.'
    : branches && !found
      ? `There is no open branch “${branch}” on this space: it was merged or removed.`
      : 'Loading the draft and the branch…';

  return (
    <main className="bg-ui-panel text-ui-fg-muted fixed inset-0 flex items-center justify-center text-sm">{said}</main>
  );
};

export default BranchCompareTab;
