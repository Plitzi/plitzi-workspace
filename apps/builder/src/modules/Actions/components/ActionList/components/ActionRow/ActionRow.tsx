import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback } from 'react';

import StatusBadge from '@pmodules/App/components/StatusBadge';
import { ageAgo } from '@pmodules/App/helpers/age';

import { HEALTH, runFailed, startsOf } from '../../../../helpers';

import type { ActionHealth } from '../../../../helpers';
import type { ActionEvent, SpaceAction } from '@plitzi/sdk-shared';

export type ActionRowProps = {
  action: SpaceAction;
  health: ActionHealth;
  /** Its newest run among those read, if any. */
  lastRun: ActionEvent | undefined;
  onSelect: (identifier: string) => void;
  onRemove: (identifier: string) => void;
};

/**
 * One action of the list: what it is called and how many steps it takes, what starts it, where it stands and when it
 * last ran. The row opens it; the bin beside it removes it — two buttons, never one inside the other.
 */
const ActionRow = ({ action, health, lastRun, onSelect, onRemove }: ActionRowProps) => {
  const handleSelect = useCallback(() => onSelect(action.identifier), [action.identifier, onSelect]);
  const handleRemove = useCallback(() => onRemove(action.identifier), [action.identifier, onRemove]);
  const starts = startsOf(action);
  const steps = Object.values(action.document.nodes).filter(node => node.type !== 'trigger').length;
  const { label, tone } = HEALTH[health];

  return (
    <div className="group hover:bg-ui-hover/60 flex items-center gap-1 pr-3 transition-colors duration-150">
      <button
        type="button"
        className="focus-visible:outline-primary-500 grid min-w-0 grow cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 @3xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.3fr)_9rem_7rem]"
        onClick={handleSelect}
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-ui-fg truncate text-sm font-medium">{action.name}</span>
          <span className="text-ui-fg-subtle truncate text-xs">
            {steps === 1 ? '1 step' : `${String(steps)} steps`}
          </span>
        </span>
        <span className="text-ui-fg-muted order-last col-span-2 flex min-w-0 items-center gap-2 text-xs @3xl:order-none @3xl:col-span-1">
          <i className={clsx(starts.icon, 'text-ui-fg-subtle w-3.5 text-center')} />
          <span className="truncate">{starts.label}</span>
        </span>
        <span>
          <StatusBadge tone={tone}>{label}</StatusBadge>
        </span>
        <span
          className={clsx(
            'hidden text-right text-xs @3xl:block',
            lastRun && runFailed(lastRun) ? 'text-red-700 dark:text-red-300' : 'text-ui-fg-subtle'
          )}
          title={lastRun ? new Date(lastRun.createdAt * 1000).toLocaleString() : 'No run among the latest'}
        >
          {lastRun ? ageAgo(lastRun.createdAt * 1000) : '—'}
        </span>
      </button>
      <Button
        size="xs"
        intent="secondary"
        border="none"
        className="text-ui-fg-subtle opacity-60 group-hover:opacity-100 hover:text-red-600 dark:hover:text-red-400"
        title={`Remove ${action.name}`}
        onClick={handleRemove}
      >
        <Button.Icon icon="fa-regular fa-trash-can" />
      </Button>
    </div>
  );
};

export default ActionRow;
