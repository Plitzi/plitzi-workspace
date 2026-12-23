import { get, debounce } from '@plitzi/plitzi-ui/helpers';
import { useCallback, useMemo, useEffect, useRef, useState } from 'react';

import { SchemaActions } from '@plitzi/sdk-schema';
import { delay as delayFunction } from '@plitzi/sdk-shared/helpers';
import { StyleActions } from '@plitzi/sdk-style';

import {
  entriesOf,
  putOnAgain,
  replacesDocument,
  schemaWithout,
  styleWithout,
  worthRetrying,
  writeFailed
} from '../helpers';

import type { QueuedChange } from '../QueueContext';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { BuilderMutationsMap, BuilderQueriesMap } from '@plitzi/sdk-shared/network';
import type { BuilderNetworkContextValue } from '@plitzi/sdk-shared/network/react';

export type UseQueueManagerProps = {
  delay?: number;
  mutate: BuilderNetworkContextValue<BuilderQueriesMap, BuilderMutationsMap>['mutate'];
  maxRetries?: number;
  retryTimeout?: number;
  disabled?: boolean;
};

const useQueueManager = ({
  delay = 1000,
  mutate,
  maxRetries = 2,
  retryTimeout = 2500,
  disabled = false
}: UseQueueManagerProps) => {
  const queue = useMemo<QueuedChange[]>(() => [], []);
  const [processing, setProcessing] = useState(false);
  // One write at a time, in the order they were made: a second loop beside a slow write sent the next edit before it.
  const sending = useRef(false);
  // The one being written: out of the queue, and not known to be stored.
  const writing = useRef<QueuedChange | undefined>(undefined);

  const processItem = useCallback(
    async (item: QueuedChange) => {
      switch (item.action.type) {
        // Schema

        case SchemaActions.SCHEMA_ADD_PAGE: {
          return null; // managed in the provider due that we need the ID from the server
        }

        case SchemaActions.SCHEMA_HOME_PAGE: {
          const { pageId } = item.action;
          const {
            prevState: { flat }
          } = item as { prevState: Schema };
          const page = flat[pageId];
          if (!(page as Element | undefined)) {
            return null;
          }

          const defaultPage = get(page, 'attributes.default', false) as boolean;
          if (defaultPage) {
            return null;
          }

          return mutate('SpaceHomePage', { pageId });
        }

        case SchemaActions.SCHEMA_UPDATE_PAGE: {
          const { page } = item.action;

          return mutate('SpaceUpdatePage', { page });
        }

        case SchemaActions.SCHEMA_REMOVE_PAGE: {
          const { pageId } = item.action;

          return mutate('SpaceRemovePage', { pageId });
        }

        case SchemaActions.SCHEMA_ADD_PAGE_FOLDER: {
          return null; // managed in the provider due that we need the ID from the server
        }

        case SchemaActions.SCHEMA_UPDATE_PAGE_FOLDER: {
          const { pageFolder } = item.action;

          return mutate('SpaceUpdatePageFolder', { pageFolder });
        }

        case SchemaActions.SCHEMA_REMOVE_PAGE_FOLDER: {
          const { pageFolderId } = item.action;

          return mutate('SpaceRemovePageFolder', { pageFolderId });
        }

        case SchemaActions.SCHEMA_ADD_VARIABLE: {
          const { variable } = item.action;

          return mutate('SpaceAddVariable', variable);
        }

        case SchemaActions.SCHEMA_UPDATE_VARIABLE: {
          const { variable } = item.action;

          return mutate('SpaceUpdateVariable', { variable });
        }

        case SchemaActions.SCHEMA_REMOVE_VARIABLE: {
          const { name } = item.action;

          return mutate('SpaceRemoveVariable', { name });
        }

        case SchemaActions.SCHEMA_SET_FLAG: {
          const { name, flag } = item.action;

          return mutate('SpaceSetFlag', { name, flag });
        }

        case SchemaActions.SCHEMA_REMOVE_FLAG: {
          const { name } = item.action;

          return mutate('SpaceRemoveFlag', { name });
        }

        case SchemaActions.SCHEMA_ADD_ELEMENT: {
          const { data, to, dropPosition, initialItems, variables } = item.action;

          return mutate('SpaceAddElement', {
            element: data,
            to,
            dropPosition,
            initialItems: Object.values(initialItems),
            variables
          });
        }

        case SchemaActions.SCHEMA_UPDATE_ELEMENT: {
          const { element } = item.action;

          return mutate('SpaceUpdateElement', { element });
        }

        case SchemaActions.SCHEMA_RENAME_ELEMENT: {
          const { elementId, id } = item.action;

          return mutate('SpaceRenameElement', { elementId, id });
        }

        case SchemaActions.SCHEMA_UPDATE_ELEMENTS: {
          const { elements } = item.action;

          return mutate('SpaceUpdateElements', { elements });
        }

        case SchemaActions.SCHEMA_REMOVE_ELEMENT: {
          const { elementId } = item.action;

          return mutate('SpaceRemoveElement', { elementId });
        }

        case SchemaActions.SCHEMA_MOVE_ELEMENT: {
          const { elementId, from, to, dropPosition } = item.action;

          return mutate('SpaceMoveElement', { elementId, from, to, dropPosition });
        }

        case SchemaActions.SCHEMA_ADD_COMPONENT: {
          const { component, from } = item.action;

          return mutate('SpaceAddComponent', { component, from });
        }

        case SchemaActions.SCHEMA_UPDATE_COMPONENT: {
          const { componentId, declaration } = item.action;

          return mutate('SpaceUpdateComponent', { componentId, declaration });
        }

        case SchemaActions.SCHEMA_REMOVE_COMPONENT: {
          const { componentId } = item.action;

          return mutate('SpaceRemoveComponent', { componentId });
        }

        case SchemaActions.SCHEMA_DETACH_INSTANCE: {
          const { instanceId } = item.action;

          return mutate('SpaceDetachInstance', { instanceId });
        }

        case SchemaActions.SCHEMA_UPDATE_SETTINGS: {
          const { value, path } = item.action;

          return mutate('SpaceUpdateSettings', { value, path });
        }

        case SchemaActions.SCHEMA_UPDATE: {
          return mutate('SpaceUpdateSchema', { entries: entriesOf(item) });
        }

        case SchemaActions.SCHEMA_STEP: {
          const { entries, step } = item.action;

          return mutate('SpaceUpdateSchema', { entries, step });
        }

        case StyleActions.STYLE_ADD_SELECTOR: {
          const { displayMode, selector, selectorType, path, value, params } = item.action;

          return mutate('StyleAddSelector', { displayMode, selector, type: selectorType, path, style: value, params });
        }

        case StyleActions.STYLE_UPDATE_SELECTOR: {
          const { displayMode, selector, path, value, params } = item.action;

          return mutate('StyleUpdateSelector', { displayMode, selector, path, style: value, params });
        }

        case StyleActions.STYLE_REMOVE_SELECTOR: {
          const { displayMode, selector } = item.action;

          return mutate('StyleRemoveSelector', { displayMode, selector });
        }

        case StyleActions.STYLE_REMOVE_SELECTORS: {
          const { displayMode, selectors } = item.action;

          return mutate('StyleRemoveSelectors', { displayMode, selectors });
        }

        case StyleActions.STYLE_ADD_SELECTOR_VARIABLE: {
          const { displayMode, selector, category, name, value } = item.action;

          return mutate('StyleAddSelectorVariable', { displayMode, selector, category, name, value });
        }

        case StyleActions.STYLE_UPDATE_SELECTOR_VARIABLE: {
          const { displayMode, selector, category, name, value } = item.action;

          return mutate('StyleUpdateSelectorVariable', { displayMode, selector, category, name, value });
        }

        case StyleActions.STYLE_REMOVE_SELECTOR_VARIABLE: {
          const { displayMode, selector, category, name } = item.action;

          return mutate('StyleRemoveSelectorVariable', { displayMode, selector, category, name });
        }

        case StyleActions.STYLE_ADD_VARIABLE: {
          const { category, name, value } = item.action;

          return mutate('StyleAddVariable', { category, name, value });
        }

        case StyleActions.STYLE_UPDATE_VARIABLE: {
          const { category, name, value } = item.action;

          return mutate('StyleUpdateVariable', { category, name, value });
        }

        case StyleActions.STYLE_REMOVE_VARIABLE: {
          const { category, name } = item.action;

          return mutate('StyleRemoveVariable', { category, name });
        }

        case StyleActions.STYLE_ADD_FONT: {
          const { font } = item.action;

          return mutate('StyleAddFont', { font });
        }

        case StyleActions.STYLE_UPDATE_FONT: {
          const { family, font } = item.action;

          return mutate('StyleUpdateFont', { family, font });
        }

        case StyleActions.STYLE_REMOVE_FONT: {
          const { family } = item.action;

          return mutate('StyleRemoveFont', { family });
        }

        case StyleActions.STYLE_SET_KEYFRAMES: {
          const { name, frames } = item.action;

          return mutate('StyleSetKeyframes', { name, frames });
        }

        case StyleActions.STYLE_REMOVE_KEYFRAMES: {
          const { name } = item.action;

          return mutate('StyleRemoveKeyframes', { name });
        }

        case StyleActions.STYLE_UPDATE: {
          return mutate('StyleUpdate', { entries: entriesOf(item) });
        }

        case StyleActions.STYLE_STEP: {
          const { entries, step } = item.action;

          return mutate('StyleUpdate', { entries, step });
        }

        case StyleActions.STYLE_UPDATE_SETTINGS: {
          const { path, value } = item.action;

          return mutate('StyleUpdateSettings', { path, value });
        }

        case StyleActions.STYLE_ADD_SNIPPET: {
          return null; // saved with the snippet's elements, by the write below
        }

        case SchemaActions.SCHEMA_ADD_SNIPPET: {
          const { data, dropPosition, initialItems, to, variables, style } = item.action;

          return mutate('SpaceAddSnippet', {
            element: data,
            style,
            to,
            dropPosition,
            initialItems: Object.values(initialItems),
            variables
          });
        }

        default:
          return null;
      }
    },
    [mutate]
  );

  // Putting back the state a rejected mutation left behind. `queryFailed` is what keeps this dispatch out of both
  // middlewares (`isUserEdit`): the user did not make this change, so it is not undoable, and re-queueing it would
  // send the server the very state it just refused. What was made after it stays: those edits are still to be saved.
  const revertItem = useCallback(
    (item: QueuedChange) => {
      if (item.kind === 'schema') {
        const schema = schemaWithout(item, queue);
        item.dispatch({ type: SchemaActions.SCHEMA_UPDATE, schema, queryFailed: true });

        return;
      }

      item.dispatch({ type: StyleActions.STYLE_UPDATE, style: styleWithout(item, queue), queryFailed: true });
    },
    [queue]
  );

  const processQueue = useCallback(async () => {
    if (sending.current || queue.length === 0) {
      return;
    }

    sending.current = true;
    setProcessing(true);
    try {
      do {
        const item = queue.shift();
        // Somebody else's is the server's already: it waits in the queue only to outlive a refusal before it.
        if (item && !item.action.fromSubscriptions) {
          writing.current = item;
          let outcome = await processItem(item);
          for (let attempt = 0; attempt < maxRetries && worthRetrying(outcome); attempt++) {
            await delayFunction(retryTimeout);
            outcome = await processItem(item);
          }

          writing.current = undefined;
          // The builder already shows the change; the server not storing it means taking it back, or the two drift apart
          // and the next save builds on a state the server never had.
          if (writeFailed(outcome)) {
            revertItem(item);
          }
        }
      } while (queue.length > 0);
    } finally {
      sending.current = false;
      writing.current = undefined;
      setProcessing(false);
    }
  }, [queue, processItem, revertItem, maxRetries, retryTimeout]);

  const processQueueDebounced = useMemo(() => debounce(processQueue, delay), [processQueue, delay]);

  // Somebody else's document takes the canvas whole, and may have left the server before what was made here got there:
  // taken as it came, the last words typed while an agent wrote were gone from the canvas, though they were saved.
  const keepUnsaved = useCallback(
    (theirs: QueuedChange) => {
      const unsaved = [writing.current, ...queue].filter(
        change => change?.kind === theirs.kind && !change.action.fromSubscriptions
      );
      // Once their document is in place: the middleware hears of it before the reducer does.
      queueMicrotask(() => unsaved.forEach(change => change && putOnAgain(change)));
    },
    [queue]
  );

  const enqueue = useCallback(
    (item: QueuedChange) => {
      if (disabled || (item.action.fromSubscriptions && queue.length === 0 && !sending.current)) {
        return;
      }

      if (replacesDocument(item)) {
        keepUnsaved(item);
      }

      queue.push(item);
      void processQueueDebounced();
    },
    [queue, keepUnsaved, processQueueDebounced, disabled]
  );

  const handleBeforeUnload = useCallback(
    (e: BeforeUnloadEvent) => {
      if (queue.length > 0 || sending.current) {
        e.preventDefault();
        e.returnValue = 'Some changes are still being saved.';

        return e;
      }

      return undefined;
    },
    [queue]
  );

  useEffect(() => {
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [handleBeforeUnload]);

  return { enqueue, processing };
};

export default useQueueManager;
