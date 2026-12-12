import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import { GUTTER, PANEL_WIDTH, PreviewDockContext } from '@pmodules/Builder/components/BuilderArea/previewDockRoom';

import BranchCompare from './BranchCompare';
import useComparedPath from './useComparedPath';
import useOpenBranches from '../../hooks/useOpenBranches';

export type BranchCompareCanvasProps = { branch: string };

/**
 * A branch set against the draft in the preview, where the canvas is and on its ground: the page open in it first,
 * looked at as the preview's panel beside it says (its Branches tab) — where another branch is picked, or none.
 */
const BranchCompareCanvas = ({ branch }: BranchCompareCanvasProps) => {
  const { compareBranch, compareView, setCompareView } = use(AppContext);
  const docked = use(PreviewDockContext);
  const [definition] = useBuilderStore('schema.definition');
  const { branches, tones, failed } = useOpenBranches();
  const found = branches?.find(each => each.name === branch);
  const path = useComparedPath();

  const handleStop = useCallback(() => compareBranch(undefined), [compareBranch]);

  if (!found?.previewUrl || !definition.permanentUrl) {
    return (
      <div className="text-ui-fg-muted absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm">
        {failed
          ? 'The branches could not be read.'
          : branches
            ? `There is no open branch “${branch}” on this space: it was merged or removed.`
            : 'Loading the draft and the branch…'}
        {branches && (
          <Button size="xs" intent="secondary" onClick={handleStop}>
            Back to the page
          </Button>
        )}
      </div>
    );
  }

  return (
    <BranchCompare
      key={branch}
      branch={branch}
      tone={tones[branch] ?? 'sky'}
      previewUrl={found.previewUrl}
      path={path}
      permanentUrl={definition.permanentUrl}
      view={compareView}
      onView={setCompareView}
      placement="canvas"
      reserveRight={docked ? PANEL_WIDTH + GUTTER * 2 : 0}
    />
  );
};

export default BranchCompareCanvas;
