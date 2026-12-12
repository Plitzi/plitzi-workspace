import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { countsOf } from '../../helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';

export type BranchFilterProps = {
  branches: readonly BranchSummary[];
  /** The branch shown alone; every one when none. */
  only?: string;
  onChange: (only: string | undefined) => void;
};

/** Which branches the graph draws: all of them that fit, or one alone with its whole line — open or merged. */
const BranchFilter = ({ branches, only, onChange }: BranchFilterProps) => {
  const open = branches.filter(branch => !branch.merged);
  const merged = branches.filter(branch => branch.merged);

  const handleChange = useCallback((value: string) => onChange(value === '' ? undefined : value), [onChange]);

  return (
    <Select size="xs" aria-label="Branches shown" value={only ?? ''} onChange={handleChange}>
      <option value="">All branches · {countsOf(branches)}</option>
      {open.length > 0 && (
        <optgroup label="Open">
          {open.map(branch => (
            <option key={branch.name} value={branch.name}>
              {branch.name}
            </option>
          ))}
        </optgroup>
      )}
      {merged.length > 0 && (
        <optgroup label="Merged">
          {merged.map(branch => (
            <option key={branch.name} value={branch.name}>
              {branch.name}
            </option>
          ))}
        </optgroup>
      )}
    </Select>
  );
};

export default BranchFilter;
