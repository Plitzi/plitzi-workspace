import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import type { ChangeEvent } from 'react';

export type PartToggleProps = {
  id: string;
  label: string;
  /** What leaving it off means, said under it. */
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: (id: string, checked: boolean) => void;
};

/** One thing that converts or does not: a part of the page, a layer of it, a token it tries. */
const PartToggle = ({ id, label, hint, checked, disabled = false, onToggle }: PartToggleProps) => {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onToggle(id, e.target.checked),
    [id, onToggle]
  );

  return (
    <li className="flex flex-col gap-0.5">
      <Checkbox
        size="xs"
        id={`sketch-convert-${id}`}
        label={label}
        checked={checked}
        disabled={disabled}
        onChange={handleChange}
      />
      {hint && !checked && <span className="text-ui-fg-subtle pl-6 text-xs">{hint}</span>}
    </li>
  );
};

export default PartToggle;
