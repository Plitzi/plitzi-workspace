import { CombinedGraphQLErrors, gql } from '@apollo/client/core';
import { useApolloClient } from '@apollo/client/react';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, use, useEffect, useId, useMemo, useState } from 'react';

import { pluginParseDefinition } from '@plitzi/sdk-plugins';
import { variablesAt, workingPlaceHeaders } from '@plitzi/sdk-shared/branches';
import { behindText } from '@plitzi/sdk-shared/clients';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { BuilderQueries, BuilderMutations } from '@plitzi/sdk-shared/network/graphql/builder';
import { NetworkContext, NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import { EMPTY_SCHEMA, schemaFromWire } from '@plitzi/sdk-shared/schema';
import { draftUrlAfter } from '@pmodules/Branches/helpers';

import BuilderRefusal, { ACCESS_REMOVED, refusalOf } from './components/BuilderRefusal';
import { isAccessLost, onAccessLost } from './helpers/accessLost';
import { onPlatformVersion } from './helpers/platformVersion';
import useSubscriptionsManager from './hooks/useSubscriptionsManager';
import packageSettings from '../../../package.json';

import type { BuilderRefusal as BuilderRefusalReason } from './components/BuilderRefusal';
import type { ApolloClient, FetchPolicy } from '@apollo/client/core';
import type { Server, ComponentDefinition } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';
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
  /** Where the builder works: an environment and, apart, a branch of it. The draft when none is given. */
  place?: WorkingPlace;
  /**
   * What this drawing of the builder is read under — the place and how many times it was drawn: its documents are
   * read once for it, and the read suspends, so a move between places keeps what is shown until the next is read.
   */
  loadKey?: string;
};

/** What reading a place gives: its documents, a branch gone since the address was made, or a refusal to say. */
type InitOutcome =
  | { kind: 'ready'; data: NetworkInternalContextValue }
  | { kind: 'gone'; branch: string }
  | { kind: 'refused'; error: BuilderRefusalReason };

/**
 * Each drawing's read, kept by its key: `use` reads it again on every render while it is pending — the same one, never
 * a second request. Only the latest few are kept: a key is never read again once its drawing is gone. The key names the
 * builder too (`instanceId`): this module outlives it where its page is left without a load, and the next space opened
 * there was given the documents of the one before.
 */
const loads = new Map<string, Promise<InitOutcome>>();
const KEPT_LOADS = 4;

const loadOnce = (key: string, read: () => Promise<InitOutcome>): Promise<InitOutcome> => {
  const known = loads.get(key);
  if (known) {
    return known;
  }

  const load = read();
  loads.set(key, load);
  for (const old of [...loads.keys()].slice(0, Math.max(0, loads.size - KEPT_LOADS))) {
    loads.delete(old);
  }

  return load;
};

/** The draft: where a builder opened with no place works. */
const DRAFT_PLACE: WorkingPlace = { environment: 'main' };

const NetworkContextProvider = ({
  children,
  webKey = '',
  webId,
  userKey = '',
  instanceId,
  server,
  place = DRAFT_PLACE,
  loadKey
}: NetworkContextProviderProps) => {
  const client = useApolloClient();
  const { addToast } = useToast();
  // Refused by the platform's version after the load: said as a refusal of its own, over what was read.
  const [error, setError] = useState<BuilderRefusalReason | undefined>(undefined);
  // Asked again from a refusal: read once more, under a key of its own.
  const [retries, setRetries] = useState(0);
  const own = useId();
  const { registerDefinition } = use(ComponentContext);

  // A space deleted or taken offline says so itself; a person with no role in it any more is told that.
  const stopIfAccessLost = useCallback((e: unknown): boolean => {
    if (!isAccessLost(e)) {
      return false;
    }

    const said = refusalOf(e);
    const notServed =
      CombinedGraphQLErrors.is(e) && e.errors.some(each => each.extensions?.code === 'SPACE_NOT_SERVED');
    setError(notServed ? said : ACCESS_REMOVED);

    return true;
  }, []);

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
          variables: variablesAt(place, variables),
          fetchPolicy
        });
      } catch (e) {
        /**
         * The server's own sentence when it answered with one — "the credential was refused", "no such bucket" —
         * because that is what the person can act on. Only a request that never got an answer is a network problem;
         * a GraphQL error is the server speaking, and used to be announced as the network being down.
         */
        // The first read's refusal is the page's own answer (`refusalOf`): only a space already open can be lost.
        const lost = queryKey !== 'Init' && stopIfAccessLost(e);
        if (!silentError && !lost) {
          const said = CombinedGraphQLErrors.is(e) ? e.errors.map(error => error.message).join(' ') : '';
          addToast(said || 'The network is not available. Please try again', {
            appeareance: 'error',
            autoDismiss: true,
            placement: 'top-right'
          });
        }

        // Asked silently, the caller says it itself, and reads it off the answer — as `mutate`'s is: thrown, it went to
        // nobody, and the panel that asked stayed loading for good.
        if (silentError) {
          return { success: false, error: e instanceof Error ? e : String(e) };
        }

        throw e;
      }

      return { success: true, result: result.data };
    },
    [addToast, client, place, stopIfAccessLost]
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

        return { success: false, result: undefined, error: 'Mutation not found' };
      }

      let result: ApolloClient.MutateResult<BuilderMutationsMap[T]>;
      try {
        result = await client.mutate<BuilderMutationsMap[T]>({
          mutation: gql(document),
          variables: includeEnvironment ? variablesAt(place, variables) : variables,
          context: {
            // Where this builder works, said with every write — those that name no place too: on a branch the platform
            // refuses whatever is not the branch's design, so nothing reaches the draft from inside one.
            headers: workingPlaceHeaders(place),
            fetchOptions: {
              customFetch: false,
              ...uploadOptions
            }
          }
        });
      } catch (e: unknown) {
        const lost = stopIfAccessLost(e);
        if (!silentError && !lost) {
          // The server's own words name what is refused and what to do; the call's name is for whoever debugs it.
          console.warn(`${mutationKey} failed`, e);
          const said = CombinedGraphQLErrors.is(e)
            ? e.message
            : 'It was not saved: Plitzi did not answer. Try it again.';
          addToast(said, { appeareance: 'error', autoDismiss: true, placement: 'top-right' });
        }

        return { success: false, result: undefined, error: e as Error };
      }

      if (result.data && (result.data as Record<string, unknown>)[mutationKey] !== undefined) {
        // The client types `data` as the document's result; the map names each mutation's result by its key, the same data.
        return { success: true, result: (result.data as unknown as BuilderMutationsMap)[mutationKey] };
      }

      return { success: true, result: result.data };
    },
    [addToast, client, place, stopIfAccessLost]
  );

  // A branch merged or removed since the address was made has no documents: the builder goes back to the draft, which
  // says why — never the refusal of a space that is not there, when only the branch is gone.
  const leaveBranch = useCallback(
    async (name: string) => {
      const answer = await query('SpaceBranches', {}, 'network-only', true);
      const merged = answer.result?.SpaceBranches.branches.find(each => each.name === name)?.merged;
      window.location.assign(
        draftUrlAfter(window.location.href, merged ? { name, how: 'merged', by: merged.by } : { name, how: 'gone' })
      );
    },
    [query]
  );

  // The place's documents, read once for this drawing: a branch gone since the address was made goes back to the draft,
  // which says why — never the refusal of a space that is not there, when only the branch is gone.
  const outcome = use(
    loadOnce(`${instanceId}/${loadKey ?? own}#${String(retries)}`, async (): Promise<InitOutcome> => {
      try {
        const response = await query('Init', {}, 'network-only', true);
        if (!response.success) {
          const error = refusalOf(response.error);

          // Opened with a key that names no space — the page asked for one and was refused: signing in again, which a
          // refused key reads as, would end here for ever.
          return {
            kind: 'refused',
            error: error.kind === 'signedOut' && !webId ? refusalOf('Space not found') : error
          };
        }

        const space = response.result?.Space;
        if (!space) {
          return place.branch !== undefined
            ? { kind: 'gone', branch: place.branch }
            : { kind: 'refused', error: refusalOf('Space not found') };
        }

        let plugins: Record<string, ComponentDefinition> = {};
        if (space.plugins.length > 0) {
          plugins = await pluginParseDefinition(space.plugins);
          registerDefinition(plugins);
        }

        return {
          kind: 'ready',
          data: {
            schema: { ...EMPTY_SCHEMA.schema, ...schemaFromWire(space.schema), definition: space.definition },
            plugins,
            style: space.style
          }
        };
      } catch (e: unknown) {
        return { kind: 'refused', error: refusalOf(e) };
      }
    })
  );

  useEffect(() => {
    if (outcome.kind === 'gone') {
      void leaveBranch(outcome.branch);
    }
  }, [leaveBranch, outcome]);

  // Asked again from the refusal (`Try again`): read once more.
  const handleRetry = useCallback(() => {
    setError(undefined);
    setRetries(count => count + 1);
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

  // The subscriptions closed because the person may not see the space: said here, whether they were editing or not.
  useEffect(
    () =>
      onAccessLost(() => {
        setError(ACCESS_REMOVED);
      }),
    []
  );

  const subscriptionManager = useSubscriptionsManager({ client, place, onMessage: handleMessage });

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
      place
    }),
    [mutate, query, subscriptionManager, webKey, instanceId, server, userKey, webId, place]
  );

  const refusal = error ?? (outcome.kind === 'refused' ? outcome.error : undefined);
  if (refusal) {
    return <BuilderRefusal refusal={refusal} onRetry={handleRetry} />;
  }

  // Going back to the draft from a branch gone: nothing drawn meanwhile, it has no space to draw.
  if (outcome.kind !== 'ready') {
    return null;
  }

  return (
    <NetworkContext value={networkValue}>
      <NetworkInternalContext value={outcome.data}>{children}</NetworkInternalContext>
    </NetworkContext>
  );
};

export default NetworkContextProvider;
