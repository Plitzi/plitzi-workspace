import { use, useCallback } from 'react';

import { branchNameOf, isBranchDocumentsKey } from '@plitzi/sdk-shared/branches';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import BranchHoldContext from '@pmodules/Reviews/BranchHoldContext';

import { BRANCHES_PANEL_ID } from '../../helpers';

/** Said in the header while the builder works on a branch, never the draft: its name, and the way to the panel. */
const BranchChip = () => {
  const { environment } = useBuilderNetwork();
  const { openPanel } = use(SidebarPanelContext);
  const { review: holding } = use(BranchHoldContext);

  const handleOpen = useCallback(() => openPanel(BRANCHES_PANEL_ID), [openPanel]);

  if (!isBranchDocumentsKey(environment)) {
    return null;
  }

  return (
    <button
      type="button"
      className="flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
      title={
        holding
          ? 'This branch is under review: read only until its reviewers decide. Open the Branches panel'
          : 'You are working on a branch, apart from the draft: open the Branches panel'
      }
      onClick={handleOpen}
    >
      <i className="fa-solid fa-code-branch" aria-hidden />
      {branchNameOf(environment)}
      {holding && (
        <span className="flex items-center gap-1 border-l border-amber-300 pl-1.5 dark:border-amber-500/40">
          <i className="fa-solid fa-lock text-[10px]" aria-hidden />
          In review
        </span>
      )}
    </button>
  );
};

export default BranchChip;
