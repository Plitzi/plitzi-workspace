import { act, render, screen } from '@testing-library/react';
import { use } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { NetworkContext, NetworkInternalContext } from '@plitzi/sdk-shared/network/react';

import NetworkContextProvider from './NetworkContextProvider';

import type { SpaceAnswer } from './askSpace';
import type { ComponentContextValue, OfflineDataRaw, SdkState } from '@plitzi/sdk-shared';

const asked = vi.hoisted(() => ({ answer: undefined as undefined | ((answer: SpaceAnswer) => void) }));

vi.mock('./askSpace', () => ({
  askSpace: () =>
    new Promise(resolve => {
      asked.answer = resolve;
    })
}));

const space = {
  schema: { flat: {}, pages: [], definition: { name: 'Asked', permanentUrl: 'asked' } },
  style: { cache: '' }
} as unknown as OfflineDataRaw; // The fields the provider reads of a space: it hands the rest on.

/** What the provider hands its page: the space's name, once there is a space. */
const Page = () => {
  const data = use(NetworkInternalContext);
  const { ssr } = use(NetworkContext).server;

  return (
    <>
      <p>{data.schema.definition.name}</p>
      <p>{JSON.stringify(ssr ?? {})}</p>
    </>
  );
};

const components = {
  components: { current: {} },
  componentDefinitions: { current: {} }
} as unknown as ComponentContextValue; // Only the registry is read.

const SERVER = {
  apiServer: '',
  ssrServer: 'https://ssr.example.com',
  serverUrl: '',
  websocketServer: '',
  subscriptionServer: ''
};

const drawn = () =>
  render(
    <StoreProvider store={createStore<Partial<SdkState>>({ render: { environment: 'main', renderMode: 'raw' } })}>
      <ComponentContext value={components}>
        <NetworkContextProvider server={SERVER} webKey="render-key" webId={0}>
          <Page />
        </NetworkContextProvider>
      </ComponentContext>
    </StoreProvider>
  );

afterEach(() => {
  asked.answer = undefined;
});

// A page rendered with `render()` and a `webKey` asks the server for its space: its state before the answer was said
// as a space with no schema, read as one, and the page threw as it mounted — nothing drawn, ever (Nov 2026).
describe('a page that asks the server for its space', () => {
  it('draws nothing while it waits, and its space once it is answered', async () => {
    drawn();

    expect(screen.queryByText('Asked')).toBeNull();

    await act(async () => {
      asked.answer?.({ ok: true, space, visit: {}, endpoints: { rscPath: 'https://ssr.example.com/_rsc' } });
      await Promise.resolve();
    });

    expect(await screen.findByText('Asked')).toBeDefined();
    // Where it calls the server for the space, and the key that names the space there: the page's own host is another.
    expect(
      screen.getByText(JSON.stringify({ rscPath: 'https://ssr.example.com/_rsc', credential: 'render-key' }))
    ).toBeDefined();
  });
});
