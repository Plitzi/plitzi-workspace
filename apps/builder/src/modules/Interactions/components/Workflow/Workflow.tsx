import { get, debounce } from '@plitzi/plitzi-ui/helpers';
import useDidUpdateEffect from '@plitzi/plitzi-ui/hooks/useDidUpdateEffect';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';

import { summarizeFlow } from './helpers/nodeWarnings';
import WorkflowContextProvider from './WorkflowContextProvider';
import WorkflowFlow from './WorkflowFlow';
import WorkflowHeader from './WorkflowHeader';
import WorkflowSplit from './WorkflowSplit';

import type { WarningLevel } from './helpers/nodeWarnings';
import type { WorkflowElement } from './WorkflowContext';
import type { ElementInteraction, InteractionCallback, Source } from '@plitzi/sdk-shared';

export type WorkflowProps = {
  nodes?: Record<string, ElementInteraction>;
  triggerTitle?: string;
  callbackTitle?: string;
  nodeDefinitions?: InteractionCallback[];
  direction?: 'horizontal' | 'vertical';
  /** What a new step is: `callback` for a page flow, `task` for a server action. */
  stepType?: ElementInteraction['type'];
  /** What a new TRIGGER starts as. A server action defaults to `call`; an element's flows have no obvious one. */
  defaultTrigger?: string;
  dataSource?: Record<string, Source['meta']>;
  /** The space's elements, for a step param that picks some of them. */
  elements?: WorkflowElement[];
  /**
   * `stack` draws the flow as cards opened in place — a narrow panel's way; `split` lists the steps beside the one
   * being edited, for a view with the width (a server action).
   */
  layout?: 'stack' | 'split';
  /** What a check outside the editor found in each step, by its id: marked on its row in `split`. */
  issues?: Readonly<Record<string, WarningLevel>>;
  onChange?: (nodes: Record<string, ElementInteraction>) => void;
};

const Workflow = ({
  nodes: nodesProp,
  triggerTitle = 'When this happens...',
  callbackTitle = 'Do this...',
  nodeDefinitions,
  direction = 'vertical',
  dataSource = {},
  elements,
  stepType = 'callback',
  defaultTrigger,
  layout = 'stack',
  issues,
  onChange
}: WorkflowProps) => {
  const [nodes, setNodes] = useState(() => {
    if (Array.isArray(nodesProp)) {
      return {};
    }

    return nodesProp ?? {};
  });
  const onChangeDebounced = useMemo(() => (onChange ? debounce(onChange, 100) : undefined), [onChange]);

  const flows = useMemo(() => {
    const nodesList = Object.values(nodes);
    const triggers = nodesList.filter(node => node.type === 'trigger');

    return triggers.map(trigger => {
      const sequence = {
        id: trigger.id,
        title: trigger.title,
        trigger,
        nodes: {} as Record<string, ElementInteraction>
      };
      let node = trigger;
      while (node as ElementInteraction | undefined) {
        if (sequence.nodes[node.id] as ElementInteraction | undefined) {
          throw new Error('Infinite Loop');
        }

        sequence.nodes[node.id] = node;
        node = nodes[node.afterNode];
      }

      return sequence;
    });
  }, [nodes]);

  const [flowId, setFlowId] = useState<string | undefined>(get(flows, '0.id'));

  const flow = useMemo(() => flows.find(flow => flow.id === flowId), [flowId, flows]);

  const flowSummaries = useMemo(
    () =>
      flows.reduce<Record<string, { count: number; level: WarningLevel | undefined }>>(
        (acum, f) => ({ ...acum, [f.id]: summarizeFlow(f.nodes, nodeDefinitions) }),
        {}
      ),
    [flows, nodeDefinitions]
  );

  useDidUpdateEffect(() => {
    if (Array.isArray(nodesProp)) {
      setNodes({});
    } else {
      setNodes(nodesProp ?? {});
    }
  }, [nodesProp]);

  const handleChange = useCallback(
    (nodes: Record<string, ElementInteraction>, debounced: boolean = false) => {
      if (debounced) {
        setNodes(nodes);
        onChangeDebounced?.(nodes);
      } else {
        onChange?.(nodes);
      }
    },
    [onChange, onChangeDebounced]
  );

  const header = <WorkflowHeader flows={flows} flowId={flowId} setFlowId={setFlowId} flowSummaries={flowSummaries} />;

  if (layout === 'split') {
    return (
      <div className="@container flex h-full flex-col">
        <WorkflowContextProvider
          nodes={nodes}
          direction={direction}
          nodeDefinitions={nodeDefinitions}
          dataSource={dataSource}
          elements={elements}
          defaultTrigger={defaultTrigger}
          setFlowId={setFlowId}
          onChange={handleChange}
        >
          <WorkflowSplit
            key={flow?.id ?? 'none'}
            header={header}
            flow={flow}
            triggerTitle={triggerTitle}
            callbackTitle={callbackTitle}
            stepType={stepType}
            issues={issues}
          />
        </WorkflowContextProvider>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'flex h-full flex-col items-center p-2',
        'bg-[linear-gradient(90deg,#80808014_1px,transparent_0),linear-gradient(180deg,#80808014_1px,transparent_0)] bg-size-[16px_16px]',
        { 'justify-center': flows.length === 0 }
      )}
    >
      <WorkflowContextProvider
        nodes={nodes}
        direction={direction}
        nodeDefinitions={nodeDefinitions}
        dataSource={dataSource}
        elements={elements}
        defaultTrigger={defaultTrigger}
        setFlowId={setFlowId}
        onChange={handleChange}
      >
        {flows.length === 0 && (
          <EmptyState
            size="panel"
            icon="fa-solid fa-diagram-project"
            title="No flows yet"
            description="A flow is what happens when something happens: what starts it — a click, a form sent, the page opening — then each step it takes."
            action={header}
          />
        )}
        {flows.length > 0 && header}
        {flow && (
          <WorkflowFlow
            stepType={stepType}
            trigger={flow.trigger}
            nodes={flow.nodes}
            triggerTitle={triggerTitle}
            callbackTitle={callbackTitle}
          />
        )}
      </WorkflowContextProvider>
    </div>
  );
};

export default Workflow;
