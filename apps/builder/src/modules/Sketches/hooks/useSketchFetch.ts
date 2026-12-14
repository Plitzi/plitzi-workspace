import { useCallback } from 'react';

import { platformFetch } from '@pmodules/Network/helpers/platformVersion';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { SketchFetch } from '../helpers/api';

/**
 * How the sketches' requests reach the platform: under the space's `/sketches`, with the builder's token and its
 * instance — the channel does not tell this builder again of what it wrote.
 */
const useSketchFetch = (): SketchFetch => {
  const { server, userKey, webId, instanceId } = useBuilderNetwork();

  return useCallback(
    (path, init) =>
      platformFetch(`${server.apiServer}/spaces/${String(webId)}/sketches${path}`, {
        method: init?.method ?? 'GET',
        credentials: 'include',
        headers: {
          'plitzi-access-token': userKey,
          'plitzi-instance-id': instanceId,
          ...(init?.body === undefined ? {} : { 'content-type': 'application/json' })
        },
        ...(init?.body === undefined ? {} : { body: JSON.stringify(init.body) })
      }),
    [instanceId, server.apiServer, userKey, webId]
  );
};

export default useSketchFetch;
