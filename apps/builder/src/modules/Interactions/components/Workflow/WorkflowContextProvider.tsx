import { produce } from 'immer';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { positionalElementId } from '@plitzi/sdk-schema';
import { get, set, omit } from '@plitzi/sdk-shared/helpers';

import WorkflowContext from './WorkflowContext';

import type { WorkflowContextValue, WorkflowElement } from './WorkflowContext';
import type { ElementInteraction, InteractionCallback, Source, SourceField } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type WorkflowContextProviderProps = {
  children: ReactNode;
  nodes: Record<string, ElementInteraction>;
  direction: 'horizontal' | 'vertical';
  dataSource?: Record<string, Source['meta']>;
  elements?: WorkflowElement[];
  nodeDefinitions?: InteractionCallback[];
  /** Default action for a new trigger, when the flow kind has an obvious one. */
  defaultTrigger?: string;
  onChange: (nodes: Record<string, ElementInteraction>, debounced?: boolean) => void;
  setFlowId: (flowId: string) => void;
};

const noElements: WorkflowElement[] = [];

const WorkflowContextProvider = ({
  children,
  nodes,
  direction = 'horizontal',
  dataSource = {},
  elements = noElements,
  nodeDefinitions,
  defaultTrigger,
  setFlowId,
  onChange
}: WorkflowContextProviderProps) => {
  const [previewData, setPreviewData] = useState<Record<string, ElementInteraction['preview']>>({});
  const [dataSourceContent, setDataSourceContent] = useState<Record<string, SourceField[]>>({});
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const addNode = useCallback(
    (nodeType: ElementInteraction['type'], siblingNodeId: string = '', flowId: string = '') => {
      const preset =
        nodeType === 'trigger' && defaultTrigger
          ? nodeDefinitions?.find(definition => definition.type === 'trigger' && definition.action === defaultTrigger)
          : undefined;
      // A step's output is addressed as `{{ <id>.field }}` from every later step in the flow, so the id is worth
      // reading: `navigate-1` beats a hex handle in a twig token. Unique within this flow, which is the scope that
      // resolves it.
      const id = positionalElementId(preset?.action ?? nodeType, candidate => candidate in nodesRef.current);
      onChange(
        produce(nodesRef.current, draft => {
          if (siblingNodeId && !(draft[siblingNodeId] as ElementInteraction | undefined)) {
            return;
          }

          const presetParams = Object.keys(preset?.params ?? {}).reduce(
            (acum, key) => ({ ...acum, [key]: get(preset?.params, `${key}.defaultValue`, '') }),
            {}
          );

          const newNode = {
            id,
            title: preset?.title ?? (nodeType === 'trigger' ? 'New flow' : 'New step'),
            type: nodeType,
            action: preset?.action ?? '',
            params: presetParams,
            preview: {},
            elementId: '',
            beforeNode: '',
            afterNode: '',
            flowId: nodeType === 'trigger' ? id : flowId,
            // On, as whoever adds a step means it: off, a flow finished step by step did nothing and nothing said why.
            enabled: true
          };

          const siblingNodeBefore = draft[siblingNodeId];
          if (!(siblingNodeBefore as ElementInteraction | undefined)) {
            draft[id] = newNode;

            return;
          }

          const siblingNodeAfter = draft[siblingNodeBefore.afterNode];

          siblingNodeBefore.afterNode = id;

          if (siblingNodeAfter as ElementInteraction | undefined) {
            siblingNodeAfter.beforeNode = id;
          }

          newNode.afterNode = (siblingNodeAfter as ElementInteraction | undefined)?.id ?? '';
          newNode.beforeNode = siblingNodeBefore.id;

          draft[id] = newNode;
        })
      );

      if (nodeType === 'trigger') {
        setFlowId(id);
      }
    },
    [onChange, setFlowId, defaultTrigger, nodeDefinitions]
  );

  const updateNode = useCallback(
    (node: ElementInteraction) => {
      onChange(
        produce(nodesRef.current, draft => {
          if (node.id) {
            set(draft, node.id, { ...get(draft, node.id, {}), ...node });
          }
        }),
        true
      );
    },
    [onChange]
  );

  const removeNode = useCallback(
    (nodeId: string) => {
      onChange(
        produce(nodesRef.current, draft => {
          const node = draft[nodeId];
          if (!(node as ElementInteraction | undefined)) {
            return;
          }

          const nodesToDelete: ElementInteraction[] = [];
          if (node.type === 'trigger') {
            const dependantNodes = Object.values(draft).filter(nodeAux => nodeAux.flowId === node.flowId);
            nodesToDelete.push(...dependantNodes);
          } else {
            nodesToDelete.push(node);
            const beforeNode = draft[node.beforeNode];
            const afterNode = draft[node.afterNode];
            if ((beforeNode as ElementInteraction | undefined) && (afterNode as ElementInteraction | undefined)) {
              beforeNode.afterNode = afterNode.id;
            } else if (beforeNode as ElementInteraction | undefined) {
              beforeNode.afterNode = '';
            }

            if ((afterNode as ElementInteraction | undefined) && (beforeNode as ElementInteraction | undefined)) {
              afterNode.beforeNode = beforeNode.id;
            } else if (afterNode as ElementInteraction | undefined) {
              afterNode.beforeNode = '';
            }
          }

          nodesToDelete.forEach(nodeToDelete => {
            Reflect.deleteProperty(draft, nodeToDelete.id);
          });
        })
      );
    },
    [onChange]
  );

  const getNode = useCallback(
    (nodeId: string) => (nodeId ? nodesRef.current[nodeId] : nodesRef.current),
    []
  ) as WorkflowContextValue['getNode'];

  const getPreviousNodes = useCallback(
    (nodeId: string, skipTrigger = false) => {
      const result: ElementInteraction[] = [];
      if (!nodeId) {
        return result;
      }

      let current = nodes[nodeId] as ElementInteraction | undefined;
      while (current && current.beforeNode) {
        const prev = nodes[current.beforeNode] as ElementInteraction | undefined;
        if (!prev || (skipTrigger && prev.type === 'trigger')) {
          break;
        }

        result.push(prev);
        current = prev;
      }

      return result;
    },
    [nodes]
  );

  const getDefinition = useCallback(
    (type: ElementInteraction['type'], action: string, elementId: string = '') =>
      nodeDefinitions?.find(n => n.type === type && (!n.elementId || n.elementId === elementId) && n.action === action),
    [nodeDefinitions]
  );

  const moveNode = useCallback(
    (nodeId: string, direction: 'up' | 'down' = 'down') => {
      onChange(
        produce(nodesRef.current, draft => {
          if (!nodeId) {
            return;
          }

          const node = draft[nodeId];
          if (!(draft[nodeId] as ElementInteraction | undefined)) {
            return;
          }

          const beforeNode = draft[node.beforeNode];
          const afterNode = draft[node.afterNode];
          switch (direction) {
            case 'up': {
              set(draft, `${beforeNode.beforeNode}.afterNode`, node.id);
              if (afterNode as ElementInteraction | undefined) {
                set(draft, `${afterNode.id}.beforeNode`, beforeNode.id);
              }

              set(draft, `${node.id}.beforeNode`, beforeNode.beforeNode);
              set(draft, `${node.id}.afterNode`, beforeNode.id);
              set(draft, `${beforeNode.id}.beforeNode`, node.id);
              if (afterNode as ElementInteraction | undefined) {
                set(draft, `${beforeNode.id}.afterNode`, afterNode.id);
              } else {
                set(draft, `${beforeNode.id}.afterNode`, '');
              }

              break;
            }

            case 'down': {
              set(draft, `${beforeNode.id}.afterNode`, afterNode.id);
              if (get(draft, `${afterNode.id}.afterNode`)) {
                set(draft, `${afterNode.afterNode}.beforeNode`, node.id);
              }

              set(draft, `${node.id}.beforeNode`, afterNode.id);
              set(draft, `${node.id}.afterNode`, afterNode.afterNode);
              set(draft, `${afterNode.id}.afterNode`, node.id);
              if (beforeNode as ElementInteraction | undefined) {
                set(draft, `${afterNode.id}.beforeNode`, beforeNode.id);
              } else {
                set(draft, `${afterNode.id}.beforeNode`, '');
              }

              break;
            }

            default:
          }
        })
      );
    },
    [onChange]
  );

  const setPreviewNode = useCallback((id: string, data?: ElementInteraction['preview']) => {
    if (!data) {
      setPreviewData(state => omit(state, [id]));
    } else {
      setPreviewData(state => ({ ...state, [id]: data }));
    }
  }, []);

  const loadSources = useCallback(async () => {
    const sourcesLoaded = await Object.keys(dataSource).reduce(async (acum, sourceKey) => {
      let fields = dataSource[sourceKey].fields;
      if (typeof fields === 'function') {
        fields = await fields();
      }

      return { ...(await acum), [sourceKey]: fields };
    }, Promise.resolve({}));
    setDataSourceContent(sourcesLoaded);
  }, [dataSource]);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  const workflowMemo = useMemo(
    () => ({
      direction,
      nodeDefinitions,
      previewData,
      dataSource,
      dataSourceContent,
      elements,
      addNode,
      updateNode,
      removeNode,
      getNode,
      getPreviousNodes,
      getDefinition,
      moveNode,
      setPreviewNode
    }),
    [
      direction,
      nodeDefinitions,
      previewData,
      dataSource,
      dataSourceContent,
      elements,
      addNode,
      updateNode,
      removeNode,
      getNode,
      getPreviousNodes,
      getDefinition,
      moveNode,
      setPreviewNode
    ]
  );

  return <WorkflowContext value={workflowMemo}>{children}</WorkflowContext>;
};

export default WorkflowContextProvider;
