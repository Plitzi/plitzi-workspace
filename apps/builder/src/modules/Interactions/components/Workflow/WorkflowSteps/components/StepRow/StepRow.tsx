import clsx from 'clsx';
import { useCallback, useMemo } from 'react';

import { getNodeWarnings, WARNING_ICON, worstLevel } from '../../../helpers/nodeWarnings';
import { stepTitle } from '../../../helpers/stepTitle';
import useNodePreview from '../../../useNodePreview';

import type { WarningLevel } from '../../../helpers/nodeWarnings';
import type { ElementInteraction } from '@plitzi/sdk-shared';

export type StepRowProps = {
  node: ElementInteraction;
  /** Its place in the flow, from 1; none for the trigger. */
  position?: number;
  selected: boolean;
  /** What the flow's own check found in it, beside what the editor finds. */
  issue?: WarningLevel;
  onSelect: (id: string) => void;
};

/**
 * One step of a split editor's list: its place, what it is called and what kind it is, whether it is off and whether
 * something in it asks for a look. Choosing it opens it in the inspector. It keeps the step's expected answer in the
 * flow's context, so a later step binds to it whichever step is open.
 */
const StepRow = ({ node, position, selected, issue, onSelect }: StepRowProps) => {
  const { nodeDefinition } = useNodePreview(node);
  const handleClick = useCallback(() => onSelect(node.id), [node.id, onSelect]);
  const level = useMemo(
    () => worstLevel([...getNodeWarnings(node, nodeDefinition), ...(issue ? [{ level: issue, message: '' }] : [])]),
    [node, nodeDefinition, issue]
  );
  const title = stepTitle(node.title, node.action, nodeDefinition?.title);
  const kind = node.action === '' ? 'Choose what it does' : (nodeDefinition?.title ?? node.action);

  return (
    <button
      type="button"
      aria-current={selected ? 'step' : undefined}
      className={clsx(
        'focus-visible:outline-primary-500 flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2',
        selected
          ? 'border-primary-500 bg-primary-50 dark:border-primary-400 dark:bg-primary-400/10'
          : 'border-ui-line bg-ui-panel hover:border-ui-line-strong'
      )}
      onClick={handleClick}
    >
      <span
        aria-hidden="true"
        className={clsx(
          'flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold',
          node.type === 'trigger'
            ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300'
            : 'bg-ui-hover text-ui-fg-muted'
        )}
      >
        {position === undefined ? <i className="fa-solid fa-bolt text-[10px]" /> : position}
      </span>
      <span className={clsx('flex min-w-0 grow flex-col', !node.enabled && 'opacity-60')}>
        <span className="text-ui-fg truncate text-[13px] font-medium">{title}</span>
        {kind !== title && <span className="text-ui-fg-subtle truncate text-[11px]">{kind}</span>}
      </span>
      {!node.enabled && (
        <span className="bg-ui-hover text-ui-fg-subtle shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium">
          Off
        </span>
      )}
      {level && <i className={clsx(WARNING_ICON[level], 'shrink-0 text-xs')} title="Something here asks for a look" />}
    </button>
  );
};

export default StepRow;
