import { useCallback, useEffect, useMemo, useState } from 'react';

import useActivityAdded from '@pmodules/Network/hooks/useActivityAdded';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import BranchChangesContext from './BranchChangesContext';
import { panelsChanged } from '../../helpers';
import useWorkingBranch from '../../useWorkingBranch';

import type { BranchComparison } from '@plitzi/sdk-shared/branches';
import type { PanelId } from '@pmodules/App/panels';
import type { ReactNode } from 'react';

const CHANGES = ['change', 'branch'] as const;

/**
 * Reads what the branch this builder works on changes — its comparison with the draft — and reads it again as the space
 * changes (`useActivityAdded`, one read for a burst): the sidebar marks the panels it touches, and the Branches panel and
 * the comparison list it. Nothing on the draft.
 */
const BranchChangesProvider = ({ children }: { children: ReactNode }) => {
  const branch = useWorkingBranch();
  const { query } = useBuilderNetwork();
  const [comparison, setComparison] = useState<{ branch: string; read: BranchComparison } | undefined>();
  const [moved, setMoved] = useState(0);

  const handleAdded = useCallback(() => setMoved(count => count + 1), []);

  useActivityAdded(CHANGES, handleAdded);

  useEffect(() => {
    if (!branch) {
      return undefined;
    }

    let live = true;
    void query('SpaceBranchCompare', { name: branch }, 'network-only', true).then(answer => {
      const read = answer.result?.SpaceBranchCompare;
      if (live && read) {
        setComparison({ branch, read });
      }
    });

    return () => {
      live = false;
    };
  }, [branch, moved, query]);

  const value = useMemo(() => {
    const current = branch && comparison?.branch === branch ? comparison.read : undefined;

    return current ? { comparison: current, panels: panelsChanged(current.kinds) } : { panels: new Set<PanelId>() };
  }, [branch, comparison]);

  return <BranchChangesContext value={value}>{children}</BranchChangesContext>;
};

export default BranchChangesProvider;
