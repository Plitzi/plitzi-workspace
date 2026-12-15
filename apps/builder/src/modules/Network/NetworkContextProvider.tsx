import { CombinedGraphQLErrors, gql } from '@apollo/client/core';
import { useApolloClient } from '@apollo/client/react';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, use, useEffect, useMemo, useState } from 'react';

import { pluginParseDefinition } from '@plitzi/sdk-plugins';
import { branchNameOf, isBranchDocumentsKey, WORKING_DOCUMENTS_HEADER } from '@plitzi/sdk-shared/branches';
import { behindText } from '@plitzi/sdk-shared/clients';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { BuilderQueries, BuilderMutations } from '@plitzi/sdk-shared/network/graphql/builder';
import { NetworkContext, NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import { EMPTY_SCHEMA, schemaFromWire } from '@plitzi/sdk-shared/schema';
import { draftUrlAfter } from '@pmodules/Branches/helpers';

import BuilderRefusal, { refusalOf } from './components/BuilderRefusal';
import { onPlatformVersion } from './helpers/platformVersion';
import useSubscriptionsManager from './hooks/useSubscriptionsManager';
import packageSettings from '../../../package.json';

import type { BuilderRefusal as BuilderRefusalReason } from './components/BuilderRefusal';
import type { ApolloClient, FetchPolicy } from '@apollo/client/core';
import type { Server, ComponentDefinition } from '@plitzi/sdk-shared';
import type { DocumentsKey } from '@plitzi/sdk-shared/branches';
import type { BranchDocumentsKey } from '@plitzi/sdk-shared/branches';
import type { BuilderQueriesMap, BuilderMutationsMap, SpaceEventMap } from '@plitzi/sdk-shared/network';
import type { BuilderNetworkContextValue, NetworkInternalContextValue } from '@plitzi/sdk-shared/network/react';
import type { ReactNode } from 'react';

export type NetworkContextProviderProps = {
  children: ReactNode;
  webKey?: string;
  webId: number;
  userKey?: string;
  instanceId: string;
  server: Server;
  environment?: DocumentsKey;
};

const NetworkContextProvider = ({
  children,
  webKey = '',
  webId,
  userKey = '',
  instanceId,
  server,
  environment = 'main'
}: NetworkContextProviderProps) => {
  const client = useApolloClient();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<BuilderRefusalReason | undefined>(undefined);
  const { registerDefinition } = use(ComponentContext);
  const [internalData, setInternalData] = useState({} as NetworkInternalContextValue);

  const query = useCallback(
    async <T extends keyof BuilderQueriesMap>(
      queryKey: T,
      variables?: Record<string, unknown>,
      fetchPolicy: FetchPolicy = 'network-only',
      silentError = false
    ): Promise<{ success: boolean; result?: BuilderQueriesMap[T]; error?: string | Error }> => {
      // Typed as always there, and not for a key that reaches here from outside the compiler — a plugin, the console.
      const document = BuilderQueries[queryKey] as string | undefined;
      if (!document) {
        addToast('Query not found', { appeareance: 'error', autoDismiss: true, placement: 'top-right' });

        throw new Error(`Query ${queryKey} not found`);
      }

      let result: ApolloClient.QueryResult<BuilderQueriesMap[T]>;
      try {
        result = await client.query<BuilderQueriesMap[T]>({
          query: gql(document),
          variables: { environment, ...variables },
          fetchPolicy
        });
      } catch (e) {
        /**
         * The server's own sentence when it answered with one — "the credential was refused", "no such bucket" —
         * because that is what the person can act on. Only a request that never got an answer is a network problem;
         * a GraphQL error is the server speaking, and used to be announced as the network being down.
         */
        const answered = CombinedGraphQLErrors.is(e);
        if (!silentError) {
          const message = answered ? e.errors.map(error => error.message).join(' ') : '';
          addToast(message || `Query ${queryKey} Failed`, {
            appeareance: 'error',
            autoDismiss: true,
            placement: 'top-right'
          });
        }

        if (!answered) {
          addToast('Network Not Available, Please try again', {
            appeareance: 'error',
            autoDismiss: true,
            placement: 'top-right'
          });
        }

        throw e;
      }

      return { success: true, result: result.data };
    },
    [addToast, client, environment]
  );

  const mutate = useCallback(
    async <T extends keyof BuilderMutationsMap>(
      mutationKey: T,
      variables?: Record<string, unknown>,
      silentError = false,
      includeEnvironment = true,
      uploadOptions = {}
    ): Promise<{ success: boolean; result?: BuilderMutationsMap[T]; error?: string | Error }> => {
      // Typed as always there, and not for a key that reaches here from outside the compiler — a plugin, the console.
      const document = BuilderMutations[mutationKey] as string | undefined;
      if (!document) {
        addToast('Mutation not found', { appeareance: 'error', autoDismiss: true, placement: 'top-right' });

        return { success: false, result: undefined, error: 'Mutation Not Found' };
      }

      let result: ApolloClient.MutateResult<BuilderMutationsMap[T]>;
      try {
        result = await client.mutate<BuilderMutationsMap[T]>({
          mutation: gql(document),
          variables: includeEnvironment ? { environment, ...variables } : variables,
          context: {
            // What this builder works on, said with every write — those that name no environment too: on a branch the
            // platform refuses whatever is not the branch's design, so nothing reaches the draft from inside one.
            headers: { [WORKING_DOCUMENTS_HEADER]: environment },
            fetchOptions: {
              customFetch: false,
              ...uploadOptions
            }
          }
        });
      } catch (e: unknown) {
        if (!silentError && (e instanceof Error || e instanceof Error)) {
          addToast(`Mutation ${mutationKey} Failed (${e.message})`, {
            appeareance: 'error',
            autoDismiss: true,
            placement: 'top-right'
          });
        }

        if (e instanceof Error && 'networkError' in e) {
          addToast('Network Not Available, Please try again', {
            appeareance: 'error',
            autoDismiss: true,
            placement: 'top-right'
          });
        }

        return { success: false, result: undefined, error: e as Error };
      }

      if (result.data && (result.data as Record<string, unknown>)[mutationKey] !== undefined) {
        // The client types `data` as the document's result; the map names each mutation's result by its key, the same data.
        return { success: true, result: (result.data as unknown as BuilderMutationsMap)[mutationKey] };
      }

      return { success: true, result: result.data };
    },
    [addToast, client, environment]
  );

  // A branch merged or removed since the address was made has no documents: the builder goes back to the draft, which
  // says why — never the refusal of a space that is not there, when only the branch is gone.
  const leaveBranch = useCallback(
    async (branch: BranchDocumentsKey) => {
      const name = branchNameOf(branch);
      const answer = await query('SpaceBranches', {}, 'network-only', true).catch(() => undefined);
      const merged = answer?.result?.SpaceBranches.branches.find(each => each.name === name)?.merged;
      window.location.assign(
        draftUrlAfter(window.location.href, merged ? { name, how: 'merged', by: merged.by } : { name, how: 'gone' })
      );
    },
    [query]
  );

  const initQuery = useCallback(async () => {
    // Going back to the draft keeps the builder loading until the page leaves: drawn meanwhile, it had no space to draw.
    let leaving = false;
    try {
      const response = await query('Init', { environment }, 'network-only', true);
      if (response.success && response.result) {
        const { Space } = response.result;
        if (!Space && isBranchDocumentsKey(environment)) {
          leaving = true;
          await leaveBranch(environment);

          return;
        }

        if (!Space) {
          setError(refusalOf('Space Not Found'));
          setLoading(false);

          return;
        }

        let plugins: Record<string, ComponentDefinition> = {};
        if (Space.plugins.length > 0) {
          plugins = await pluginParseDefinition(Space.plugins);
          registerDefinition(plugins);
        }

        setInternalData({
          schema: { ...EMPTY_SCHEMA.schema, ...schemaFromWire(Space.schema), definition: Space.definition },
          plugins,
          style: Space.style
        });
      }
    } catch (e: unknown) {
      setError(refusalOf(e));
    } finally {
      if (!leaving) {
        setLoading(false);
      }
    }
  }, [environment, leaveBranch, query, registerDefinition]);

  // Asked again from the refusal (`Try again`): the load as it ran the first time.
  const handleRetry = useCallback(() => {
    setError(undefined);
    setLoading(true);
    void initQuery();
  }, [initQuery]);

  useEffect(() => {
    void initQuery();
    // Once, as the builder opens: the space's definitions are loaded once, and asked again by a person (`handleRetry`).
    // `initQuery` is made again whenever the query client or the environment is, and each would load them twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMessage = useCallback(
    (message: ReactNode, appeareance?: 'info' | 'success' | 'warning' | 'error' | 'default') => {
      addToast(message, { appeareance, autoDismiss: true, placement: 'top-right' });
    },
    [addToast]
  );

  // What the platform says of this builder: behind it, a toast once that a reload brings the current one; older than it
  // takes, the builder stops here — no request of it would be answered.
  useEffect(
    () =>
      onPlatformVersion(heard => {
        if (heard.kind === 'outdated') {
          setError(refusalOf({ statusCode: 426, message: heard.message }));

          return;
        }

        addToast(behindText('builder', packageSettings.version, heard.current), {
          appeareance: 'info',
          autoDismiss: false,
          placement: 'top-right'
        });
      }),
    [addToast]
  );

  const subscriptionManager = useSubscriptionsManager({ client, environment, onMessage: handleMessage });

  const networkValue = useMemo<BuilderNetworkContextValue<BuilderQueriesMap, BuilderMutationsMap, SpaceEventMap>>(
    () => ({
      mutate,
      query,
      subscriptionManager,
      webKey,
      instanceId,
      server,
      userKey,
      webId,
      environment
    }),
    [mutate, query, subscriptionManager, webKey, instanceId, server, userKey, webId, environment]
  );

  if (error) {
    return <BuilderRefusal refusal={error} onRetry={handleRetry} />;
  }

  if (loading) {
    return null;
  }

  return (
    <NetworkContext value={networkValue}>
      <NetworkInternalContext value={internalData}>{children}</NetworkInternalContext>
    </NetworkContext>
  );
};

export default NetworkContextProvider;
