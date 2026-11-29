import Button from '@plitzi/plitzi-ui/Button';

import type { ReactNode } from 'react';

export type SaveBarProps = {
  /** Something in the card differs from what is saved. */
  dirty: boolean;
  saving?: boolean;
  /** What saving does that a person should know first — said beside Save while there is something to save. */
  note?: ReactNode;
  /** What saving said: done, or why not — shown until the next change, in place of the note. */
  result?: ReactNode;
  saveLabel?: string;
  /** Saving is refused until the card is whole: the button says it is not ready. */
  disabled?: boolean;
  onSave: () => void;
  onDiscard?: () => void;
};

/**
 * The foot of a card whose changes go out together, and only when asked: what saving does, Discard and Save. A
 * setting that saves as it changes never has one — the card says nothing it does not do.
 */
const SaveBar = ({
  dirty,
  saving = false,
  note,
  result,
  saveLabel = 'Save',
  disabled = false,
  onSave,
  onDiscard
}: SaveBarProps) => (
  <>
    <div className="text-ui-fg-muted flex min-w-0 grow items-center gap-2 text-xs leading-relaxed">
      {result}
      {!result && dirty && note}
      {!result && !dirty && <span className="text-ui-fg-subtle">Nothing to save.</span>}
    </div>
    {onDiscard && dirty && (
      <Button size="sm" intent="secondary" disabled={saving} onClick={onDiscard}>
        Discard
      </Button>
    )}
    <Button size="sm" disabled={!dirty || saving || disabled} onClick={onSave}>
      {saving ? 'Saving…' : saveLabel}
    </Button>
  </>
);

export default SaveBar;
