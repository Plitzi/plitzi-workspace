import { useEffect, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import BranchCompare from './BranchCompare';
import { DEFAULT_COMPARE_VIEW } from './compare';
import useOpenBranches from '../../hooks/useOpenBranches';

export type BranchCompareTabProps = { branch: string; path: string };

/**
 * A tab the builder opened to compare a branch with the draft (`?compare=<branch>&path=<page>`), nothing else of the
 * builder in it: the branch's preview address read from the server — its key never in the tab's own address — and its
 * colour as the panel's graph draws it.
 */
const BranchCompareTab = ({ branch, path }: BranchCompareTabProps) => {
  const [definition] = useBuilderStore('schema.definition');
  const { branches, tones, failed } = useOpenBranches();
  const [view, setView] = useState(DEFAULT_COMPARE_VIEW);
  const found = branches?.find(each => each.name === branch);
  const tone = tones[branch] ?? 'sky';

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
        view={view}
        onView={setView}
      />
    );
  }

  const said = failed
    ? 'The branches could not be loaded. Reload the tab.'
    : branches && !found
      ? `There is no open branch “${branch}” on this space: it was merged or removed.`
      : 'Loading the draft and the branch…';

  return (
    <main className="bg-ui-panel text-ui-fg-muted fixed inset-0 flex items-center justify-center text-sm">{said}</main>
  );
};

export default BranchCompareTab;
