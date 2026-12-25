import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { useCallback, use } from 'react';

import { get } from '@plitzi/sdk-shared/helpers';

import { WARNING_ICON } from './helpers/nodeWarnings';
import WorkflowContext from './WorkflowContext';

import type { WarningLevel } from './helpers/nodeWarnings';
import type { ElementInteraction } from '@plitzi/sdk-shared';
import type { Dispatch, SetStateAction } from 'react';

type FlowSummary = { count: number; level: WarningLevel | undefined };

export type WorkflowHeaderProps = {
  flows: {
    id: string;
    title: string;
    trigger: ElementInteraction;
    nodes: Record<string, ElementInteraction>;
  }[];
  flowId?: string;
  flowSummaries?: Record<string, FlowSummary | undefined>;
  setFlowId: Dispatch<SetStateAction<string | undefined>>;
};

const WorkflowHeader = ({ flows, flowId = '', flowSummaries = {}, setFlowId }: WorkflowHeaderProps) => {
  const { addNode, removeNode } = use(WorkflowContext);
  const currentSummary = flowSummaries[flowId];

  const handleClickAddNode = useCallback(() => addNode('trigger'), [addNode]);

  const handleChangeFlow = useCallback((value: string) => setFlowId(value), [setFlowId]);

  const handleClickRemove = useCallback(() => {
    removeNode(flowId);
    const flowsFiltered = flows.filter(flow => flow.id !== flowId);
    if (flowsFiltered.length === 0) {
      setFlowId(undefined);
    } else {
      setFlowId(get(flowsFiltered, '0.id'));
    }
  }, [flows, flowId, removeNode, setFlowId]);

  return (
    <div className={clsx('flex gap-2', flows.length > 0 ? 'w-full justify-between' : 'justify-center')}>
      {flows.length > 0 && (
        <div className="flex grow basis-0 items-center gap-2">
          <Select size="xs" aria-label="Flow" className="min-w-0 grow" value={flowId} onChange={handleChangeFlow}>
            {flows.map(({ id, title }, index) => {
              const count = flowSummaries[id]?.count ?? 0;

              return (
                <option key={index} value={id}>
                  {/* The one open says it with its sign, beside: in a narrow panel the words cut its name. */}
                  {count > 0 && id !== flowId ? `${title} · ${count} to look at` : title}
                </option>
              );
            })}
          </Select>
          {currentSummary?.level && (
            <i
              className={clsx(WARNING_ICON[currentSummary.level], 'shrink-0')}
              title={`${currentSummary.count} ${currentSummary.count === 1 ? 'step needs' : 'steps need'} a look: ${currentSummary.count === 1 ? 'it is' : 'they are'} marked below.`}
            />
          )}
        </div>
      )}
      <div className="flex justify-center gap-2">
        <Button
          intent={flows.length === 0 ? 'primary' : 'secondary'}
          size="xs"
          className="whitespace-nowrap"
          onClick={handleClickAddNode}
        >
          New flow
        </Button>
        {flowId && (
          <Button
            size="xs"
            intent="secondary"
            border="none"
            className="text-ui-fg-subtle hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/15 dark:hover:text-red-300"
            onClick={handleClickRemove}
            title="Delete flow"
          >
            <i className="fa-regular fa-trash-can" />
          </Button>
        )}
      </div>
    </div>
  );
};

export default WorkflowHeader;
