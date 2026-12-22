import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import type { MergeChoice } from '@plitzi/sdk-shared/branches';

export type ConflictChoiceProps = {
  conflictKey: string;
  said: string;
  value?: MergeChoice;
  onChoose: (key: string, choice: MergeChoice) => void;
};

/** One thing both the branch and the draft changed: what it is, and which stays. */
const ConflictChoice = ({ conflictKey, said, value, onChoose }: ConflictChoiceProps) => {
  const handleChange = useCallback(
    (picked: string) => {
      if (picked === 'branch' || picked === 'main') {
        onChoose(conflictKey, picked);
      }
    },
    [conflictKey, onChoose]
  );

  return (
    <span className="flex flex-col gap-1">
      <span>
        <b className="font-medium">Both changed:</b> {said}
      </span>
      <Select size="xs" aria-label={`Version to keep: ${said}`} value={value ?? ''} onChange={handleChange}>
        <option value="">Choose which to keep…</option>
        <option value="branch">This branch’s</option>
        <option value="main">The draft’s</option>
      </Select>
    </span>
  );
};

export default ConflictChoice;
