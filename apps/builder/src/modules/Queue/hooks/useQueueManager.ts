import { CombinedGraphQLErrors } from '@apollo/client/core';
import { get, debounce } from '@plitzi/plitzi-ui/helpers';
import { useCallback, useMemo, useEffect, useRef, useState } from 'react';

import { SchemaActions } from '@plitzi/sdk-schema';
import { delay as delayFunction } from '@plitzi/sdk-shared/helpers';
import { StyleActions } from '@plitzi/sdk-style';

import {
  elementIn,
  entriesOf,
  nameTaken,
  putOnAgain,
  putAgain,
  schemaWithout,
  styleWithout,
  triesWorth,
  underFreeNames,
  waitBefore,
  writeFailed
} from '../helpers';

import type { QueuedChange } from '../QueueContext';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { BuilderMutationsMap, BuilderQueriesMap } from '@plitzi/sdk-shared/network';
import type { BuilderNetworkContextValue } from '@plitzi/sdk-shared/network/react';

export type UseQueueManagerProps = {
  delay?: number;
  mutate: BuilderNetworkContextValue<BuilderQueriesMap, BuilderMutationsMap>['mutate'];
  /** How many times a server that answers it is in trouble is asked again; one that does not answer, until it does. */
  maxRetries?: number;
  /** The first wait before asking again, doubled each time. */
  retryTimeout?: number;
  /** How long a write waits for its answer before it is taken for one that had none, and asked again. */
  answerTimeout?: number;
  disabled?: boolean;
  /** Says why a write is not kept, as the server put it — or that nothing took it. */
  onLost?: (error: string | Error | undefined) => void;
};

/** How long after a write of this builder somebody else's change may still be one the server took before it. */
const CROSSING_MS = 5000;

/** How often a wait for everything to be saved looks again. */
const LOOK_MS = 50;

/** Waits to ask again: the time given, or less when the browser says the connection is back. */
const untilWorthAsking = async (wait: number): Promise<void> => {
  const heard = new AbortController();
  const back = new Promise<void>(resolve => {
    window.addEventListener('online', () => resolve(), { once: true, signal: heard.signal });
  });
  await Promise.race([delayFunction(wait), back]);
  heard.abort();
};

/** An element as it was before the change, which only what was changed of it is told by. */
const before = (item: QueuedChange, element: Element): Element =>
  (item.kind === 'schema' ? elementIn(item.prevState, element.id) : undefined) ?? element;

const useQueueManager = ({
  delay = 1000,
  mutate,
  maxRetries = 5,
  retryTimeout = 1000,
  answerTimeout = 30_000,
  disabled = false,
  onLost
}: UseQueueManagerProps) => {
  const queue = useMemo<QueuedChange[]>(() => [], []);
  const [processing, setProcessing] = useState(false);
  // Asked again and not answered: what is made is kept here, and said not saved yet.
  const [stalled, setStalled] = useState(false);
  // How many times this builder's writes and somebody else's crossed: which came last, only the server knows.
  const [crossings, setCrossings] = useState(0);
  const wroteAt = useRef(-Infinity);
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

          return mutate('SpaceUpdatePage', { page, before: before(item, page) });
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

          return mutate('SpaceUpdateElement', { element, before: before(item, element) });
        }

        case SchemaActions.SCHEMA_RENAME_ELEMENT: {
          const { elementId, id } = item.action;

          return mutate('SpaceRenameElement', { elementId, id });
        }

        case SchemaActions.SCHEMA_UPDATE_ELEMENTS: {
          const { elements } = item.action;

          return mutate('SpaceUpdateElements', { elements, before: elements.map(each => before(item, each)) });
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

  // A write whose answer never comes held every one after it, with nothing said: past its time it is one that had none.
  const send = useCallback(
    async (item: QueuedChange): Promise<Awaited<ReturnType<typeof processItem>>> => {
      const waited = new AbortController();
      const late = delayFunction(answerTimeout).then(() =>
        waited.signal.aborted ? null : { success: false, error: new Error('Plitzi did not answer in time') }
      );
      const outcome = await Promise.race([processItem(item), late]);
      waited.abort();

      return outcome;
    },
    [answerTimeout, processItem]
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
          let outcome = await send(item);
          let attempt = 0;
          for (; attempt < triesWorth(outcome, maxRetries); attempt++) {
            setStalled(true);
            await untilWorthAsking(waitBefore(attempt, retryTimeout));
            outcome = await send(item);
          }

          setStalled(false);
          writing.current = undefined;
          wroteAt.current = Date.now();
          const again =
            item.kind === 'schema' && attempt === 0 && nameTaken(outcome)
              ? underFreeNames(item.action, item.state)
              : undefined;
          if (item.kind === 'schema' && again) {
            // Taken off and made again under a name nobody has; what holds the first one is read again.
            revertItem(item);
            item.dispatch(again);
            setCrossings(count => count + 1);
          } else if (writeFailed(outcome)) {
            onLost?.(outcome?.error);
            // The builder already shows the change; the server not storing it means taking it back, or the two drift
            // apart and the next save builds on a state the server never had. Refused on a second try, it may be that
            // the first was stored and its answer lost: what is saved is read again instead.
            if (attempt > 0 && CombinedGraphQLErrors.is(outcome?.error)) {
              setCrossings(count => count + 1);
            } else {
              revertItem(item);
            }
          }
        }
      } while (queue.length > 0);
    } finally {
      sending.current = false;
      writing.current = undefined;
      setProcessing(false);
    }
  }, [queue, send, revertItem, maxRetries, retryTimeout, onLost]);

  const processQueueDebounced = useMemo(() => debounce(processQueue, delay), [processQueue, delay]);

  // Somebody else's change — an element, or the document whole — may have left the server before what was made here got
  // there: taken as it came, the last words typed while somebody wrote were gone from the canvas, though they were saved.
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
      if (disabled) {
        return;
      }

      const theirs = item.action.fromSubscriptions === true && !putAgain(item);
      const busy = queue.length > 0 || sending.current;
      if (theirs && (busy || Date.now() - wroteAt.current < CROSSING_MS)) {
        setCrossings(count => count + 1);
      }

      if (item.action.fromSubscriptions && !busy) {
        return;
      }

      if (theirs) {
        keepUnsaved(item);
      }

      queue.push(item);
      void processQueueDebounced();
    },
    [queue, keepUnsaved, processQueueDebounced, disabled]
  );

  /**
   * Waits for everything made here to be stored, at most `mostMs`: false when it is not. What is made from the saved
   * draft — a version of it — asks first, or the last edit was left out of it without a word.
   */
  const whenSaved = useCallback(
    async (mostMs = 15_000): Promise<boolean> => {
      const until = Date.now() + mostMs;
      const waiting = () => queue.some(change => !change.action.fromSubscriptions) || sending.current;
      void processQueue();
      while (waiting() && Date.now() < until) {
        await delayFunction(LOOK_MS);
      }

      return !waiting();
    },
    [processQueue, queue]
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

  return { enqueue, whenSaved, processing, stalled, crossings };
};

export default useQueueManager;
