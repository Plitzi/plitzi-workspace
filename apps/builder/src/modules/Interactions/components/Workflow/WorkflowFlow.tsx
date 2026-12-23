import clsx from 'clsx';
import { useCallback, use, useMemo, useState } from 'react';

import { emptyObject } from '@plitzi/sdk-shared/helpers';

import { FLOW_CAPTION } from './helpers/flowCaption';
import WorkflowContext from './WorkflowContext';
import WorkflowNode from './WorkflowNode';
import AddStep from './WorkflowSteps/components/AddStep';

import type { ElementInteraction } from '@plitzi/sdk-shared';

export type WorkflowFlowProps = {
  trigger: ElementInteraction;
  nodes?: Record<string, ElementInteraction>;
  triggerTitle?: string;
  callbackTitle?: string;
  /** `callback` in a page flow; server-action steps are `task`. */
  stepType?: ElementInteraction['type'];
};

const WorkflowFlow = ({
  trigger,
  nodes = emptyObject,
  triggerTitle = 'When this happens…',
  callbackTitle = 'Do this…',
  stepType = 'callback'
}: WorkflowFlowProps) => {
  const { addNode, removeNode } = use(WorkflowContext);
  const callbacks = useMemo(() => Object.values(nodes).filter(node => node.type !== 'trigger'), [nodes]);
  const [nodesOpened, setNodesOpened] = useState<Record<string, boolean>>({});

  const handleClickAddCallback = useCallback(
    (siblingNodeId: string) => addNode(stepType, siblingNodeId, trigger.id),
    [addNode, stepType, trigger]
  );

  const handleNodeOpened = useCallback(
    (id: string, isOpened: boolean) => setNodesOpened(state => ({ ...state, [id]: isOpened })),
    []
  );

  const handleClickRemoveCallback = useCallback((id: string) => removeNode(id), [removeNode]);

  return (
    <div className="flex h-full w-full flex-col items-center py-3">
      <span className={FLOW_CAPTION}>{triggerTitle}</span>
      <WorkflowNode
        type="trigger"
        id={trigger.id}
        action={trigger.action}
        elementId={trigger.elementId ?? undefined}
        title={trigger.title}
        enabled={trigger.enabled}
        params={trigger.params}
        when={trigger.when}
        whileRunning={trigger.whileRunning}
        preview={trigger.preview}
        isOpened={nodesOpened[trigger.id]}
        onOpened={handleNodeOpened}
      />
      <span className={clsx(FLOW_CAPTION, 'pt-4')}>{callbackTitle}</span>
      <div className="flex w-full flex-col">
        {callbacks.map((callback, i) => {
          const { id, action, title, params, when, elementId, beforeNode, afterNode, enabled, type, preview } =
            callback;
          const nextCallback = callbacks[i + 1] as ElementInteraction | undefined;

          return (
            <div key={id} className="flex flex-col">
              <WorkflowNode
                id={id}
                type={type}
                action={action}
                params={params}
                when={when}
                preview={preview}
                elementId={elementId ?? undefined}
                beforeNode={beforeNode}
                afterNode={afterNode}
                triggerId={trigger.id}
                title={title}
                canDelete
                enabled={enabled}
                isOpened={nodesOpened[id]}
                onOpened={handleNodeOpened}
                onRemove={handleClickRemoveCallback}
              />
              {nextCallback && <AddStep afterId={id} variant="between" onAdd={handleClickAddCallback} />}
            </div>
          );
        })}
        <AddStep afterId={callbacks.at(-1)?.id ?? trigger.id} variant="end" onAdd={handleClickAddCallback} />
      </div>
    </div>
  );
};

export default WorkflowFlow;
