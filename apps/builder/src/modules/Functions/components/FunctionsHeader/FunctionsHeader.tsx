import Button from '@plitzi/plitzi-ui/Button';

import { SaveStateBadge } from '@pmodules/FileTree';
import { withModifier } from '@pmodules/Keyboard';

import { declaredLabel } from '../../helpers';

import type { SaveState } from '@pmodules/FileTree';

export type FunctionsHeaderProps = {
  /** Where the files stand — none for a space with no functions yet. */
  state?: SaveState;
  /** How many of each the code declares, said under the name: what the panel holds at a glance. */
  declared: { tasks: number; routes: number; jobs: number };
  canSave: boolean;
  isSaving: boolean;
  /** Whether there are changes to discard. */
  canDiscard: boolean;
  /** Whether there is a saved draft to remove. */
  canRemove: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onRemove: () => void;
};

/** The panel's name and what it is for, where the files stand, and saving them — the one thing done most. */
const FunctionsHeader = ({
  state,
  declared,
  canSave,
  isSaving,
  canDiscard,
  canRemove,
  onSave,
  onDiscard,
  onRemove
}: FunctionsHeaderProps) => (
  <header className="border-ui-line flex shrink-0 items-center justify-between gap-6 border-b px-6 py-3">
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex items-baseline gap-3">
        <h2 className="text-ui-fg text-base font-semibold">Functions</h2>
        <span className="text-ui-fg-subtle text-xs tabular-nums">{declaredLabel(declared)}</span>
      </div>
      <p className="text-ui-fg-muted truncate text-xs">
        Server code in TypeScript. Tasks are steps that any action can run. Routes answer HTTP requests under{' '}
        <code>/fn</code>.
      </p>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {state && <SaveStateBadge state={state} />}
      {canDiscard && (
        <Button
          size="sm"
          intent="secondary"
          iconPlacement="before"
          title="Discard every unsaved change and go back to what was last saved"
          onClick={onDiscard}
        >
          <i className="fa-solid fa-rotate-left" />
          Discard
        </Button>
      )}
      {canRemove && (
        <Button size="sm" intent="secondary" title="Remove the space’s functions" onClick={onRemove}>
          <i className="fa-regular fa-trash-can" />
        </Button>
      )}
      <Button size="sm" disabled={!canSave} title={`Save — ${withModifier('S')}`} onClick={onSave}>
        {isSaving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  </header>
);

export default FunctionsHeader;
