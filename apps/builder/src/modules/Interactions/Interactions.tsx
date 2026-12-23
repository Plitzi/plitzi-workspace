import { get } from '@plitzi/plitzi-ui/helpers';
import clsx from 'clsx';
import { useCallback, use, useMemo, useEffect, useState } from 'react';

import { InteractionsContext } from '@plitzi/sdk-interactions';
import utility from '@plitzi/sdk-interactions/utility';
import { emptyObject } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import Workflow from './components/Workflow';
import { toWorkflowElements } from './components/Workflow/helpers/elementOptions';
import { pageFlowDefinitions } from './helpers/pageFlowDefinitions';

import type { Element, InteractionCallback, Source } from '@plitzi/sdk-shared';

export type InteractionsProps = {
  className?: string;
  /** The element these interactions belong to, by the one name it answers to — the key the runtime wires them by. */
  id?: string;
  interactions?: Element['definition']['interactions'];
  onChange?: (interactions: Element['definition']['interactions']) => void;
};

const Interactions = ({ className = '', id = '', interactions = emptyObject, onChange }: InteractionsProps) => {
  const [[sourcesRegistry, flat]] = useBuilderStore(['sources', 'schema.flat']);
  const { interactionsManager } = use(InteractionsContext);
  const [reRender, setRerender] = useState(0);
  // `reRender` is the manager's own "something changed" (`onUpdate`, below): the manager is one object that changes in
  // place, so the subscriptor is asked again on its word — the hook sees no read of it, and it is the whole point.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const subscriptor = useMemo(() => interactionsManager.getSubscriptor(id), [id, interactionsManager, reRender]);

  const handleWorkflowChange = useCallback(
    (workflow: Element['definition']['interactions']) => onChange?.(workflow),
    [onChange]
  );

  const nodeDefinitions = useMemo(() => {
    const utilities = [...Object.values(utility)] as InteractionCallback[];
    if (!subscriptor) {
      return utilities;
    }

    const definitions: InteractionCallback[] = [];
    const { triggers } = subscriptor;
    Object.keys(triggers).forEach(triggerKey => {
      const { title = `Trigger ${triggerKey}`, params = {}, preview = {} } = triggers[triggerKey];
      definitions.push({ action: triggerKey, title, type: 'trigger', params, preview, elementId: id });
    });

    const callbacksAvailables = interactionsManager.getCallbacksAvailables();
    Object.keys(callbacksAvailables).forEach(elementId => {
      const callbacks = get(callbacksAvailables, elementId, {});
      Object.values(callbacks).forEach(callback => {
        const {
          elementId,
          action,
          title = `Callback ${action} - ${elementId}`,
          params = {},
          preview = {},
          type = 'callback'
        } = callback;
        definitions.push({ action, elementId, title, type, params, preview });
      });
    });

    return pageFlowDefinitions([...definitions, ...utilities], id);
  }, [id, subscriptor, interactionsManager]);

  useEffect(() => {
    return interactionsManager.onUpdate((timestamp: number) => {
      setRerender(timestamp);
    });
  }, [interactionsManager]);

  const dataSource = useMemo<Record<string, Source['meta']>>(
    () =>
      Object.values(sourcesRegistry ?? {})
        .filter(source => source.meta.source)
        .reduce((acum, source) => ({ ...acum, [source.meta.source as string]: source.meta }), {}),
    [sourcesRegistry]
  );

  const elements = useMemo(() => toWorkflowElements(flat), [flat]);

  return (
    <div className={clsx('flex grow flex-col', className)}>
      <Workflow
        key={id}
        nodes={interactions}
        direction="vertical"
        dataSource={dataSource}
        elements={elements}
        nodeDefinitions={nodeDefinitions}
        onChange={handleWorkflowChange}
      />
    </div>
  );
};

export default Interactions;
