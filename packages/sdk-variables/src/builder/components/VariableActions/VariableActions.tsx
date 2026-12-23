import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';

import type { MouseEvent } from 'react';

export type VariableActionsProps = {
  name: string;
  onUpdate?: (e: MouseEvent) => void;
  onRemove?: (e: MouseEvent) => void;
  selected?: boolean;
};

const ACTION = 'text-ui-fg-subtle hover:text-ui-fg size-5 rounded-sm';

/** Always there and seen as the row is pointed at or reached by keyboard: put in on hover, they were nobody's else. */
const VariableActions = ({ name, onUpdate, onRemove, selected = false }: VariableActionsProps) => (
  <div
    className={clsx('flex shrink-0 items-center gap-1 text-xs', {
      'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100': !selected
    })}
  >
    <Button
      intent="custom"
      size="custom"
      border="none"
      className={ACTION}
      onClick={onUpdate}
      title="Edit"
      aria-label={`Edit ${name}`}
    >
      <Button.Icon icon="fa-solid fa-pen" />
    </Button>
    <Button
      intent="custom"
      size="custom"
      border="none"
      className={clsx(ACTION, 'hover:text-red-700 dark:hover:text-red-300')}
      onClick={onRemove}
      title="Remove"
      aria-label={`Remove ${name}`}
    >
      <Button.Icon icon="fa-regular fa-trash-can" />
    </Button>
  </div>
);

export default VariableActions;
