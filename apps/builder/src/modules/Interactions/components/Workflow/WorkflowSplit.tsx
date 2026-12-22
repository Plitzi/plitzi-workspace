import { use, useCallback, useEffect, useRef, useState } from 'react';

import WorkflowContext from './WorkflowContext';
import WorkflowNode from './WorkflowNode';
import WorkflowSteps from './WorkflowSteps';

import type { WarningLevel } from './helpers/nodeWarnings';
import type { ElementInteraction } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type WorkflowSplitProps = {
  /** The flow's header — which flow, a new one — above its steps. */
  header: ReactNode;
  flow: { trigger: ElementInteraction; nodes: Record<string, ElementInteraction> } | undefined;
  triggerTitle: string;
  callbackTitle: string;
  stepType: ElementInteraction['type'];
  issues?: Readonly<Record<string, WarningLevel>>;
};

/**
 * A flow edited as a list of its steps beside the one being edited: the list reads the whole flow at a glance, the
 * inspector holds every field of one step. The trigger is open first; a step just added opens itself; a step removed
 * gives the inspector back to the trigger.
 */
const WorkflowSplit = ({ header, flow, triggerTitle, callbackTitle, stepType, issues }: WorkflowSplitProps) => {
  const { removeNode } = use(WorkflowContext);
  const [chosenId, setChosenId] = useState<string | undefined>();
  const known = useRef(new Set(Object.keys(flow?.nodes ?? {})));
  const selected = (chosenId !== undefined ? flow?.nodes[chosenId] : undefined) ?? flow?.trigger;

  // A step that was not there before was just added: it is what the person means to fill in next.
  useEffect(() => {
    const ids = Object.keys(flow?.nodes ?? {});
    const added = ids.find(id => !known.current.has(id));
    known.current = new Set(ids);
    if (added !== undefined) {
      setChosenId(added);
    }
  }, [flow?.nodes]);

  const handleRemove = useCallback(
    (id: string) => {
      removeNode(id);
      setChosenId(undefined);
    },
    [removeNode]
  );

  return (
    <div className="grid min-h-[30rem] grid-cols-[minmax(0,1fr)] @2xl:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="border-ui-line bg-ui-raised/50 flex flex-col gap-3 border-b p-3 @2xl:border-r @2xl:border-b-0">
        {header}
        {flow && (
          <WorkflowSteps
            trigger={flow.trigger}
            nodes={flow.nodes}
            selectedId={selected?.id}
            triggerTitle={triggerTitle}
            callbackTitle={callbackTitle}
            stepType={stepType}
            issues={issues}
            onSelect={setChosenId}
          />
        )}
      </div>
      <div className="min-w-0 p-4 @2xl:sticky @2xl:top-0 @2xl:self-start">
        {!selected && (
          <div className="text-ui-fg-subtle flex h-full items-center justify-center text-sm">
            Press New flow, then choose what starts it and its steps.
          </div>
        )}
        {selected && (
          <WorkflowNode
            key={selected.id}
            variant="inspector"
            id={selected.id}
            type={selected.type}
            action={selected.action}
            elementId={selected.elementId ?? undefined}
            title={selected.title}
            enabled={selected.enabled}
            params={selected.params}
            when={selected.when}
            whileRunning={selected.whileRunning}
            preview={selected.preview}
            beforeNode={selected.beforeNode}
            afterNode={selected.afterNode}
            triggerId={flow?.trigger.id}
            canDelete={selected.type !== 'trigger'}
            onRemove={handleRemove}
          />
        )}
      </div>
    </div>
  );
};

export default WorkflowSplit;
