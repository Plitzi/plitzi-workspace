import { startTransition, useCallback, useEffect, useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

// This one it is important due that there its a circular import, so we need to import ComponentProvider in a specific order

import sdkComponents from '@modules/Element';
import Sdk from '@modules/Sdk';
import {
  elementChildren,
  withElement,
  useElement,
  useElementVisible,
  usePluginTrigger,
  useRscData,
  JsxManager,
  PluginManager,
  PluginRemote,
  ReplicaProvider,
  RootElement,
  useChannel,
  useJob
} from '@plitzi/sdk-elements';
import {
  createShaderProgram,
  ShaderError,
  useAnimationFrame,
  useCanvas2d,
  useReducedMotion,
  useWebGL,
  useWebGL2
} from '@plitzi/sdk-elements/canvas';
import { ComponentProvider } from '@plitzi/sdk-elements/Component';
import { PluginSource, useFlag } from '@plitzi/sdk-elements/dataSource';
import { reviewTokenOf } from '@plitzi/sdk-shared/comments';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { disableReactDevTools } from '@plitzi/sdk-shared/helpers';
import { usePlitzi, PlitziProvider } from '@plitzi/sdk-shared/hooks';
import { PluginsContext } from '@plitzi/sdk-shared/plugins/react';
import { isCompareMode } from '@plitzi/sdk-shared/reviews';
import { startMarkupPolicies } from '@plitzi/sdk-shared/security';
import { useRscRefresh, usePluginRoute } from '@plitzi/sdk-shared/server';
import { useSdkStore, recordRenderActionRuns, DEFAULT_RENDER_SETTINGS } from '@plitzi/sdk-shared/store';
import { useDisplayMode, useElementSize } from '@plitzi/sdk-shared/style/react';

import App from './App';
import { getEnvironmentServer } from './config';
import useServerAction from './modules/Actions/useServerAction';
import { track } from './modules/Analytics';
import { deferredPlugin } from './modules/Sdk/deferredPlugins';
import { createHotPlugins } from './modules/Sdk/hotPlugins';
import { keepOfflineFallback } from './modules/Sdk/offlineFallback';
import useNotify from './modules/Space/useNotify';

// SDK Style
import './assets/plitzi-sdk.scss';
if (import.meta.env.PROD) {
  void import('./assets/plitzi-sdk-devtools.scss');
}

import type { ServerActionOptions, ServerActionResult } from './modules/Actions/useServerAction';
import type { DeferredPlugin, PluginComponent } from './modules/Sdk/deferredPlugins';
import type { Notify } from './modules/Space/useNotify';
import type { ElementContextValue, ElementChild, PluginTriggerPayload, ChannelHandle } from '@plitzi/sdk-elements';
import type { CanvasHandle, CanvasOptions, CanvasSize, Frame } from '@plitzi/sdk-elements/canvas';
import type { EventBridgeContextValue } from '@plitzi/sdk-event-bridge';
import type {
  BadgeLinks,
  ActionRunSummary,
  AnalyticsConfig,
  Element,
  Schema,
  Style,
  ComponentPluginFC,
  ComponentPlugin,
  InteractionCallback,
  InteractionCallbackParamValues,
  Environment,
  HostActions,
  OfflineDataRaw,
  RenderMode,
  Server,
  RuntimeStateInstance,
  Theme,
  ColorScheme,
  RealtimeMessage
} from '@plitzi/sdk-shared';
import type { VisitorFacts } from '@plitzi/sdk-shared/audiences';
import type { PluginDeclaration, NotificationOptions } from '@plitzi/sdk-shared/authoring';
import type { ConsentDecision } from '@plitzi/sdk-shared/consent';
import type { ExperimentAssignments } from '@plitzi/sdk-shared/experiments';
import type { RolloutBuckets } from '@plitzi/sdk-shared/flags';
import type { PlitziContextValue } from '@plitzi/sdk-shared/hooks';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';
import type { RealtimeMember } from '@plitzi/sdk-shared/realtime';
import type { ThemeScope } from '@plitzi/sdk-shared/theme/react';
import type { ReactNode } from 'react';
import type { Root } from 'react-dom/client';

let stateManager: RuntimeStateInstance;
let eventBridge: EventBridgeContextValue;

/**
 * Fills in the reporting channel for a page that renders entirely in the browser.
 *
 * A server-rendered page is handed its `analytics` config in the bootstrap, because the server that rendered
 * it is the one that knows where its collector lives. A client-side render has no such moment — but it does
 * have the two things the config is made of: the space's public token, and the API it already talks to.
 *
 * Only for a real page: an offline render (an exported widget, an embed carrying its own data) has no backend
 * to report to and must not acquire one by default. And nothing is derived when the host passed a config of
 * its own — a deployment that says where to report is not overridden by a guess.
 */

/**
 * The page the server sent, hydrated as a transition: React does the work in slices and gives the main thread back
 * between them, instead of one task as long as the whole tree — a phone spent half a second and more unable to answer a
 * tap while a large page hydrated (the long tasks Lighthouse sums as Total Blocking Time).
 *
 * What makes it safe is the interactions manager keeping a trigger fired at an element whose flows are not wired yet:
 * a transition's effects run a while after its commit, and a tap in between was lost (`InteractionsManager.park`).
 */
const hydrateAsTransition = (container: HTMLElement, element: ReactNode): Root => {
  let root: Root | undefined;
  // `startTransition` runs its callback before it returns: the root is there once it does.
  startTransition(() => {
    root = hydrateRoot(container, element);
  });
  if (!root) {
    throw new Error('hydrateRoot did not run inside startTransition');
  }

  return root;
};

const withDerivedAnalytics = (params: PlitziSdkProps): PlitziSdkProps => {
  if (params.analytics || params.offlineMode || !params.webKey) {
    return params;
  }

  const { apiServer } = getEnvironmentServer(params.server);
  if (!apiServer) {
    return params;
  }

  return {
    ...params,
    analytics: { endpoint: `${apiServer.replace(/\/+$/, '')}/v1/collect`, key: params.webKey }
  };
};

/** Whether the documents hold anything the server draws, which a space swapped in the browser would show without. */
const drawsOnServer = (documents: OfflineDataRaw | undefined): boolean =>
  Object.values(documents?.schema.flat ?? {}).some(element => element.definition.runtime === 'server');

/**
 * A registered plugin is a COMPONENT, not a decorated one.
 *
 * `ComponentPluginFC` and not `ComponentPlugin`, because the metadata the latter carries — `type`, `assets`,
 * `origin`, `content` — is stamped on by `App` when it reads these, from the very keys given here. Asking a
 * caller for it made the parameter impossible to satisfy without a cast: everybody registering a component of
 * their own has a React component and nothing else, which is also exactly what `<Sdk.Plugin component>` declares.
 */
type RenderPluginBase = {
  props?: Record<string, unknown>;
  clientOnly?: boolean;
};

export type RenderPlugins = Record<
  string,
  | (RenderPluginBase & {
      /**
       * A plugin's props ARE the hosting element's attributes, which this package cannot know — so the parameter is
       * left open. Narrowed to `ComponentPluginFC` with its default `unknown`, it refuses every component anybody
       * actually writes: a component declaring `{ label?: string }` has nothing in common with the runtime-supplied
       * props alone, and TypeScript reads that as a mistake rather than as the intended widening.
       */
      component: PluginComponent;
    })
  /** One the page draws none of — see `deferredPlugin`. */
  | (RenderPluginBase & DeferredPlugin)
>;

export type RenderOptions = {
  /**
   * Development: the page's plugins can be swapped while it runs (`replacePlugin` on what `render` returns) — what a
   * server rebuilding a plugin hands an open page, so an edit shows without loading the page again.
   */
  hotPlugins?: boolean;
};

export function render(
  widgetContainer: string,
  params = {} as PlitziSdkProps,
  renderPlugins: RenderPlugins = {},
  debugMode = false,
  ssrMode = false,
  { hotPlugins = false }: RenderOptions = {}
) {
  const registered = Object.fromEntries(
    Object.entries(renderPlugins).map(([key, plugin]) => {
      if ('component' in plugin) {
        return [key, plugin];
      }

      const { load, css, declaration, ...rest } = plugin;

      return [key, { ...rest, component: deferredPlugin(key, { load, css, declaration }) }];
    })
  );
  const hot = hotPlugins ? createHotPlugins(registered) : undefined;
  const plugins = hot?.plugins ?? registered;
  /**
   * The runs the SERVER did while building this page, kept out of what the tree is rendered with.
   *
   * They are a record, not a prop: nothing on the page reads them, and they reach the dev-tools through the same
   * log every client-side run goes into. A server sends them only to a page it authorized for debugging.
   */
  const { actionRuns, ...renderParams } = withDerivedAnalytics(params);
  const rootDOM = typeof document !== 'undefined' ? document.getElementById(widgetContainer) : undefined;
  /**
   * Two ways to authorize the dev tools, and the params win.
   *
   * The positional argument is what the server-rendered bootstrap passes, because at that point the page's own
   * data is one interpolated blob it cannot add a key to. Everybody else writes `debugMode` beside the rest of
   * the options — it is on `PlitziSdkProps`, `<PlitziSdk debugMode />` honours it, and a `render()` that quietly
   * dropped it would be the same option meaning two different things depending on which door you came through.
   */
  const debugAuthorized = renderParams.debugMode ?? debugMode;
  if (debugAuthorized && actionRuns?.length) {
    recordRenderActionRuns(actionRuns);
  }

  /** The space the page draws, and how the mounted page is handed another (`replaceSpace`). */
  let drawn = renderParams.offlineData;
  let swapSpace: ((documents: OfflineDataRaw) => void) | undefined;

  const Widget = ({ isHydrating = false }: { isHydrating?: boolean }) => {
    const [offlineData, setOfflineData] = useState(renderParams.offlineData);
    useEffect(() => {
      swapSpace = setOfflineData;

      return () => {
        swapSpace = undefined;
      };
    }, []);

    // A plugin the server did not render has no markup in the document being hydrated, so mounting it on the first
    // pass is a mismatch — and React answers a mismatch by discarding the whole tree it happened in, not just the
    // offending node. Holding it back for one commit costs a frame and keeps the rest of the page hydrated.
    const [hydrated, setHydrated] = useState(!isHydrating);
    useEffect(() => setHydrated(true), []);

    const pluginKeys = Object.keys(plugins).filter(key => hydrated || !plugins[key].clientOnly);
    if (process.env.NODE_ENV === 'production' && !debugAuthorized) {
      disableReactDevTools();
    }

    const handleInitStateManager = useCallback((instance: RuntimeStateInstance) => {
      stateManager = instance;
    }, []);

    const handleInitEventBridge = useCallback((instance: EventBridgeContextValue) => {
      eventBridge = instance;
    }, []);

    return (
      <App
        {...renderParams}
        offlineData={offlineData}
        debugMode={debugAuthorized}
        isHydrating={isHydrating}
        onInitStateManager={handleInitStateManager}
        onInitEventBridge={handleInitEventBridge}
      >
        {pluginKeys
          .filter(pluginType => !!(plugins[pluginType].component as ComponentPlugin | undefined))
          .map(pluginType => (
            <Sdk.Plugin
              key={pluginType}
              renderType={pluginType}
              component={plugins[pluginType].component}
              {...plugins[pluginType].props}
            />
          ))}
      </App>
    );
  };

  if (!rootDOM) {
    return undefined;
  }

  // Before the stores are first written and before anything writes markup: both depend on the page's policy.
  startMarkupPolicies(renderParams.server?.scriptPolicy);
  const root = ssrMode ? hydrateAsTransition(rootDOM, <Widget isHydrating />) : createRoot(rootDOM);
  if (!ssrMode) {
    root.render(<Widget />);
  }

  // A page the server drew keeps the space's maintenance page for when that server cannot be reached — only there, and
  // never where the server says the space has none (`offlineFallback`).
  if (ssrMode && !renderParams.previewMode) {
    keepOfflineFallback(renderParams.offlineFallback === true).catch((error: unknown) => {
      console.warn('[Plitzi] The maintenance page was not kept for when the server cannot be reached:', error);
    });
  }

  // A page the server drew, opened with a review link (`?plitzi-review=<token>`): the review overlay over it, a chunk
  // of its own that no other page loads.
  const reviewToken = ssrMode ? reviewTokenOf(window.location.search) : undefined;
  if (reviewToken) {
    import('./modules/Review/review')
      .then(({ mountReview }) => mountReview(reviewToken))
      .catch((error: unknown) => console.warn('[Plitzi] The review overlay could not be loaded:', error));
  }

  // Drawn in the builder's frame to be compared with another version (`?plitzi-compare=1`): the same chunk outlines
  // what changed and scrolls with the other frame.
  if (ssrMode && isCompareMode(window.location.search)) {
    import('./modules/Review/review')
      .then(({ mountCompare }) => mountCompare())
      .catch((error: unknown) => console.warn('[Plitzi] The comparison could not be loaded:', error));
  }

  /**
   * How to take it down again.
   *
   * Returned rather than kept private because a second `render()` into the same element creates a SECOND React
   * root over the first — two trees on one node, both live, neither aware of the other. Anything that re-renders
   * on its own needs to unmount first, and hot module replacement is the case that made this necessary: a dev
   * server that swaps a module has to remount the tree, and without a handle its only option was to reload the
   * whole page.
   */
  return {
    unmount: () => root.unmount(),
    /**
     * Swaps a plugin where it is drawn, with `hotPlugins` on: `false` when it cannot be swapped in place — not
     * registered by this page, or its declaration changed — and the page should load again.
     */
    replacePlugin: (key: string, component: PluginComponent): boolean => hot?.replace(key, component) ?? false,
    /**
     * Swaps the space the page draws for `documents` where it stands — its state, scroll and focus kept: what a server
     * whose space changed hands an open page (`updatePages`). `false` when it cannot be swapped in place — a page that
     * reads its space from the network, one not mounted, or one whose space has elements the server draws, which only a
     * new request draws again — and the page should load again.
     */
    replaceSpace: (documents: OfflineDataRaw): boolean => {
      if (!swapSpace || !renderParams.offlineMode || drawsOnServer(drawn) || drawsOnServer(documents)) {
        return false;
      }

      drawn = documents;
      swapSpace(documents);

      return true;
    }
  };
}

declare global {
  interface Window {
    plitziCache?: PlitziSdkProps;
  }
}

export type PlitziSdkProps = {
  className?: string;
  children?: ReactNode;
  revision?: number;
  webKey?: string;
  environment?: Environment;
  currentPageId?: string;
  server?: Partial<Server>;
  offlineMode?: boolean;
  offlineData?: OfflineDataRaw;
  offlineDataType?: 'json' | 'yaml';
  renderMode?: RenderMode;
  /**
   * Whether this space owns the browser's address bar. `browser` (the default) is right when the space IS the page.
   *
   * `memory` is for a space EMBEDDED in an application that has a router of its own — the desktop app, a component
   * mounted in a host: without it the space's own navigation rewrites the host's location, and a reload then opens
   * the host's index with the space gone.
   */
  routing?: 'browser' | 'memory';
  debugMode?: boolean;
  /** What the server ran to build this page, for the dev-tools. Only ever sent to a page allowed to debug them. */
  actionRuns?: ActionRunSummary[];
  /** Set by a server that previews a run of agents, for a page allowed to debug: the dev tools' Run tab asks for it. */
  runStatus?: boolean;
  /**
   * The page's state bridge (`window.__plitzi`) without the dev tools' panel: set by a server for a draft session a
   * test runner plays, so a journey sets and reads the space's state.
   */
  inspector?: boolean;
  /**
   * The feature flags this embedding decides, by name: `{ newCheckout: true }`. Above whatever the space and the server
   * rendering it say, below a tester with the dev tools. Only for flags the space declares — anything else is ignored,
   * with a warning in the console.
   */
  flags?: Record<string, boolean>;
  /** Set by the server that rendered this page: the flags its deployment decides (`createServer({ flags })`). */
  serverFlags?: Record<string, boolean>;
  /**
   * Set by the server that rendered this page for somebody allowed to debug it: the flags a tester forced, read from
   * the cookie the dev tools write — so the page hydrates drawn the way the server drew it.
   */
  forcedFlags?: Record<string, boolean>;
  /**
   * Set by the server that rendered this page: the variant it drew each of the space's A/B tests with, by experiment —
   * the page hydrates with them, and draws only what the server did not (`{{ experiments.<name> }}`).
   */
  serverExperiments?: ExperimentAssignments;
  /**
   * Set by the server that rendered this page: where the visitor stands in the space's gradual rollouts (a place 0–99
   * per flag), so the page hydrates with the flags it was drawn with.
   */
  serverRollout?: RolloutBuckets;
  /**
   * Set by the server that rendered this page: what the space's audiences read of the visitor — returning, language,
   * device — as the request said them, so the page hydrates the variant it was drawn with.
   */
  serverVisitor?: VisitorFacts;
  /**
   * Set by the server that rendered this page: what the visitor decided of the site's cookies, from the cookie the
   * `cookieConsent` element keeps it in — the page hydrates drawn as the server drew it. A client-only render reads the
   * cookie itself.
   */
  consent?: ConsentDecision;
  /**
   * Set by the server that rendered this page, for a space that shows or says things by the time (`timeWindow`, `countdown`): the instant it
   * drew the page at, in ms — the page hydrates at it, then follows its own clock.
   */
  renderedAt?: number;
  /**
   * Set by the server that rendered this page for somebody allowed to debug it: the A/B variants a tester forced (the
   * dev tools' Experiments tab, `?ab=heroTest:b`), shown over the visitor's own and never kept as theirs.
   */
  forcedExperiments?: ExperimentAssignments;
  /**
   * Set by the server that rendered this page: the experiments it drew for this visitor just now — reported to the
   * space's analytics once, as one visitor of the variant drawn.
   */
  drawnExperiments?: string[];
  isHydrating?: boolean;
  previewMode?: boolean;
  /** Set by the server that metered this render: the account behind this space is over its quota, so the page says
   *  so. Never authored — a space cannot turn it off from its own settings. */
  overQuota?: boolean;
  /** Set by the server for a visitor the space's maintenance holds: its maintenance page shown at every address.
   *  Never authored. */
  maintenance?: { since: string; until?: string; message?: string };
  /** Set by the server that drew this page: the space's unavailable page in the place of the page asked — an essential
   *  provider failed — and why. Never authored. */
  unavailable?: UnavailableFacts;
  /** Set by the server that drew this page: the space has a maintenance page, kept in the browser for when that server
   *  cannot be reached (`keepOfflineFallback`). Never authored. */
  offlineFallback?: boolean;
  /** Set by the server that metered this render: the space has nearly spent its allowance, so the page says so
   *  calmly before `overQuota` would. Never authored. */
  quotaNear?: boolean;
  /** Set by the server that metered this render: the deployment's "Made with Plitzi" badge, on a plan that does not
   *  remove it. Never authored — a space cannot turn it off from its own settings. */
  badge?: BadgeLinks;
  externalStyle?: string;
  sdkDevToolsStylePath?: string;
  /** Where Font Awesome's sheet is served, for the panels the SDK draws in a root of their own (the dev tools, the
   *  `iframe` and `shadow` render modes). Defaults to `/plitzi-sdk-icons.css`, beside the SDK's own stylesheet. */
  sdkIconsStylePath?: string;
  /** Where this render reports SPA navigations and interactions, and with what key. Injected by a server that
   *  renders the page; derived from `server` + `webKey` for a client-side render; absent means report nothing. */
  analytics?: AnalyticsConfig;
  state?: Record<string, unknown>;
  /**
   * What the application EMBEDDING this space hands it, published as the `host` data source.
   *
   * The half that makes an application SHELL authorable: a sidebar cannot list the host's screens unless the host
   * can give it the list. Kept current while the space is on screen — unlike `state`, which the space owns from
   * the moment it mounts.
   */
  hostData?: Record<string, unknown>;
  /**
   * What that application is willing to be asked to do, reached from a flow with the `hostAction` step.
   *
   * The only way out of a space and into its host: opening one of the host's screens, signing out of its keyring,
   * quitting. A name the host does not register does nothing.
   */
  hostActions?: HostActions;
  /**
   * Whose theme this space follows and repaints. `document` (the default for a space on its own) is a space that IS
   * the page.
   *
   * `container` is a space EMBEDDED in an application with a theme of its own: it wears the class on its own root
   * and keeps a theme store of its own, so toggling it never reaches the application around it, and two spaces in
   * one document do not answer for each other. A space drawn inside another one — the `plitziSdk` element, a plugin
   * rendering a space — is `container` unless it says otherwise.
   */
  themeScope?: ThemeScope;
  /** The theme the host already settled — from the cookie a server read before it rendered the document. */
  theme?: Theme;
  /**
   * The scheme the visitor's machine asks for, as a server read it (the client hint, or the cookie the SDK keeps it in):
   * what a `system` theme resolves to from the first render, so `{{ theme.resolved }}` is drawn as the browser will.
   */
  scheme?: ColorScheme;
};

const PlitziSdk = ({
  debugMode = false,
  isHydrating = false,
  // App
  children = undefined,
  // Space
  webKey = '',
  environment = 'main',
  // Extra
  renderMode = DEFAULT_RENDER_SETTINGS.renderMode,
  ...otherProps
}: PlitziSdkProps) => {
  return (
    <App
      {...otherProps}
      isHydrating={isHydrating}
      renderMode={renderMode}
      debugMode={debugMode}
      webKey={webKey}
      environment={environment}
    >
      {children}
    </App>
  );
};

PlitziSdk.Plugin = Sdk.Plugin;

export {
  track,
  useSdkStore as useStore,
  ComponentProvider,
  ComponentContext,
  // The plugins the space has and the assets they load: a plugin that brings code or styles of its own registers them here.
  PluginsContext,
  usePlitzi,
  PlitziProvider,
  RootElement,
  withElement,
  JsxManager,
  PluginManager,
  sdkComponents,
  PluginRemote,
  ReplicaProvider,
  useElement,
  useRscData,
  // Whether another element is on the page, for a plugin that acts when it appears: a window a flow opened.
  useElementVisible,
  // Fires one of a plugin's declared events, typed by its declaration — on a live page, never on the builder's canvas.
  usePluginTrigger,
  // Shows one of the page's notifications from a plugin — what only it knows, with no flow of the space's to wire.
  useNotify,
  // Runs one of the space's server actions from a plugin, awaited and typed by the action's declaration.
  useServerAction,
  // A plugin that lays out the space's elements put inside it — a dock, tabs, a masonry: each child with its id, to
  // wrap in a box of its own rather than restyling an element that is not its own.
  elementChildren,
  // Which of the space's breakpoints the page shows, by the widths its styles are compiled at.
  useDisplayMode,
  // The size a plugin's own box is drawn at — narrower than the window beside a sidebar, wider than `mobile` says on a
  // tablet held upright — `undefined` until measured, so the server's page and the hydrated one agree.
  useElementSize,
  // The other half of `useRscData`. An element whose data is resolved on the server could read the payload and had
  // no way to ask for a fresh one — so anything that has to keep up with a feed had to fetch it itself from the
  // browser, which is the whole thing a server-resolved element exists to avoid.
  useRscRefresh,
  // A plugin's own server half (its `functions/`): the URL of one of its routes, `/fn/plugins/<type>/…`, with
  // nothing for the space to wire.
  usePluginRoute,
  // A realtime channel, for a plugin that moves at the speed of a cursor: the `channel` element's own connection,
  // read without a flow per message.
  useChannel,
  // One of the space's jobs, live — its status, how far it is, its result — for whoever the job lets watch it.
  useJob,
  // One of the space's feature flags, for a plugin that ships a feature behind one: whatever every layer decided.
  useFlag,
  // A plugin's own data source for the elements put inside it — `{{ <sourceType>_<id>.track }}` — under the name its
  // declaration's `sourceType` gives.
  PluginSource,
  // A plugin that draws: a loop that runs only while somebody can see it move, and a canvas sized to the device, with
  // a still frame where it may not animate and an error that says why instead of an empty canvas.
  useAnimationFrame,
  useReducedMotion,
  useCanvas2d,
  useWebGL,
  useWebGL2,
  createShaderProgram,
  ShaderError
};

export type {
  AnalyticsConfig,
  ElementContextValue,
  Element,
  Schema,
  Style,
  ComponentPlugin,
  ComponentPluginFC,
  PlitziContextValue,
  OfflineDataRaw,
  InteractionCallback,
  InteractionCallbackParamValues,
  PluginDeclaration,
  PluginTriggerPayload,
  Notify,
  NotificationOptions,
  ServerActionOptions,
  ServerActionResult,
  ChannelHandle,
  ElementChild,
  RealtimeMember,
  RealtimeMessage,
  CanvasHandle,
  CanvasOptions,
  CanvasSize,
  Frame
};

export const version = typeof VERSION !== 'undefined' ? VERSION : '';

export const getStateManager = () => stateManager;

export const getEventBridge = () => eventBridge;

export default PlitziSdk;
