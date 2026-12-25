import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useState } from 'react';

import useMayTest from '../../../../hooks/useMayTest';
import TestStudioContext from '../../../../studio/TestStudioContext';

export type SaveActionsProps = {
  /** Says why a save was refused, or nothing once it was kept. */
  onSaved: (problem: string | undefined) => void;
};

/** Keeps what changed in the test open, or drops it: there only while something is to be kept. */
const SaveActions = ({ onSaved }: SaveActionsProps) => {
  const { flow, dirty, mode, save, discard } = use(TestStudioContext);
  const { mayTest } = useMayTest();
  const [saving, setSaving] = useState(false);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      onSaved(await save());
    } finally {
      setSaving(false);
    }
  }, [onSaved, save]);

  if (!dirty) {
    return null;
  }

  return (
    <span className="flex gap-2">
      <Button size="xs" intent="secondary" disabled={saving || mode !== 'idle'} onClick={discard}>
        Discard
      </Button>
      <Button
        size="xs"
        disabled={saving || mode !== 'idle' || !flow || flow.steps.length === 0 || !mayTest}
        onClick={handleSave}
      >
        {saving ? 'Saving…' : 'Save'}
      </Button>
    </span>
  );
};

export default SaveActions;
