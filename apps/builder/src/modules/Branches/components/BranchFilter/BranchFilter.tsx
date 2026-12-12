import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { countsOf, openByActivity } from '../../helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';

export type BranchFilterProps = {
  branches: readonly BranchSummary[];
  /** The branch shown alone; every one when none. */
  only?: string;
  onChange: (only: string | undefined) => void;
};

/**
 * Which branches the graph draws: all of them that fit, or one open branch alone with its whole line — the open ones
 * only, the latest to move first, so the list stays as long as what is being worked on. A merged one is drawn among
 * all.
 */
const BranchFilter = ({ branches, only, onChange }: BranchFilterProps) => {
  const open = openByActivity(branches);

  const handleChange = useCallback((value: string) => onChange(value === '' ? undefined : value), [onChange]);

  return (
    <Select size="xs" aria-label="Branches shown" value={only ?? ''} onChange={handleChange}>
      <option value="">All branches · {countsOf(branches)}</option>
      {open.map(branch => (
        <option key={branch.name} value={branch.name}>
          {branch.name}
        </option>
      ))}
    </Select>
  );
};

export default BranchFilter;
