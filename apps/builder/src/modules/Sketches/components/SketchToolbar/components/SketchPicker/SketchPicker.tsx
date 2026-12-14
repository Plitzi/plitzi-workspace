import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import type { SketchSummary } from '@plitzi/sdk-shared/sketch';
import type { KeyboardEvent } from 'react';

export type SketchPickerProps = {
  sketches: readonly SketchSummary[];
  openId: string;
  /** None left on the plan: a new one is not offered, and why is said. */
  full: string | undefined;
  onOpen: (sketchId: string) => void;
  onCreate: () => void;
  onDelete: () => void;
  /** Renames the open sketch. */
  onRename?: (title: string) => void;
};

/** Which of the space's sketches is open — renamed in place — a new one, and deleting the open one. */
const SketchPicker = ({ sketches, openId, full, onOpen, onCreate, onDelete, onRename }: SketchPickerProps) => {
  const [renaming, setRenaming] = useState<string>();
  const title = sketches.find(sketch => sketch.id === openId)?.title ?? '';

  const handleChange = useCallback((value: string) => onOpen(value), [onOpen]);

  const handleStartRename = useCallback(() => setRenaming(title), [title]);

  const handleRenaming = useCallback((value: string) => setRenaming(value), []);

  const finishRename = useCallback(() => {
    const next = renaming?.trim();
    if (next && next !== title) {
      onRename?.(next.slice(0, 120));
    }

    setRenaming(undefined);
  }, [onRename, renaming, title]);

  const handleRenameKey = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      // The sketch's own keys are not heard while its name is typed.
      e.stopPropagation();
      if (e.key === 'Enter') {
        finishRename();
      } else if (e.key === 'Escape') {
        setRenaming(undefined);
      }
    },
    [finishRename]
  );

  return (
    <div className="flex items-center gap-1">
      {renaming === undefined ? (
        <Select size="xs" className="w-44" aria-label="Open sketch" value={openId} onChange={handleChange}>
          {sketches.map(sketch => (
            <option key={sketch.id} value={sketch.id}>
              {sketch.title}
            </option>
          ))}
        </Select>
      ) : (
        <Input
          size="xs"
          className="w-44"
          aria-label="The sketch's name"
          value={renaming}
          maxLength={120}
          autoFocus
          onChange={handleRenaming}
          onKeyDown={handleRenameKey}
          onBlur={finishRename}
        />
      )}
      {onRename && renaming === undefined && openId !== '' && (
        <Button
          size="xs"
          intent="secondary"
          title="Rename this sketch"
          aria-label="Rename this sketch"
          onClick={handleStartRename}
        >
          <Button.Icon icon="fa-solid fa-pen" />
        </Button>
      )}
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
