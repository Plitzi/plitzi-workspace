import { act, render } from '@testing-library/react';
import { useEffect, useMemo, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { useBuilderStore, useBuilderStoreSetter } from '@plitzi/sdk-shared/store';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import useAgentReplay from '@pmodules/Collaboration/hooks/useAgentReplay';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import CollaboratorPlacesProvider from './CollaboratorPlacesProvider';

import type { Element, Schema } from '@plitzi/sdk-shared';
import type { NetworkContextValue } from '@plitzi/sdk-shared/network/react';
import type { RTCallback, RTEvent, RTMessageManagedServer } from '@plitzi/sdk-shared/websockets';
import type { CommentsContextValue } from '@pmodules/Comments/CommentsContext';
import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import type { ReactNode } from 'react';

vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast: () => undefined }) }));
vi.mock('@pmodules/Collaboration/components/FollowingBar', () => ({ default: () => null }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ useSpaceAccess: () => ({ may: () => true }) }));

const el = (id: string, rootId: string, items: string[] = []): Element => ({
  id,
  attributes: {},
  definition: { type: 'container', label: id, rootId, items, styleSelectors: { base: '' } }
});

const schemaOf = (elements: Element[]): Schema =>
  ({ flat: Object.fromEntries(elements.map(each => [each.id, each])), pages: ['home', 'about'] }) as unknown as Schema;

const before = schemaOf([el('home', 'home'), el('about', 'about')]);
const after = schemaOf([el('home', 'home'), el('about', 'about', ['line']), el('line', 'about')]);

type Builder = {
  play: ReturnType<typeof useAgentReplay>['play'];
  open: (page: string) => void;
  seen: { following?: string; page?: string };
};

/** The builder's own listeners, as the realtime provider keeps them: the replay and the follow meet over them. */
const Realtime = ({ children }: { children: ReactNode }) => {
  const listeners = useRef(new Map<RTEvent, RTCallback>());
  const value = useMemo(
    () =>
      ({
        supportRealTime: true,
        subscriptionsRegisterCallback: (type: RTEvent, callback: RTCallback) => listeners.current.set(type, callback),
        subscriptionsUnregisterCallback: (type: RTEvent) => listeners.current.delete(type),
        subscriptionsDeliver: ({ type, payload }: RTMessageManagedServer) => listeners.current.get(type)?.(payload)
      }) as unknown as BuilderSubscriptionsContextValue,
    []
  );

  return <BuilderSubscriptionsContext value={value}>{children}</BuilderSubscriptionsContext>;
};

const Document = ({ children, onDrawn }: { children: ReactNode; onDrawn: (builder: Builder) => void }) => {
  const setState = useBuilderStoreSetter();
  const { play } = useAgentReplay(schema => setState('schema', schema));
  const [following] = useBuilderStore('collaboration.following');
  const [page] = useBuilderStore('navigation.currentPageId');
  useEffect(() =>
    onDrawn({ play, open: next => setState('navigation.currentPageId', next), seen: { following, page } })
  );

  return children;
};

const network = { subscriptionManager: { subscribe: () => () => undefined } } as unknown as NetworkContextValue;

/** The builder with `home` open, following the agent. */
const follow = () => {
  const drawn: { builder?: Builder } = {};
  const builder = () => {
    if (!drawn.builder) {
      throw new Error('The builder has not been drawn');
    }

    return drawn.builder;
  };
  const handleDrawn = (next: Builder) => {
    drawn.builder = next;
  };

  render(
    <StoreProvider
      value={{
        schema: before,
        collaboration: {
          collaborators: [{ instanceId: 'agent', color: '#000', user: { id: 1, firstName: 'Claude', surName: '' } }],
          following: 'agent'
        },
        navigation: { currentPageId: 'home', navigate: (page: string) => builder().open(page) }
      }}
    >
      <CommentsContext value={{ viewerId: null } as unknown as CommentsContextValue}>
        <WorkingPlaceContext value={{ go: vi.fn(), reload: vi.fn(), onLeave: () => () => undefined }}>
          <NetworkContext value={network}>
            <Realtime>
              <Document onDrawn={handleDrawn}>
                <CollaboratorPlacesProvider />
              </Document>
            </Realtime>
          </NetworkContext>
        </WorkingPlaceContext>
      </CommentsContext>
    </StoreProvider>
  );

  return builder;
};

const settle = () => act(() => vi.advanceTimersByTimeAsync(3000));

describe('following an agent onto another page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Its change arrives before its presence does: the page opened to play it was taken for one the person opened.
  it('keeps following it as its change opens the page it works on', async () => {
    const builder = follow();

    act(() => builder().play('agent', after));
    await settle();

    expect(builder().seen).toEqual({ following: 'agent', page: 'about' });
  });

  it('stops as the person opens a page themselves', async () => {
    const builder = follow();

    act(() => builder().open('about'));
    await settle();

    expect(builder().seen).toEqual({ following: undefined, page: 'about' });
  });
});
