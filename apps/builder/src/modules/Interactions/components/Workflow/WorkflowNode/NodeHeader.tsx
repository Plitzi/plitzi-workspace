import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select2 from '@plitzi/plitzi-ui/Select2';
import Switch from '@plitzi/plitzi-ui/Switch';
import clsx from 'clsx';
import { useCallback, useMemo, use } from 'react';

import { get } from '@plitzi/sdk-shared/helpers';

import { nodeOptionGroups, nodeOptionValue, selectedNodeOption } from '../helpers/nodeOptions';
import { WARNING_ICON, getNodeWarnings, worstLevel } from '../helpers/nodeWarnings';
import { stepTitle, titleAfterChoosing } from '../helpers/stepTitle';
import WorkflowContext from '../WorkflowContext';

import type { NodeOption } from '../helpers/nodeOptions';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { ElementInteraction, InteractionCallback, InteractionCallbackType } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type NodeHeaderProps = {
  className?: string;
  id?: string;
  title?: string;
  // Shared union: server-action steps are `task` nodes and draw the same way.
  type?: InteractionCallbackType;
  action?: string;
  elementId?: string;
  canDelete?: boolean;
  isOpened?: boolean;
  enabled?: boolean;
  nodeDefinitions?: InteractionCallback[];
  nodeDefinition?: InteractionCallback;
  canUp?: boolean;
  canDown?: boolean;
  onChange?: (node: Partial<ElementInteraction>) => void;
  /** Opens the step in place, or closes it; none where it is always open. */
  onClickOpen?: () => void;
  onClickRemove?: () => void;
};

const NodeHeader = ({
  className = '',
  id = '',
  title = 'Title',
  type = 'callback',
  action: currentAction = '',
  elementId = '',
  canDelete = false,
  isOpened = false,
  enabled = false,
  nodeDefinitions,
  nodeDefinition,
  canUp = false,
  canDown = false,
  onChange,
  onClickOpen,
  onClickRemove
}: NodeHeaderProps) => {
  const { moveNode } = use(WorkflowContext);
  const warnings = useMemo(
    () => getNodeWarnings({ type, action: currentAction, elementId }, nodeDefinition),
    [type, currentAction, elementId, nodeDefinition]
  );
  const warningLevel = worstLevel(warnings);

  const handleClickUp = useCallback(() => moveNode(id, 'up'), [id, moveNode]);

  const handleClickDown = useCallback(() => moveNode(id, 'down'), [id, moveNode]);

  const handleChangeAction = useCallback(
    (option?: Exclude<Option, OptionGroup>) => {
      if (!option) {
        onChange?.({ action: '', elementId: '', params: {}, preview: {} });

        return;
      }

      const {
        value,
        type,
        elementId: optionElementId
      } = option as Exclude<Option, OptionGroup> & {
        type: string;
        elementId?: string;
      };
      // Option value is `${elementId}_${action}`; a utility's empty elementId would split into "undefined".
      const action = value.split('_').slice(1).join('_');
      if (!action) {
        return;
      }

      const chosen = nodeDefinitions?.find(
        definition =>
          definition.type === type &&
          (!definition.elementId || definition.elementId === optionElementId) &&
          definition.action === action
      );
      if (!chosen) {
        return;
      }

      const { params } = chosen;
      const paramsParsed = Object.keys(params).reduce(
        (acum, paramKey) => ({ ...acum, [paramKey]: get(params, `${paramKey}.defaultValue`, '') }),
        {}
      );

      // A utility registers on no element — store null, never a stringified "undefined".
      onChange?.({
        title: titleAfterChoosing(title, currentAction, nodeDefinition?.title, chosen.title),
        action,
        elementId: chosen.elementId ?? null,
        params: paramsParsed,
        preview: {},
        type: chosen.type
      });
      // What it takes is asked for next: closed, a step looked finished with nothing filled in.
      if (!isOpened && (typeof params === 'function' || Object.keys(params).length > 0)) {
        onClickOpen?.();
      }
    },
    [currentAction, isOpened, nodeDefinition?.title, nodeDefinitions, onChange, onClickOpen, title]
  );

  const handleChangeTitle = useCallback((value: string) => onChange?.({ title: value }), [onChange]);

  const handleChangeEnabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onChange?.({ enabled: e.target.checked }),
    [onChange]
  );

  const triggerOptions = useMemo<NodeOption[]>(
    () =>
      type === 'trigger'
        ? (nodeDefinitions ?? [])
            .filter(definition => definition.type === 'trigger')
            .map(definition => ({
              value: nodeOptionValue(definition),
              label: definition.title,
              type: definition.type,
              elementId: definition.elementId
            }))
        : [],
    [nodeDefinitions, type]
  );

  const groups = useMemo(
    () => (type === 'trigger' ? [] : nodeOptionGroups(nodeDefinitions ?? [])),
    [nodeDefinitions, type]
  );

  const optionValue = useMemo(
    () =>
      type === 'trigger'
        ? triggerOptions.find(
            option => option.value === `${elementId}_${currentAction}` && (option.elementId ?? '') === elementId
          )
        : selectedNodeOption(groups, type, elementId, currentAction),
    [currentAction, elementId, groups, triggerOptions, type]
  );

  const shownTitle = stepTitle(title, currentAction, nodeDefinition?.title);

  return (
    <div className={clsx('flex gap-3 p-3', className)}>
      <div className="flex flex-col items-center justify-center gap-1.5">
        <span
          aria-hidden="true"
          className={clsx(
            'flex h-9 w-9 items-center justify-center rounded-md text-sm',
            // One hue per kind of step, tinted rather than solid: the kind is read at a glance, not shouted.
            {
              'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300': type === 'trigger',
              'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300':
                type === 'callback' || type === 'globalCallback',
              'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300': type === 'utility',
              'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300': type === 'task'
            }
          )}
        >
          {type === 'trigger' && <i className="fa-solid fa-wand-magic-sparkles" />}
          {(type === 'callback' || type === 'globalCallback') && <i className="fa-solid fa-puzzle-piece" />}
          {type === 'utility' && <i className="fa-solid fa-screwdriver-wrench" />}
          {type === 'task' && <i className="fa-solid fa-server" />}
        </span>
        <Switch
          checked={enabled}
          aria-label={`Run ${shownTitle}`}
          size="sm"
          className="flex items-center justify-center"
          onChange={handleChangeEnabled}
        />
      </div>
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <div className="flex grow items-center">
          {!isOpened && (
            <button
              type="button"
              aria-expanded={false}
              title={shownTitle}
              className="text-ui-fg flex h-7 w-full min-w-0 cursor-pointer items-center text-left text-xs font-medium"
              onClick={onClickOpen}
            >
              <span className="truncate">{shownTitle}</span>
            </button>
          )}
          {isOpened && (
            <Input
              size="xs"
              aria-label="Name of the step"
              className="w-full"
              value={title}
              onChange={handleChangeTitle}
            />
          )}
          {warningLevel && (
            <i className={clsx(WARNING_ICON[warningLevel], 'ml-2')} title={warnings.map(w => w.message).join('\n')} />
          )}
          {(canUp || canDown) && (
            <div className="ml-2 flex grow basis-0 justify-end gap-1">
              {canUp && (
                <Button
                  size="xs"
                  intent="secondary"
                  border="none"
                  className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg"
                  title="Move up"
                  onClick={handleClickUp}
                >
                  <i className="fa-solid fa-arrow-up" />
                </Button>
              )}
              {canDown && (
                <Button
                  size="xs"
                  intent="secondary"
                  border="none"
                  className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg"
                  title="Move down"
                  onClick={handleClickDown}
                >
                  <i className="fa-solid fa-arrow-down" />
                </Button>
              )}
            </div>
          )}
        </div>
        <Select2
          className="truncate rounded-sm"
          placeholder={type === 'trigger' ? 'Choose what starts it' : 'Choose what it does'}
          value={optionValue}
          onChange={handleChangeAction}
          options={type === 'trigger' ? triggerOptions : groups}
          size="xs"
        />
      </div>
      <div className="flex flex-col items-center justify-center gap-1">
        {onClickOpen && (
          <Button
            size="xs"
            intent="secondary"
            border="none"
            className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg"
            onClick={onClickOpen}
            aria-expanded={isOpened}
            title={isOpened ? 'Close' : 'Open'}
            aria-label={`${isOpened ? 'Close' : 'Open'} ${shownTitle}`}
          >
            <Button.Icon icon={isOpened ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'} />
          </Button>
        )}
        {canDelete && (
          <Button
            size="xs"
            intent="secondary"
            border="none"
            className="text-ui-fg-subtle hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/15 dark:hover:text-red-300"
            onClick={onClickRemove}
            title="Delete"
            aria-label={`Delete ${shownTitle}`}
          >
            <Button.Icon icon="fa-regular fa-trash-can" />
          </Button>
        )}
      </div>
    </div>
  );
};

export default NodeHeader;
