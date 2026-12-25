import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useId, useState } from 'react';

import { isTaskWord, titleFromAction } from '../../../../helpers';

import type { NewTask as NewTaskSpec } from '../../../../editor/source';
import type { KeyboardEvent } from 'react';

export type NewTaskProps = {
  /** The namespace the others use, offered first: a space's tasks usually share one. */
  namespace: string;
  /** The tasks there are, by name: two of one name are one a step could not tell from the other. */
  taken: readonly string[];
  onCreate: (task: NewTaskSpec) => void;
  onCancel: () => void;
};

/**
 * A new task, named where the list is: its namespace and action — what a step calls it, `orders.sync` — and its title.
 * Written into `defineFunctions` for you, with a `run` to start from.
 */
const NewTask = ({ namespace: usual, taken, onCreate, onCancel }: NewTaskProps) => {
  const id = useId();
  const [namespace, setNamespace] = useState(usual);
  const [action, setAction] = useState('');
  const [title, setTitle] = useState('');
  const name = `${namespace}.${action}`;
  const written = isTaskWord(namespace) && isTaskWord(action);
  const valid = written && !taken.includes(name);

  const handleCreate = useCallback(() => {
    if (valid) {
      onCreate({ namespace, action, title: title.trim() || titleFromAction(action) });
    }
  }, [action, namespace, onCreate, title, valid]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleCreate();
      } else if (e.key === 'Escape') {
        onCancel();
      }
    },
    [handleCreate, onCancel]
  );

  return (
    <div className="border-ui-line bg-ui-panel flex flex-col gap-2 rounded-md border p-2" onKeyDown={handleKeyDown}>
      <div className="flex gap-1.5">
        <Input
          id={`${id}-namespace`}
          size="xs"
          label="Namespace"
          placeholder="orders"
          value={namespace}
          onChange={setNamespace}
        />
        <Input
          id={`${id}-action`}
          size="xs"
          label="Action"
          placeholder="feed"
          value={action}
          autoFocus
          onChange={setAction}
        />
      </div>
      <Input
        id={`${id}-title`}
        size="xs"
        label="Title"
        placeholder={titleFromAction(action) || 'Orders sync'}
        value={title}
        onChange={setTitle}
      />
      <span className="text-ui-fg-subtle text-[11px]">
        {!written && 'Lowercase words and dashes: orders, sync-week'}
        {written && (valid ? `A step called ${name}` : `There is already a task called ${name}`)}
      </span>
      <div className="flex justify-end gap-1.5">
        <Button size="xs" intent="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="xs" disabled={!valid} onClick={handleCreate}>
          Create task
        </Button>
      </div>
    </div>
  );
};

export default NewTask;
