import { createContext } from 'react';

import type { BranchComparison } from '@plitzi/sdk-shared/branches';
import type { PanelId } from '@pmodules/App/panels';

export type BranchChangesValue = {
  /** The branch this builder works on, set beside the draft: none on the draft, or until it is read. */
  comparison?: BranchComparison;
  /** The sidebar's panels that hold some of what it changes (`panelsChanged`). */
  panels: ReadonlySet<PanelId>;
};

/** What the branch this builder works on changes, read once for every part of the builder that says it. */
const BranchChangesContext = createContext<BranchChangesValue>({ panels: new Set() });

export default BranchChangesContext;
