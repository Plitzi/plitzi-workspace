import { use, useCallback } from 'react';

import { branchNameOf, isBranchEnvironment } from '@plitzi/sdk-shared/branches';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { BRANCHES_PANEL_ID } from '../../helpers';

/** Said in the header while the builder works on a branch, never the draft: its name, and the way to the panel. */
const BranchChip = () => {
  const { environment } = useBuilderNetwork();
  const { openPanel } = use(SidebarPanelContext);

  const handleOpen = useCallback(() => openPanel(BRANCHES_PANEL_ID), [openPanel]);

  if (!isBranchEnvironment(environment)) {
    return null;
  }

  return (
    <button
      type="button"
      className="flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
      title="You are working on a branch, apart from the draft: open the Branches panel"
      onClick={handleOpen}
    >
      <i className="fa-solid fa-code-branch" aria-hidden />
      {branchNameOf(environment)}
    </button>
  );
};

export default BranchChip;
