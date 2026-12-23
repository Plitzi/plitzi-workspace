import { useApolloClient } from '@apollo/client/react';
import { useEffect, useState } from 'react';

import type { ApolloClient } from '@apollo/client/core';
import type { Client } from 'graphql-ws';

/** How long a connection is down before it is said: one cut and back at once is nobody's business. */
export const CUT_SAID_MS = 4000;

/** Whether this builder hears the space: false once its live stream has been down, or the browser offline, a moment. */
const useConnected = (): boolean => {
  const client: ApolloClient & { subscriptionClient?: Client } = useApolloClient();
  const [connected, setConnected] = useState(true);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cut = () => {
      timer ??= setTimeout(() => setConnected(false), CUT_SAID_MS);
    };
    const back = () => {
      clearTimeout(timer);
      timer = undefined;
      setConnected(true);
    };
    const stops = [client.subscriptionClient?.on('closed', cut), client.subscriptionClient?.on('connected', back)];
    window.addEventListener('offline', cut);

    return () => {
      clearTimeout(timer);
      stops.forEach(stop => stop?.());
      window.removeEventListener('offline', cut);
    };
  }, [client]);

  return connected;
};

export default useConnected;
