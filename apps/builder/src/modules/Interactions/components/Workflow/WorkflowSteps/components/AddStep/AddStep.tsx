import clsx from 'clsx';
import { useCallback } from 'react';

export type AddStepProps = {
  /** The step the new one goes after. */
  afterId: string;
  /** `between` is a quiet + on the line joining two steps; `end` the full-width way to a next step. */
  variant: 'between' | 'end';
  onAdd: (afterId: string) => void;
};

/** Where a step is added: on the line between two, or after the last. */
const AddStep = ({ afterId, variant, onAdd }: AddStepProps) => {
  const handleClick = useCallback(() => onAdd(afterId), [afterId, onAdd]);

  if (variant === 'end') {
    return (
      <button
        type="button"
        className="border-ui-line-strong text-ui-fg-muted hover:border-primary-400 hover:text-primary-600 dark:hover:text-primary-300 focus-visible:outline-primary-500 mt-1 flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed text-xs transition-colors duration-150 focus-visible:outline-2"
        onClick={handleClick}
      >
        <i className="fa-solid fa-plus text-[10px]" />
        Add a step
      </button>
    );
  }

  return (
    <div className="group/add relative flex h-4 items-center justify-center">
      <span aria-hidden="true" className="bg-ui-line-strong absolute inset-y-0 left-1/2 w-px" />
      <button
        type="button"
        title="Add a step here"
        aria-label="Add a step here"
        className={clsx(
          'border-ui-line-strong bg-ui-panel text-ui-fg-subtle hover:border-primary-400 hover:text-primary-600 relative flex size-4 cursor-pointer items-center justify-center rounded-full border text-[8px]',
          'opacity-0 transition-opacity duration-150 group-hover/add:opacity-100 focus-visible:opacity-100'
        )}
        onClick={handleClick}
      >
        <i className="fa-solid fa-plus" />
      </button>
    </div>
  );
};

export default AddStep;
