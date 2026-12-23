import clsx from 'clsx';
import { useCallback, use, useMemo, memo } from 'react';

import { getPathsFromObject } from '@plitzi/sdk-shared/helpers';
import CopyButton from '@pmodules/App/components/CopyButton';

import NodeBody from './NodeBody';
import NodeHeader from './NodeHeader';
import useNodePreview from '../useNodePreview';
import WorkflowContext from '../WorkflowContext';
import NodePreview from './NodePreview';
import NodeWhen from './NodeWhen';
import NodeWhileRunning from './NodeWhileRunning';

import type { RuleGroup } from '@plitzi/plitzi-ui/QueryBuilder';
import type {
  ElementInteraction,
  InteractionCallbackParam,
  InteractionCallbackParamValues,
  InteractionCallbackType,
  WhileRunning
} from '@plitzi/sdk-shared';

export type WorkflowNodeProps = {
  id?: string;
  title?: string;
  // Shared union: server-action steps are `task` nodes, drawn like client ones.
  type?: InteractionCallbackType;
  canDelete?: boolean;
  action?: string;
  elementId?: string;
  enabled?: boolean;
  beforeNode?: string;
  afterNode?: string;
  triggerId?: string;
  params?: InteractionCallbackParamValues;
  when?: RuleGroup;
  whileRunning?: WhileRunning;
  preview?: Record<string, unknown>;
  isOpened?: boolean;
  /**
   * `card` is a step in the flow, opened in place; `inspector` is the one step a split editor shows beside its list —
   * always open, with no frame of its own and no Close, and its answer kept by its row instead.
   */
  variant?: 'card' | 'inspector';
  onOpened?: (id: string, isOpened: boolean) => void;
  onRemove?: (id: string) => void;
};

const WorkflowNode = ({
  id = '',
  title = 'Title',
  type = 'callback',
  canDelete = false,
  action = '',
  elementId = '',
  enabled = false,
  beforeNode = '',
  afterNode = '',
  triggerId = '',
  params,
  when,
  whileRunning,
  preview,
  isOpened: isOpenedProp = false,
  variant = 'card',
  onOpened,
  onRemove
}: WorkflowNodeProps) => {
  const { previewData, getNode, updateNode, nodeDefinitions, dataSourceContent } = use(WorkflowContext);
  const inspector = variant === 'inspector';
  const isOpened = inspector || isOpenedProp;

  const handleClickOpen = useCallback(() => onOpened?.(id, !isOpened), [id, isOpened, onOpened]);

  const handleClickRemove = useCallback(() => onRemove?.(id), [id, onRemove]);

  const handleChange = useCallback(
    (node: Partial<ElementInteraction>) => updateNode({ ...node, id } as ElementInteraction),
    [id, updateNode]
  );

  const { nodeDefinition, defaultPreview } = useNodePreview(
    { id, type, action, elementId, params: params ?? {}, preview: preview ?? {} },
    !inspector
  );

  const nodeParams = useMemo<Record<string, InteractionCallbackParam>>(() => {
    if (typeof nodeDefinition?.params === 'function') {
      return nodeDefinition.params(params ?? {});
    }

    return nodeDefinition?.params ?? {};
  }, [nodeDefinition, params]);

  const fields = useMemo<Record<string, { name: string; label: string; placeholder: string; group: string }>>(() => {
    const dataSource = Object.keys(dataSourceContent).reduce(
      (acum1, source) => ({
        ...acum1,
        ...dataSourceContent[source].reduce((acum2, field) => {
          const { path } = field;
          const label = path.split('.').pop();

          return {
            ...acum2,
            [`${source}_${path.replaceAll('.', '_')}`]: {
              name: `${source}.${path}`,
              label: `${source} [${path}]`,
              placeholder: `Enter ${label}`,
              group: `Data sources: ${source}`
            }
          };
        }, {})
      }),
      {}
    );

    const nodes = getNode();
    const nodesParsed = Object.values(nodes).reduce((acum1, node) => {
      const { id: nodeId, title, params } = node;

      return {
        ...acum1,
        ...getPathsFromObject(params).reduce(
          (acum2, path) => ({
            ...acum2,
            [`${nodeId}_${path}`]: {
              name: `${nodeId}.${path}`,
              label: `${title} [${path}]`,
              placeholder: `Enter ${path}`,
              group: `${title} - Param`
            }
          }),
          {}
        ),
        ...getPathsFromObject(previewData[nodeId]).reduce(
          (acum2, path) => ({
            ...acum2,
            [`${nodeId}_${path.replaceAll('.', '_')}`]: {
              name: `${nodeId}.${path}`,
              label: `${title} [${path}]`,
              placeholder: `Enter ${path}`,
              group: `${title} - Response`
            }
          }),
          {}
        )
      };
    }, {});

    return { ...dataSource, ...nodesParsed };
  }, [dataSourceContent, previewData, getNode]);

  return (
    <div
      className={clsx(
        'w-full',
        inspector && 'flex flex-col',
        !inspector && 'bg-ui-raised rounded-xl border transition-colors duration-150',
        !inspector && (isOpened ? 'border-primary-ui' : 'border-ui-line-strong')
      )}
    >
      <NodeHeader
        className={clsx({ 'border-ui-line border-b': isOpened })}
        id={id}
        title={title}
        type={type}
        canDelete={canDelete}
        action={action}
        elementId={elementId}
        nodeDefinitions={nodeDefinitions}
        nodeDefinition={nodeDefinition}
        isOpened={isOpened}
        enabled={enabled}
        canUp={!!beforeNode && beforeNode !== triggerId}
        canDown={!!afterNode}
        onChange={handleChange}
        onClickOpen={inspector ? undefined : handleClickOpen}
        onClickRemove={handleClickRemove}
      />
      {isOpened && (
        <NodeBody id={id} paramDefinitions={nodeParams} params={params} fields={fields} onChange={handleChange} />
      )}
      {isOpened && nodeDefinition && <NodeWhen when={when} fields={fields} onChange={handleChange} />}
      {isOpened && type === 'trigger' && <NodeWhileRunning whileRunning={whileRunning} onChange={handleChange} />}
      {isOpened && nodeDefinition && (
        <NodePreview preview={preview} defaultPreview={defaultPreview} onChange={handleChange} />
      )}
      {isOpened && (
        // A later step reads this one's result by its id where the value is written as text: `{{ id.value }}`.
        <div className="border-ui-line flex items-center gap-2 border-t px-3 py-2">
          <span className="text-ui-fg-subtle min-w-0 grow truncate text-[11px]">
            Id: <code>{id}</code>
          </span>
          <CopyButton value={id} label="Copy ID" title={`Copy the id of ${title}`} />
        </div>
      )}
    </div>
  );
};

export default memo(WorkflowNode);
