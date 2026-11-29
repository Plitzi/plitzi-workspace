import { use, useEffect, useMemo } from 'react';

import WorkflowContext from './WorkflowContext';

import type { ElementInteraction, InteractionCallback, InteractionCallbackPreviews } from '@plitzi/sdk-shared';

export type NodePreviewSource = Pick<ElementInteraction, 'id' | 'type' | 'action' | 'params' | 'preview'> & {
  elementId?: string | null;
};

/**
 * A step's definition, the answer it is expected to give (its own preview, or its definition's) — and, while
 * `registers`, that answer kept in the flow's context for every later step to bind to. One component per step
 * registers it: in a split editor that is the step's row, which stays mounted while another step is inspected.
 */
const useNodePreview = (
  { id, type, action, elementId, params, preview }: NodePreviewSource,
  registers = true
): { nodeDefinition: InteractionCallback | undefined; defaultPreview: InteractionCallbackPreviews | undefined } => {
  const { nodeDefinitions, setPreviewNode } = use(WorkflowContext);
  const nodeDefinition = useMemo(
    () =>
      nodeDefinitions?.find(
        each =>
          each.type === type && (!each.elementId || each.elementId === (elementId ?? '')) && each.action === action
      ),
    [nodeDefinitions, type, elementId, action]
  );

  const defaultPreview = useMemo(() => {
    if (!nodeDefinition) {
      return undefined;
    }

    const { preview: nodePreview } = nodeDefinition;

    return typeof nodePreview === 'function' ? nodePreview(params) : nodePreview;
  }, [nodeDefinition, params]);

  useEffect(() => {
    if (!registers) {
      return undefined;
    }

    if (typeof preview === 'object' && Object.keys(preview).length > 0) {
      setPreviewNode(id, { ...preview });
    } else if (defaultPreview && typeof defaultPreview === 'object') {
      setPreviewNode(id, { ...defaultPreview });
    }

    return () => {
      setPreviewNode(id, undefined);
    };
  }, [registers, setPreviewNode, defaultPreview, preview, id]);

  return { nodeDefinition, defaultPreview };
};

export default useNodePreview;
