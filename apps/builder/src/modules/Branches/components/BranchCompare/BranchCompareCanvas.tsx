import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useState } from 'react';

import { placeKey } from '@plitzi/sdk-shared/branches';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import { GUTTER, PANEL_WIDTH, PreviewDockContext } from '@pmodules/Builder/components/BuilderArea/previewDockRoom';
import useActivityAdded from '@pmodules/Network/hooks/useActivityAdded';

import BranchCompare from './BranchCompare';
import useComparedPath from './useComparedPath';
import useOpenBranches from '../../hooks/useOpenBranches';

export type BranchCompareCanvasProps = { branch: string };

/** What redraws a side: a change of its documents, by anyone. */
const CHANGE_KINDS = ['change'] as const;

/**
 * A branch set against the draft in the preview, where the canvas is and on its ground: the page open in it first,
 * looked at as the preview's panel beside it says (its Compare tab) — where another branch is picked, or none.
 */
const BranchCompareCanvas = ({ branch }: BranchCompareCanvasProps) => {
  const { compareBranch, compareView, setCompareView, compareReloads, setCompareChanges, revealRequest } =
    use(AppContext);
  const docked = use(PreviewDockContext);
  const [definition] = useBuilderStore('schema.definition');
  const { branches, tones, failed } = useOpenBranches();
  const found = branches?.find(each => each.name === branch);
  const path = useComparedPath();
  // A change to the draft or to this branch — by anyone, an agent too — draws that side again as it is now.
  const [changed, setChanged] = useState({ draft: 0, branch: 0 });
  const handleChanges = useCallback(
    (places: string[]) =>
      setChanged(previous => ({
        draft: previous.draft + (places.includes(placeKey({ environment: 'main' })) ? 1 : 0),
        branch: previous.branch + (places.includes(placeKey({ environment: 'main', branch })) ? 1 : 0)
      })),
    [branch]
  );
  useActivityAdded(CHANGE_KINDS, handleChanges);

  const handleStop = useCallback(() => compareBranch(undefined), [compareBranch]);

  if (!found?.previewUrl || !definition.permanentUrl) {
    return (
      <div className="text-ui-fg-muted absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm">
        {failed
          ? 'The branches could not be loaded.'
          : branches
            ? `There is no open branch “${branch}” on this space. It was merged or removed.`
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
      changed={changed}
      reloads={compareReloads}
      onChanges={setCompareChanges}
      {...(revealRequest ? { revealRequest } : {})}
    />
  );
};

export default BranchCompareCanvas;
