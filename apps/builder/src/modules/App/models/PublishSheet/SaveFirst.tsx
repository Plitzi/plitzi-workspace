import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import { ENVIRONMENT_META } from '../../helpers/environments';

import type { PublishedEnvironment } from '../../helpers/environments';
import type { SpaceSnapshot, SpaceVersionChanges } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type SaveFirstProps = {
  environment: PublishedEnvironment;
  latest: SpaceSnapshot | undefined;
  /** What changed in the editor since that version: nothing, and there is nothing to keep. */
  changes: SpaceVersionChanges | undefined;
  checked: boolean;
  description: string;
  onChecked: (checked: boolean) => void;
  onDescription: (description: string) => void;
};

const countOf = (total: number) => (total === 1 ? '1 change' : `${String(total)} changes`);

/**
 * Whether what is in the editor is kept as the environment's next version before the domain shows its latest — the
 * step Snapshot is, done here; required when the environment has none, and not offered when nothing changed.
 */
const SaveFirst = ({
  environment,
  latest,
  changes,
  checked,
  description,
  onChecked,
  onDescription
}: SaveFirstProps) => {
  const label = ENVIRONMENT_META[environment].label;
  const handleChecked = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChecked(event.target.checked),
    [onChecked]
  );
  const handleDescription = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onDescription(event.target.value),
    [onDescription]
  );

  if (latest && changes?.total === 0) {
    return (
      <span className="text-ui-fg-subtle flex items-center gap-1.5 text-xs">
        <i className="fa-solid fa-check text-emerald-500" aria-hidden />
        Your current draft is already {label} v{latest.revision}.
      </span>
    );
  }

  return (
    <div className="bg-ui-raised flex flex-col gap-2 rounded-lg px-3 py-2.5">
      {latest ? (
        <Checkbox
          size="xs"
          checked={checked}
          label={
            <span className="ml-1.5 flex flex-col gap-0.5 font-normal">
              <span className="text-ui-fg text-sm">Save your current changes as a new {label} version first</span>
              <span className="text-ui-fg-subtle text-xs">
                {changes ? `${countOf(changes.total)} since v${String(latest.revision)}. ` : ''}
                {checked
                  ? 'They are included in this publish.'
                  : `If unchecked, it shows v${String(latest.revision)} and your changes stay in the draft.`}
              </span>
            </span>
          }
          onChange={handleChecked}
        />
      ) : (
        <span className="text-ui-fg text-sm">
          {label} has no versions yet. Your current changes will be saved as the first one.
        </span>
      )}
      {checked && (
        <label className="flex flex-col gap-1">
          <span className="text-ui-fg text-xs font-medium">What changed? (optional)</span>
          <input
            type="text"
            maxLength={200}
            value={description}
            placeholder="New pricing section, fixed the contact form…"
            className="border-ui-line bg-ui-panel text-ui-fg focus:border-primary-500 rounded-md border px-2 py-1.5 text-sm outline-none"
            onChange={handleDescription}
          />
        </label>
      )}
    </div>
  );
};

export default SaveFirst;
