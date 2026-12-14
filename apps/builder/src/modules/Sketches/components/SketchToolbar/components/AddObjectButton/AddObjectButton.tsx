import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import type { SketchObjectKind } from '@plitzi/sdk-shared/sketch';

export type AddObjectButtonProps = {
  kind: SketchObjectKind;
  icon: string;
  label: string;
  disabled: boolean;
  onAdd: (kind: SketchObjectKind) => void;
};

/** Adds an object of one kind to the selected page, in the middle of what is in view. */
const AddObjectButton = ({ kind, icon, label, disabled, onAdd }: AddObjectButtonProps) => {
  const handleClick = useCallback(() => onAdd(kind), [kind, onAdd]);

  return (
    <Button size="xs" intent="secondary" title={label} aria-label={label} disabled={disabled} onClick={handleClick}>
      <Button.Icon icon={icon} />
    </Button>
  );
};

export default AddObjectButton;
