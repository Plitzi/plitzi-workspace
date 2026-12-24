import Button from '@plitzi/plitzi-ui/Button';

import { SaveStateBadge } from '@pmodules/FileTree';
import { withModifier } from '@pmodules/Keyboard';

import { filesLabel } from '../../helpers';

import type { SaveState } from '@pmodules/FileTree';

export type DataHeaderProps = {
  /** Where the files stand — none for data never saved. */
  state?: SaveState;
  /** How many files the data holds, said beside the name. */
  files: number;
  canSave: boolean;
  isSaving: boolean;
  /** Whether there are changes to discard. */
  canDiscard: boolean;
  onSave: () => void;
  onDiscard: () => void;
};

/** The panel's name and what it is for, where the files stand, and saving them. */
const DataHeader = ({ state, files, canSave, isSaving, canDiscard, onSave, onDiscard }: DataHeaderProps) => (
  <header className="border-ui-line flex shrink-0 items-center justify-between gap-6 border-b px-6 py-3">
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex items-baseline gap-3">
        <h2 className="text-ui-fg text-base font-semibold">Data</h2>
        <span className="text-ui-fg-subtle text-xs tabular-nums">{filesLabel(files)}</span>
      </div>
      <p className="text-ui-fg-muted truncate text-xs">
        JSON that pages read on the server, with <code>query: &apos;/data/&lt;file&gt;&apos;</code> with{' '}
        <code>runtime: &apos;server&apos;</code>. The files themselves are never public.
      </p>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {state && <SaveStateBadge state={state} />}
      {canDiscard && (
        <Button
          size="sm"
          intent="secondary"
          iconPlacement="before"
          title="Discard all unsaved changes and go back to the last save"
          onClick={onDiscard}
        >
          <i className="fa-solid fa-rotate-left" />
          Discard
        </Button>
      )}
      <Button size="sm" disabled={!canSave} title={`Save — ${withModifier('S')}`} onClick={onSave}>
        {isSaving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  </header>
);

export default DataHeader;
