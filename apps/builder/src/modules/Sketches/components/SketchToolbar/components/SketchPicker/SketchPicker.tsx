import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import type { SketchSummary } from '@plitzi/sdk-shared/sketch';

export type SketchPickerProps = {
  sketches: readonly SketchSummary[];
  openId: string;
  /** None left on the plan: a new one is not offered, and why is said. */
  full: string | undefined;
  onOpen: (sketchId: string) => void;
  onCreate: () => void;
  onDelete: () => void;
};

/** Which of the space's sketches is open, a new one, and deleting the open one. */
const SketchPicker = ({ sketches, openId, full, onOpen, onCreate, onDelete }: SketchPickerProps) => {
  const handleChange = useCallback((value: string) => onOpen(value), [onOpen]);

  return (
    <div className="flex items-center gap-1">
      <Select size="xs" className="w-44" aria-label="Open sketch" value={openId} onChange={handleChange}>
        {sketches.map(sketch => (
          <option key={sketch.id} value={sketch.id}>
            {sketch.title}
          </option>
        ))}
      </Select>
      <Button
        size="xs"
        intent="secondary"
        title={full ?? 'New sketch'}
        aria-label="New sketch"
        disabled={full !== undefined}
        onClick={onCreate}
      >
        <Button.Icon icon="fa-solid fa-plus" />
      </Button>
      <Button
        size="xs"
        intent="secondary"
        title="Delete this sketch"
        aria-label="Delete this sketch"
        onClick={onDelete}
      >
        <Button.Icon icon="fa-regular fa-trash-can" />
      </Button>
    </div>
  );
};

export default SketchPicker;
