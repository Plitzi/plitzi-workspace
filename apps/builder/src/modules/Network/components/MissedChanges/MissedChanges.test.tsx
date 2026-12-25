import { act, render } from '@testing-library/react';
import { use } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { EventBridgeContext, EventBridgeContextProvider } from '@plitzi/sdk-event-bridge';
import { NetworkContext, NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import { EMPTY_SCHEMA, schemaToWire } from '@plitzi/sdk-shared/schema';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import QueueContextProvider from '@pmodules/Queue/QueueContextProvider';
import SchemaContextProvider from '@pmodules/Schema/SchemaContextProvider';
import StyleContextProvider from '@pmodules/Style/StyleContextProvider';
import UndoableContext from '@pmodules/Undoable/UndoableContext';
import UndoableContextProducer from '@pmodules/Undoable/UndoableContextProducer';

import MissedChanges, { SETTLED_MS } from './MissedChanges';

import type { EventBridge } from '@plitzi/sdk-event-bridge';
import type { Element, Schema, SchemaVariable } from '@plitzi/sdk-shared';
import type { WorkingPlaceContextValue } from '@pmodules/App/WorkingPlaceContext';
import type { UndoableContextValue } from '@pmodules/Undoable/UndoableContext';
import type { ComponentProps } from 'react';

type Connected = (socket: unknown, payload: unknown, wasRetry: boolean) => void;

const socket = vi.hoisted(() => ({ connected: undefined as Connected | undefined }));

vi.mock('@apollo/client/react', () => {
  const client = {
    subscriptionClient: {
      on: (_event: string, listener: Connected) => {
        socket.connected = listener;

        return () => undefined;
      }
    }
  };

  return { useApolloClient: () => client };
});
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast: () => undefined }) }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: () => true, access: undefined })
}));
vi.mock('@pmodules/Schema/hooks/useReplayedDispatch', () => ({
  default: (dispatchSchema: unknown) => ({ dispatchSchema, playAgentChange: () => undefined })
}));

const home: Element = {
  id: 'home',
  attributes: { name: 'home' },
  definition: { type: 'page', label: 'home', rootId: 'home', items: [], styleSelectors: { base: '' } }
};
const variable = (name: string): SchemaVariable => ({
  name,
  category: 'custom',
  type: 'text',
  value: name,
  subValues: []
});
const opened: Schema = { ...EMPTY_SCHEMA.schema, flat: { home }, pages: ['home'] };

/** A builder on a space kept as the server keeps it: what the builder saves lands there, and Init answers it. */
const openBuilder = () => {
  const stored = { schema: opened, gone: false };
  const seen: { bridge?: EventBridge; history?: UndoableContextValue; schema?: () => Schema } = {};
  const reload = vi.fn();
  const query = vi.fn(() =>
    Promise.resolve({
      success: true,
      result: stored.gone
        ? {}
        : { Space: { schema: schemaToWire(stored.schema), style: EMPTY_STYLE_SCHEMA, plugins: [] } }
    })
  );
  const mutate = vi.fn((_mutation: string, saved: SchemaVariable) => {
    stored.schema = { ...stored.schema, variables: [...stored.schema.variables, saved] };

    return Promise.resolve({ success: true });
  });
  const network = {
    mutate,
    place: { environment: 'main' },
    query,
    subscriptionManager: { subscribe: () => () => undefined, unsubscribe: () => undefined }
  } as unknown as ComponentProps<typeof NetworkContext>['value'];
  const Probe = () => {
    seen.bridge = use(EventBridgeContext).eventBridge;
    seen.history = use(UndoableContext);
    seen.schema = useBuilderStoreGetter('schema');

    return null;
  };
  render(
    <WorkingPlaceContext value={{ reload } as unknown as WorkingPlaceContextValue}>
      <StoreProvider value={{}}>
        <NetworkContext value={network}>
          <NetworkInternalContext value={{ schema: opened, style: EMPTY_STYLE_SCHEMA, plugins: {} }}>
            <QueueContextProvider>
              <UndoableContextProducer>
                <EventBridgeContextProvider debugMode={false}>
                  <SchemaContextProvider>
                    <StyleContextProvider>
                      <MissedChanges />
                      <Probe />
                    </StyleContextProvider>
                  </SchemaContextProvider>
                </EventBridgeContextProvider>
              </UndoableContextProducer>
            </QueueContextProvider>
          </NetworkInternalContext>
        </NetworkContext>
      </StoreProvider>
    </WorkingPlaceContext>
  );

  return {
    query,
    reload,
    stored,
    edit: (name: string) => act(async () => seen.bridge?.emit('main', 'schemaAddVariable', variable(name))),
    /** Another builder's, saved while this one hears nothing. */
    theirs: (name: string) => {
      stored.schema = { ...stored.schema, variables: [...stored.schema.variables, variable(name)] };
    },
    variables: () => seen.schema?.().variables.map(each => each.name),
    canUndo: () => seen.history?.canUndo
  };
};

const connect = (wasRetry: boolean) => act(() => socket.connected?.(undefined, undefined, wasRetry));
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('what was changed while the subscriptions were down', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // The stream sends nothing again: the canvas went on without it, and the next undo wrote over it.
  it('is put on the canvas once connected again, and keeps the undo history', async () => {
    const builder = openBuilder();
    await builder.edit('mine');
    await pass(SETTLED_MS);
    expect(builder.canUndo()).toBe(true);

    builder.theirs('theirs');
    connect(true);
    await pass(SETTLED_MS);

    expect(builder.variables()).toEqual(['mine', 'theirs']);
    expect(builder.canUndo()).toBe(true);
  });

  it('reads nothing as it first connects', async () => {
    const builder = openBuilder();
    connect(false);
    await pass(SETTLED_MS * 5);

    expect(builder.query).not.toHaveBeenCalled();
  });

  it('keeps the undo history when nothing was missed, and reads once a reconnection', async () => {
    const builder = openBuilder();
    await builder.edit('mine');
    await pass(SETTLED_MS);

    connect(true);
    await pass(SETTLED_MS * 5);

    expect(builder.query).toHaveBeenCalledTimes(1);
    expect(builder.variables()).toEqual(['mine']);
    expect(builder.canUndo()).toBe(true);
  });

  it('keeps an edit made while the documents are being read, and reads them again after it is saved', async () => {
    const builder = openBuilder();
    builder.theirs('theirs');
    let answer: () => void = () => undefined;
    const before = schemaToWire(builder.stored.schema);
    builder.query.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          answer = () =>
            resolve({ success: true, result: { Space: { schema: before, style: EMPTY_STYLE_SCHEMA, plugins: [] } } });
        })
    );
    connect(true);
    await pass(SETTLED_MS);
    expect(builder.query).toHaveBeenCalledTimes(1);

    await builder.edit('mine');
    await act(async () => {
      answer();
      await Promise.resolve();
    });
    expect(builder.variables()).toEqual(['mine']);

    await pass(SETTLED_MS * 2);
    expect(builder.query).toHaveBeenCalledTimes(2);
    expect(builder.variables()).toEqual(['theirs', 'mine']);
  });

  // Read once and given up, the canvas went on without the others' changes for good.
  it('reads again, later each time, what could not be read', async () => {
    const builder = openBuilder();
    builder.theirs('theirs');
    const failed = { success: false } as unknown as Awaited<ReturnType<typeof builder.query>>;
    builder.query.mockResolvedValueOnce(failed).mockResolvedValueOnce(failed);
    connect(true);
    await pass(SETTLED_MS);
    expect(builder.query).toHaveBeenCalledTimes(1);
    await pass(SETTLED_MS);
    expect(builder.query).toHaveBeenCalledTimes(1);

    await pass(SETTLED_MS);
    expect(builder.query).toHaveBeenCalledTimes(2);
    await pass(SETTLED_MS * 4);
    expect(builder.query).toHaveBeenCalledTimes(3);
    expect(builder.variables()).toEqual(['theirs']);
  });

  it('opens the place anew when its documents are gone', async () => {
    const builder = openBuilder();
    builder.stored.gone = true;
    connect(true);
    await pass(SETTLED_MS);

    expect(builder.reload).toHaveBeenCalledTimes(1);
  });
});
