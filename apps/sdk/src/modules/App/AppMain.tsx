import clsx from 'clsx';
import { use, useEffect, useMemo, useState } from 'react';

import { AnalyticsReporter } from '@modules/Analytics';
import NavigationProvider from '@modules/Navigation/NavigationProvider';
import NetworkContextProvider from '@modules/Network/NetworkContextProvider';
import PluginsContextProvider from '@modules/Plugins/PluginsContextProvider';
import SchemaContextProvider from '@modules/Schema/SchemaContextProvider';
import Sdk from '@modules/Sdk';
import { StoreContext } from '@plitzi/nexus/react';
import { AuthContextProvider } from '@plitzi/sdk-auth';
import { DevToolsContainer } from '@plitzi/sdk-dev-tools';
import { GlobalSources } from '@plitzi/sdk-elements/dataSource';
import { EventBridgeContextProvider } from '@plitzi/sdk-event-bridge';
import { InteractionsSourcesProvider } from '@plitzi/sdk-interactions';
import { useStableValue } from '@plitzi/sdk-shared/hooks';
import { DEFAULT_RENDER_SETTINGS, useSdkStoreSync } from '@plitzi/sdk-shared/store';
import { SdkStyleContextProvider } from '@plitzi/sdk-style';

import { SDK_DEVTOOLS_STYLE_URL, SDK_ICONS_URL, SDK_STYLE_URL } from './sdkAssets';

import type { StoreApi } from '@plitzi/nexus';
import type { EventBridgeContextValue } from '@plitzi/sdk-event-bridge';
import type {
  BadgeLinks,
  HostActions,
  AnalyticsConfig,
  Environment,
  Server,
  RenderMode,
  RuntimeStateInstance,
  OfflineDataRaw,
  SdkState
} from '@plitzi/sdk-shared';
import type { VisitorFacts } from '@plitzi/sdk-shared/audiences';
import type { ExperimentAssignments } from '@plitzi/sdk-shared/experiments';
import type { RolloutBuckets } from '@plitzi/sdk-shared/flags';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';

export type AppMainProps = {
  revision?: number;
  webKey?: string;
  webId: number;
  environment?: Environment;
  currentPageId?: string;
  server: Server;
  isHydrating?: boolean;
  offlineMode?: boolean;
  offlineData?: OfflineDataRaw;
  offlineDataType?: 'json' | 'yaml';
  instanceId?: string;
  renderMode?: RenderMode;
  sdkStylePath?: string;
  sdkDevToolsStylePath?: string;
  sdkIconsStylePath?: string;
  previewMode?: boolean;
  debugMode?: boolean;
  /** Set by the server that metered this render: the account behind this space is over its quota. */
  overQuota?: boolean;
  /** The space's maintenance this visitor is held to — see `PlitziSdkProps`. */
  maintenance?: { since: string; until?: string; message?: string };
  /** The space's unavailable page drawn in the page's place, and why — see `PlitziSdkProps`. */
  unavailable?: UnavailableFacts;
  /** Set by the server that metered this render: the space has nearly spent its allowance. */
  quotaNear?: boolean;
  /** Set by the server that metered this render: the deployment's badge, on a plan that does not remove it. */
  badge?: BadgeLinks;
  analytics?: AnalyticsConfig;
  state?: Record<string, unknown>;
  /** The flags this embedding decides — see `PlitziSdkProps`. */
  flags?: Record<string, boolean>;
  /** The flags the rendering server decides — see `PlitziSdkProps`. */
  serverFlags?: Record<string, boolean>;
  /** The flags a tester forced, already settled against whether this page may debug. */
  forcedFlags?: Record<string, boolean>;
  /** The variants the rendering server drew — see `PlitziSdkProps`. */
  serverExperiments?: ExperimentAssignments;
  /** The visitor's places in the gradual rollouts the rendering server answered — see `PlitziSdkProps`. */
  serverRollout?: RolloutBuckets;
  /** What the space's audiences read of the visitor, as the rendering server read it — see `PlitziSdkProps`. */
  serverVisitor?: VisitorFacts;
  /** The instant the rendering server drew the page at — see `PlitziSdkProps`. */
  renderedAt?: number;
  /** The variants a tester forced, already settled against whether this page may debug. */
  forcedExperiments?: ExperimentAssignments;
  /** The experiments the rendering server drew for this visitor — see `PlitziSdkProps`. */
  drawnExperiments?: string[];
  /** The rendering server previews a run of agents: the dev tools' Run tab asks it for the run. */
  runStatus?: boolean;
  /** The state bridge alone, for a test runner — see `PlitziSdkProps`. */
  inspector?: boolean;
  /** What the embedding application hands this space — see `PlitziSdkProps`. */
  hostData?: Record<string, unknown>;
  /** What it is willing to be asked to do — see `PlitziSdkProps`. */
  hostActions?: HostActions;
  onInitStateManager?: (instance: RuntimeStateInstance) => void;
  onInitEventBridge?: (instance: EventBridgeContextValue) => void;
};

const AppMain = ({
  // Space
  revision,
  webKey = '',
  webId,
  environment = 'main',
  currentPageId,
  // Server
  server,
  isHydrating = false,
  offlineMode = false,
  offlineData,
  offlineDataType = 'json',
  // Extra
  instanceId,
  renderMode = DEFAULT_RENDER_SETTINGS.renderMode,
  sdkStylePath = SDK_STYLE_URL,
  sdkDevToolsStylePath,
  sdkIconsStylePath = SDK_ICONS_URL,
  previewMode = true,
  debugMode = false,
  overQuota = false,
  maintenance,
  unavailable,
  quotaNear = false,
  badge,
  runStatus = false,
  inspector = false,
  analytics,
  onInitEventBridge,
  hostData,
  hostActions,
  flags,
  serverFlags,
  forcedFlags,
  serverExperiments,
  forcedExperiments,
  drawnExperiments,
  serverRollout,
  serverVisitor,
  renderedAt,
  onInitStateManager,
  ...sdkProps
}: AppMainProps) => {
  const store = use(StoreContext) as StoreApi<SdkState> | undefined;

  /**
   * Whether React is done reconciling the server's markup. False for exactly one pass, then true for ever.
   *
   * `isHydrating` says this render CAME from SSR; it never changes, and everything that must wait for the hydration
   * to be over was reading it as though it did. Anything whose value the server could not have produced — state a
   * browser kept from last visit, above all — has to hold off until this flips, because a mismatch costs the whole
   * subtree it happened in rather than the one node (see `runtimeStatePersist`).
   *
   * A passive effect, not a layout one: layout effects run inside the commit that is still hydrating.
   */
  const [hydrated, setHydrated] = useState(!isHydrating);
  useEffect(() => setHydrated(true), []);

  const untitledPages = useStableValue(server.untitledPages);
  // The surface this render happens on, published once for the whole tree. Every provider below used to take these as
  // props — five flags threaded through nine components — and they are read from the store instead.
  useSdkStoreSync(
    [
      'render.previewMode',
      'render.debugMode',
      'render.renderMode',
      'render.environment',
      'render.isHydrating',
      'render.hydrated',
      'render.overQuota',
      'render.maintenance',
      'render.quotaNear',
      'render.badge',
      'render.untitledPages'
    ],
    [
      previewMode,
      debugMode,
      renderMode,
      environment,
      isHydrating,
      hydrated,
      overQuota,
      maintenance,
      quotaNear,
      badge,
      untitledPages
    ]
  );
  // As the server drew the page — once: the browser says it after, a provider back or a server it cannot reach.
  useSdkStoreSync(['render.unavailable'], [unavailable ?? false], { mode: 'mount' });

  /**
   * What the application around this space handed it, kept CURRENT rather than captured once.
   *
   * Unlike the initial `state` prop — which the space owns from then on — this is the host's, and it changes while
   * the space is on screen: a list that just refreshed, a different screen now open. Syncing it is what makes a
   * shell authored as a space possible at all.
   */
  useSdkStoreSync(['runtime.host'], [hostData]);

  /**
   * The layers above the space that decide its flags, each under a path of its own: the dev tools write `qa` while the
   * page is open, and a host re-rendering with new `flags` must not take a tester's choice away with it. Content-stable,
   * because a host passing an inline object would otherwise re-resolve every flag on each of its renders.
   */
  useSdkStoreSync(
    ['flags.overrides.server', 'flags.overrides.sdk', 'flags.overrides.qa', 'flags.rollout'],
    [useStableValue(serverFlags), useStableValue(flags), forcedFlags, useStableValue(serverRollout)]
  );

  // What the server drew the page with: `GlobalSources` draws only the experiments it does not name. What a tester
  // forced goes over it, and the dev tools' Experiments tab writes it while the page is open.
  useSdkStoreSync(
    ['experiments.server', 'experiments.qa', 'experiments.drawn'],
    [useStableValue(serverExperiments), forcedExperiments, useStableValue(drawnExperiments)]
  );
  // What the space's audiences read of the visitor, as the server read it; absent, the page reads it itself.
  useSdkStoreSync(['visitor'], [useStableValue(serverVisitor)]);
  // The instant the server drew the page at; absent, what shows by the time reads the browser's clock.
  const clock = useMemo(() => (renderedAt === undefined ? undefined : { at: renderedAt }), [renderedAt]);
  useSdkStoreSync(['clock'], [clock]);

  // Expose the imperative runtime-state handle to the host (consumed by `getStateManager()`). A nexus base-path view
  // binds every read/write to `runtime.state`, so call sites concatenate nothing and the updater form type-checks.
  const runtimeState = useMemo(() => store?.withBase('runtime.state'), [store]);
  const stateManager = useMemo<RuntimeStateInstance>(
    () => ({
      get state() {
        return runtimeState?.getState() ?? {};
      },
      setState: value => runtimeState?.setState(undefined, value),
      setStateByKey: (key, value) => runtimeState?.setState(key, value),
      clearState: () => runtimeState?.setState(undefined, {}),
      subscribe: listener => {
        if (!runtimeState) {
          return () => undefined;
        }

        return runtimeState.subscribe(() => listener(runtimeState.getState() ?? {}));
      }
    }),
    [runtimeState]
  );

  useEffect(() => {
    onInitStateManager?.(stateManager);
  }, [onInitStateManager, stateManager]);

  return (
    <NetworkContextProvider
      webKey={webKey}
      webId={webId}
      instanceId={instanceId}
      server={server}
      offlineMode={offlineMode}
      offlineData={offlineData}
      offlineDataType={offlineDataType}
      revision={revision}
    >
      <SchemaContextProvider>
        <PluginsContextProvider sdkStylePath={sdkStylePath} sdkIconsPath={sdkIconsStylePath}>
          <SdkStyleContextProvider>
            <EventBridgeContextProvider onInit={onInitEventBridge} debugMode={debugMode}>
              <AuthContextProvider server={server}>
                <NavigationProvider currentPageId={currentPageId}>
                  <AnalyticsReporter analytics={analytics} />
                  <GlobalSources>
                    <InteractionsSourcesProvider hostActions={hostActions}>
                      <DevToolsContainer
                        enabled={debugMode}
                        instanceId={instanceId}
                        devToolsStyleLink={sdkDevToolsStylePath || SDK_DEVTOOLS_STYLE_URL}
                        devToolsIconsLink={sdkIconsStylePath}
                        renderMode="shadow"
                        scroll="document"
                        qa
                        run={runStatus}
                        inspector={inspector}
                        innerClassName={clsx({ flex: renderMode === 'iframe' })}
                      >
                        <Sdk sdkStylePath={sdkStylePath} server={server} {...sdkProps} />
                      </DevToolsContainer>
                    </InteractionsSourcesProvider>
                  </GlobalSources>
                </NavigationProvider>
              </AuthContextProvider>
            </EventBridgeContextProvider>
          </SdkStyleContextProvider>
        </PluginsContextProvider>
      </SchemaContextProvider>
    </NetworkContextProvider>
  );
};

export default AppMain;
