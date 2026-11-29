import { use, useCallback, useMemo } from 'react';

import WorkflowContext from '../WorkflowContext';
import AddStep from './components/AddStep';
import StepRow from './components/StepRow';

import type { WarningLevel } from '../helpers/nodeWarnings';
import type { ElementInteraction } from '@plitzi/sdk-shared';

export type WorkflowStepsProps = {
  trigger: ElementInteraction;
  /** The flow's nodes, in the order they run. */
  nodes: Record<string, ElementInteraction>;
  selectedId: string | undefined;
  triggerTitle: string;
  callbackTitle: string;
  /** What a new step is: `callback` for a page flow, `task` for a server action. */
  stepType: ElementInteraction['type'];
  issues?: Readonly<Record<string, WarningLevel>>;
  onSelect: (id: string) => void;
};

/**
 * A flow as a list a person reads top to bottom: what starts it, then each step by its place and its name, with a way
 * to add one between any two and after the last. The step chosen is the one the inspector beside it opens.
 */
const WorkflowSteps = ({
  trigger,
  nodes,
  selectedId,
  triggerTitle,
  callbackTitle,
  stepType,
  issues = {},
  onSelect
}: WorkflowStepsProps) => {
  const { addNode } = use(WorkflowContext);
  const steps = useMemo(() => Object.values(nodes).filter(node => node.type !== 'trigger'), [nodes]);
  const handleAdd = useCallback(
    (afterId: string) => addNode(stepType, afterId, trigger.id),
    [addNode, stepType, trigger.id]
  );

  return (
    <div className="flex flex-col">
      <span className="text-ui-fg-subtle px-1 pb-1.5 text-[11px] font-semibold tracking-wider uppercase">
        {triggerTitle}
      </span>
      <StepRow node={trigger} selected={trigger.id === selectedId} issue={issues[trigger.id]} onSelect={onSelect} />
      <span className="text-ui-fg-subtle px-1 pt-4 pb-1.5 text-[11px] font-semibold tracking-wider uppercase">
        {callbackTitle}
      </span>
      <ol className="flex flex-col">
        {steps.map((step, index) => (
          <li key={step.id} className="flex flex-col">
            <StepRow
              node={step}
              position={index + 1}
              selected={step.id === selectedId}
              issue={issues[step.id]}
              onSelect={onSelect}
            />
            {index < steps.length - 1 && <AddStep afterId={step.id} variant="between" onAdd={handleAdd} />}
          </li>
        ))}
      </ol>
      <AddStep afterId={steps.at(-1)?.id ?? trigger.id} variant="end" onAdd={handleAdd} />
    </div>
  );
};

export default WorkflowSteps;
