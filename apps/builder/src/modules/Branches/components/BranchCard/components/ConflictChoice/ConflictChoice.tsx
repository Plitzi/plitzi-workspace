import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import type { BranchConflict, MergeChoice } from '@plitzi/sdk-shared/branches';

export type ConflictChoiceProps = {
  conflict: BranchConflict;
  value?: MergeChoice;
  onChoose: (key: string, choice: MergeChoice) => void;
};

/** What each side left, one under the other: the values they disagree on, or — a thing kept by one — what each did. */
const SIDE = 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5';

/** One thing both the branch and the draft changed: what each left there, who did on the draft, and which stays. */
const ConflictChoice = ({ conflict, value, onChoose }: ConflictChoiceProps) => {
  const { key, said, inDraft, draftBy, parts } = conflict;

  const handleChange = useCallback(
    (picked: string) => {
      if (picked === 'branch' || picked === 'main') {
        onChoose(key, picked);
      }
    },
    [key, onChoose]
  );

  const draft = draftBy ? `Draft, @${draftBy}` : 'Draft';

  return (
    <span className="flex flex-col gap-1.5">
      <span>
        <b className="font-medium">Both changed:</b> {said}
      </span>
      {parts.length === 0 && (
        <span className={SIDE}>
          <span className="text-ui-fg-subtle">{draft}</span>
          <span className="wrap-anywhere">{inDraft}</span>
        </span>
      )}
      {parts.map(({ part, branch, draft: left }) => (
        <span key={part} className={SIDE}>
          <b className="col-span-2 font-medium">{part}</b>
          <span className="text-ui-fg-subtle">Branch</span>
          <span className="wrap-anywhere">{branch}</span>
          <span className="text-ui-fg-subtle">{draft}</span>
          <span className="wrap-anywhere">{left}</span>
        </span>
      ))}
      <Select size="xs" aria-label={`Version to keep: ${said}`} value={value ?? ''} onChange={handleChange}>
        <option value="">Choose which to keep…</option>
        <option value="branch">This branch’s</option>
        <option value="main">The draft’s</option>
      </Select>
    </span>
  );
};

export default ConflictChoice;
