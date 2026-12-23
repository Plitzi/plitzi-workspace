import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { act, render, screen } from '@testing-library/react';
import { StrictMode, Suspense, use } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NetworkInternalContext } from '@plitzi/sdk-shared/network/react';

import { hearAccessRefused } from './helpers/accessLost';
import useBuilderNetwork from './hooks/useBuilderNetwork';
import useInstanceId from './hooks/useInstanceId';
import NetworkContextProvider from './NetworkContextProvider';

import type { Server } from '@plitzi/sdk-shared';
import type { BuilderMutationsMap, BuilderQueriesMap } from '@plitzi/sdk-shared/network';
import type { BuilderNetworkContextValue } from '@plitzi/sdk-shared/network/react';
import type { ReactNode } from 'react';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@apollo/client/react', () => ({ useApolloClient: () => client }));
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));

const client = { query, subscribe: vi.fn() };
const addToast = vi.fn();

const server: Server = {
  serverUrl: 'http://localhost/graphql',
  apiServer: 'http://localhost/api',
  ssrServer: 'http://localhost',
  websocketServer: 'ws://localhost',
  subscriptionServer: 'ws://localhost/graphql'
};

const documentsOf = (name: string) => ({
  data: {
    Space: {
      schema: { flat: [], pages: [], variables: [], pageFolders: [] },
      definition: { name },
      plugins: [],
      style: {}
    }
  }
});

const SpaceName = () => <p>{use(NetworkInternalContext).schema.definition.name}</p>;

const Builder = ({ webId, below }: { webId: number; below?: ReactNode }) => {
  const instanceId = useInstanceId(webId);

  return (
    <Suspense fallback="…">
      <NetworkContextProvider
        key={`${instanceId}/main#0`}
        loadKey="main#0"
        webId={webId}
        instanceId={instanceId}
        server={server}
      >
        <SpaceName />
        {below}
      </NetworkContextProvider>
    </Suspense>
  );
};

/** Drawn, and the read it waits for answered. */
const settled = (draw: () => void) =>
  act(async () => {
    draw();
    await new Promise(resolve => setTimeout(resolve, 20));
  });

const open = async (builder: ReactNode) => {
  const mounted = render(null);
  await settled(() => mounted.rerender(builder));

  return mounted;
};

describe('NetworkContextProvider', () => {
  beforeEach(() => {
    query.mockReset();
    addToast.mockReset();
  });

  // The module outlives the builder where its page is left without a load: the second space opened was read as the
  // first one, and edited as it.
  it('reads the documents of the space opened, one opened before it or not', async () => {
    query.mockResolvedValueOnce(documentsOf('Cafe')).mockResolvedValueOnce(documentsOf('Bakery'));

    const cafe = await open(<Builder webId={1} />);
    expect(await screen.findByText('Cafe')).toBeTruthy();
    cafe.unmount();
    await open(<Builder webId={2} />);

    expect(await screen.findByText('Bakery')).toBeTruthy();
    expect(query).toHaveBeenCalledTimes(2);
  });

  // Deleted or taken offline, a space gives no key: the builder said the session had ended, and signing in ended there.
  it('says the space cannot be opened when its key names none, and the session ended when it names one', async () => {
    query.mockRejectedValue(new Error('Authentication required'));

    (await open(<Builder webId={0} />)).unmount();
    const refused = await open(<Builder webId={0} />);
    expect(await screen.findByText('You cannot open this space')).toBeTruthy();
    refused.unmount();

    await open(<Builder webId={1} />);
    expect(await screen.findByText('Your session has ended')).toBeTruthy();
  });

  it('reads a space opened again as it is now', async () => {
    query.mockResolvedValueOnce(documentsOf('Cafe')).mockResolvedValueOnce(documentsOf('Cafe, renamed'));

    (await open(<Builder webId={1} />)).unmount();
    await open(<Builder webId={1} />);

    expect(await screen.findByText('Cafe, renamed')).toBeTruthy();
  });

  it('takes the documents of another space given in its place', async () => {
    query.mockResolvedValueOnce(documentsOf('Cafe')).mockResolvedValueOnce(documentsOf('Bakery'));

    const mounted = await open(<Builder webId={1} />);
    await settled(() => mounted.rerender(<Builder webId={2} />));

    expect(await screen.findByText('Bakery')).toBeTruthy();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('reads them once for a builder, drawn twice by StrictMode and again as it waits', async () => {
    query.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(documentsOf('Cafe')), 5)));

    const mounted = await open(
      <StrictMode>
        <Builder webId={1} />
      </StrictMode>
    );
    expect(await screen.findByText('Cafe')).toBeTruthy();
    await settled(() =>
      mounted.rerender(
        <StrictMode>
          <Builder webId={1} />
        </StrictMode>
      )
    );

    expect(await screen.findByText('Cafe')).toBeTruthy();
    expect(query).toHaveBeenCalledTimes(1);
  });

  // Thrown, it reached nobody: every panel that says a failed read itself stayed loading for good.
  it('answers a read asked silently with why it failed, and throws one that is not', async () => {
    query.mockResolvedValueOnce(documentsOf('Cafe'));
    const network: { query?: BuilderNetworkContextValue<BuilderQueriesMap, BuilderMutationsMap>['query'] } = {};
    const Probe = () => {
      network.query = useBuilderNetwork().query;

      return null;
    };
    await open(<Builder webId={1} below={<Probe />} />);
    const down = new Error('Failed to fetch');
    query.mockRejectedValue(down);

    await expect(network.query?.('SpaceReviews', {}, 'network-only', true)).resolves.toEqual({
      success: false,
      error: down
    });
    await expect(network.query?.('SpaceReviews', {})).rejects.toBe(down);
  });

  it('says why the space could not be read', async () => {
    query.mockRejectedValue(new Error('Failed to fetch'));

    await open(<Builder webId={1} />);

    expect(await screen.findByText('The builder cannot reach Plitzi')).toBeTruthy();
  });

  describe('open on a space the person is removed from', () => {
    const refusedFor = (role: string | null) =>
      new CombinedGraphQLErrors({ errors: [{ message: 'refused', extensions: { code: 'FORBIDDEN', role } }] });

    const openCafe = async () => {
      query.mockResolvedValueOnce(documentsOf('Cafe'));
      const network: { query?: BuilderNetworkContextValue<BuilderQueriesMap, BuilderMutationsMap>['query'] } = {};
      const Probe = () => {
        network.query = useBuilderNetwork().query;

        return null;
      };
      await open(<Builder webId={1} below={<Probe />} />);

      return network;
    };

    // They went on editing what no longer saved, told only by a toast for each edit.
    it('says so as soon as a request is refused for want of any role', async () => {
      const network = await openCafe();
      query.mockRejectedValue(refusedFor(null));

      await settled(() => {
        network.query?.('SpaceReviews', {}).catch(() => undefined);
      });

      expect(screen.getByText('You no longer have access to this space')).toBeTruthy();
      expect(addToast).not.toHaveBeenCalled();
    });

    it('says so when the server closes the subscriptions for it', async () => {
      await openCafe();

      await settled(() => {
        hearAccessRefused('Access Not Authorized');
      });

      expect(screen.getByText('You no longer have access to this space')).toBeTruthy();
    });

    it('stays open for what a role does not allow', async () => {
      const network = await openCafe();
      query.mockRejectedValue(refusedFor('spaceViewer'));

      await settled(() => {
        network.query?.('SpaceReviews', {}).catch(() => undefined);
      });

      expect(screen.getByText('Cafe')).toBeTruthy();
      expect(addToast).toHaveBeenCalled();
    });
  });
});
