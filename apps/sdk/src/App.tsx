import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { buttonTheme } from '@plitzi/plitzi-ui/Button';
import { containerCollapsableTheme } from '@plitzi/plitzi-ui/ContainerCollapsable';
import { containerResizableTheme } from '@plitzi/plitzi-ui/ContainerResizable';
import { containerTabsTheme } from '@plitzi/plitzi-ui/ContainerTabs';
import { contentEditableTheme } from '@plitzi/plitzi-ui/ContentEditable';
import { headingTheme } from '@plitzi/plitzi-ui/Heading';
import { inputTheme } from '@plitzi/plitzi-ui/Input';
import Provider from '@plitzi/plitzi-ui/Provider';
import { textTheme } from '@plitzi/plitzi-ui/Text';
import clsx from 'clsx';
import { useEffect, Children, isValidElement, useMemo, useCallback, useRef, useState, Fragment, use } from 'react';
import { BrowserRouter, MemoryRouter, StaticRouter } from 'react-router-dom';

import AppMain from '@modules/App/AppMain';
import { readDebugPreference, writeDebugPreference } from '@modules/App/debugPreference';
import SpaceThemeProvider from '@modules/App/SpaceThemeProvider';
import ThemedRoot from '@modules/App/ThemedRoot';
import useDebugShortcut from '@modules/App/useDebugShortcut';
import sdkComponents from '@modules/Element';
import SdkPlugin from '@modules/Sdk/SdkPlugin';
import { historyMiddleware as historyMw, loggerMiddleware as loggerMw } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { ComponentProvider } from '@plitzi/sdk-elements/Component';
import { type SdkState } from '@plitzi/sdk-shared';
import { consentCookieName, readConsent } from '@plitzi/sdk-shared/consent';
import { createStoreDevToolsLogger, debugCookieName } from '@plitzi/sdk-shared/devTools';
import { FORCED_EXPERIMENTS_PARAM, forcedExperimentsOf, writeForcedExperiments } from '@plitzi/sdk-shared/experiments';
import { forcedFlagsFromCookies } from '@plitzi/sdk-shared/flags';
import { documentCookies, SPACE_ROOT_CLASS, getKeyDecoded, get } from '@plitzi/sdk-shared/helpers';
import { EnclosingSpaceContext } from '@plitzi/sdk-shared/react';
import { consentCookie, runtimeStatePersist } from '@plitzi/sdk-shared/store';
import { DEFAULT_RENDER_SETTINGS } from '@plitzi/sdk-shared/store';
import { tracingCollector, tracingMiddleware } from '@plitzi/sdk-shared/store/tracing';

import { getEnvironmentServer } from './config';

import type { SdkPluginProps } from '@modules/Sdk/SdkPlugin';
import type { EventBridgeContextValue } from '@plitzi/sdk-event-bridge';
import type {
  BadgeLinks,
  AnalyticsConfig,
  ColorScheme,
  Theme,
  ComponentPlugin,
  ComponentPluginFC,
  Environment,
  OfflineDataRaw,
  RenderMode,
  Server,
  RuntimeStateInstance,
  SignedInTestAccount
} from '@plitzi/sdk-shared';
import type { VisitorFacts } from '@plitzi/sdk-shared/audiences';
import type { ConsentDecision } from '@plitzi/sdk-shared/consent';
import type { ExperimentAssignments } from '@plitzi/sdk-shared/experiments';
import type { RolloutBuckets } from '@plitzi/sdk-shared/flags';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';
import type { ThemeScope } from '@plitzi/sdk-shared/theme/react';
import type { ReactNode } from 'react';

export type AppProps = {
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
   * Whether this space owns the browser's address bar.
   *
   * `browser` is right for a space that IS the page — it is the site, so its pages are the window's URLs. `memory`
   * is for a space EMBEDDED in an application that has a router of its own: the desktop app, a component mounted
   * in a host. Without it the space's own navigation rewrites the host's location — the desktop window went from
   * `#/spaces/view/my-space` to `/tasks#/spaces` on the first link followed inside a space, and a reload then
   * landed on the shell's index with the space gone.
   */
  routing?: 'browser' | 'memory';
  debugMode?: boolean;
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
  /** Set by the server that metered this render: the space has nearly spent its allowance, so the page says so
   *  calmly before `overQuota` would. Never authored. */
  quotaNear?: boolean;
  /** Set by the server that metered this render: the deployment's "Made with Plitzi" badge, on a plan that does not
   *  remove it. Never authored — a space cannot turn it off from its own settings. */
  badge?: BadgeLinks;
  externalStyle?: string;
  /** Reporting channel for this render — see {@link AnalyticsConfig}. Absent means report nothing. */
  analytics?: AnalyticsConfig;
  /**
   * Whose theme this space follows and repaints.
   *
   * `document` — the default — is a space that IS the page. `container` is a space EMBEDDED in an application with
   * a theme of its own (the desktop window, a component mounted in a host): it wears the class on its own root and
   * keeps a theme store of its own, so toggling it never reaches the application around it, and two spaces in one
   * document do not answer for each other.
   *
   * Left out, it is `container` for a space drawn inside another (the `plitziSdk` element, a plugin rendering one) and
   * `document` otherwise.
   */
  themeScope?: ThemeScope;
  /** The theme the host already settled — from the cookie a server read before it rendered the document. */
  theme?: Theme;
  /**
   * The scheme the visitor's machine asks for, as a server read it (the client hint, or the cookie the SDK keeps it in):
   * what a `system` theme resolves to from the first render, so `{{ theme.resolved }}` is drawn as the browser will.
   */
  scheme?: ColorScheme;
  state?: Record<string, unknown>;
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
  /** The variants the rendering server drew — see `PlitziSdkProps`. */
  serverExperiments?: ExperimentAssignments;
  /** The visitor's places in the gradual rollouts the rendering server answered — see `PlitziSdkProps`. */
  serverRollout?: RolloutBuckets;
  /** What the space's audiences read of the visitor, as the rendering server read it — see `PlitziSdkProps`. */
  serverVisitor?: VisitorFacts;
  /** What the visitor decided of the site's cookies, as the rendering server read it — see `PlitziSdkProps`. */
  consent?: ConsentDecision;
  /** The instant the rendering server drew the page at — see `PlitziSdkProps`. */
  renderedAt?: number;
  /** The variants a tester forced — see `PlitziSdkProps`. */
  forcedExperiments?: ExperimentAssignments;
  /** The experiments the rendering server drew for this visitor — see `PlitziSdkProps`. */
  drawnExperiments?: string[];
  /** The rendering server previews a run of agents — see `PlitziSdkProps`. */
  runStatus?: boolean;
  /** The state bridge alone, for a test runner — see `PlitziSdkProps`. */
  inspector?: boolean;
  /** The test account the page is drawn signed in as — see `PlitziSdkProps`. */
  testAccount?: SignedInTestAccount;
  onInitStateManager?: (instance: RuntimeStateInstance) => void;
  onInitEventBridge?: (instance: EventBridgeContextValue) => void;
};

const components = {
  Button: buttonTheme,
  ContentEditable: contentEditableTheme,
  Input: inputTheme,
  Heading: headingTheme,
  ContainerResizable: containerResizableTheme,
  ContainerCollapsable: containerCollapsableTheme,
  Text: textTheme,
  ContainerTabs: containerTabsTheme
};

const App = ({
  className: classNameProp,
  children,
  // Space
  webKey = '',
  // Server
  server = undefined,
  // Extra
  renderMode: renderModeProp = DEFAULT_RENDER_SETTINGS.renderMode,
  routing = 'browser',
  debugMode: debugModeProp = false,
  themeScope: themeScopeProp,
  theme,
  scheme,
  state,
  consent,
  testAccount,
  forcedFlags,
  forcedExperiments,
  ...sdkProps
}: AppProps) => {
  const webId = useMemo(() => getKeyDecoded(webKey, true), [webKey]);
  // A space drawn inside another is never the document's: its theme, its cookie and its head are the outer page's.
  const enclosed = use(EnclosingSpaceContext);
  const themeScope = themeScopeProp ?? (enclosed ? 'container' : 'document');
  // …and it is a widget: one page and no router of its own — the page it is drawn in has one, and React Router refuses
  // a router inside another, `memory` or not. A frame of its own (`iframe`, `shadow`) is left as asked.
  const renderMode = enclosed && renderModeProp === 'raw' ? 'widget' : renderModeProp;
  // At least the window tall, as the page it is — or as tall as what it holds, inside the box it was given.
  const className = classNameProp ?? (enclosed ? undefined : 'min-h-screen');
  // Initialize `runtime.state` once at the root from the host-provided initial state; persist/interactions own it
  // afterwards. Captured at mount (stable value → no re-sync that would reset the sibling `runtime.sources`).
  const initialState = useRef(state).current;
  // What the visitor decided of the site's cookies: as the server that drew the page read it, or — a client-only render
  // — from the cookie itself. The `consentCookie` middleware keeps the cookie in step with what they decide here.
  const [initialConsent] = useState(
    () =>
      consent ??
      (typeof window === 'undefined' ? undefined : readConsent(consentCookieName(webId, window.location.host)))
  );
  // Captured at mount, as the state is: the page signs it out itself.
  const initialAccount = useRef(testAccount).current;
  // `render` is initialized here so the slice exists — with the shared floor — from the store's very first state;
  // `AppMain` syncs the values this render actually has over it, and keeps them true as debugMode toggles.
  const storeValue = useMemo<Partial<SdkState>>(
    () => ({
      runtime: {
        sources: {},
        state: initialState ?? {},
        ...(initialConsent ? { consent: initialConsent } : {}),
        ...(initialAccount ? { testAccount: initialAccount } : {})
      },
      render: { ...DEFAULT_RENDER_SETTINGS, ownsHead: !enclosed, enclosed }
    }),
    [initialState, initialConsent, initialAccount, enclosed]
  );
  /**
   * Two different things, and only one of them is trusted. The `debugMode` prop is the page's authorization —
   * whoever embedded the SDK decided this site may be inspected. The cookie is the visitor's preference *within*
   * that, kept in a cookie so the SSR render matches what the client hydrates with (apps/server prepareRender
   * reads the same name back).
   *
   * A cookie can therefore turn debugging OFF, never ON: it is client-owned, and a published site whose visitors
   * could set it would hand any of them the panel, the element ids and the store. The shortcut below is the only
   * thing that writes it — a render that is not authorized to debug must not leave a preference behind, or a
   * screenshot of a page would hide the tools on every other page of that host (see `debugPreference`).
   *
   * The name carries the port, because a cookie's scope does not — see `debugCookieName`.
   */
  const debugCookie = useMemo(
    () => debugCookieName(typeof window === 'undefined' ? undefined : window.location.host),
    []
  );
  const [debugPreference, setDebugPreference] = useState(() => readDebugPreference(debugCookie));
  const debugMode = debugModeProp && debugPreference;
  /**
   * The flags a tester forced — the `qa` layer — and, like the debug panel, only where debugging is authorized: a
   * published page's visitors could otherwise switch on whatever is still behind a flag.
   *
   * A server-rendered page is handed what the server read, which the server only reads for a page allowed to debug —
   * so it is taken as it comes, and both halves draw the same. A client-only render reads the cookie itself. Settled
   * once: from then on the dev tools write the layer directly.
   */
  const [qaFlags] = useState(() => {
    if (forcedFlags || !debugModeProp || typeof window === 'undefined') {
      return forcedFlags;
    }

    return forcedFlagsFromCookies(documentCookies(), window.location.host);
  });
  /**
   * The A/B variants a tester forced, on the flags' terms: only where debugging is authorized, handed by the server
   * that drew the page or — a client-only render — read from the tester's cookie and the address's `?ab=`.
   */
  const [qaExperiments] = useState(() => {
    if (forcedExperiments || !debugModeProp || typeof window === 'undefined') {
      return forcedExperiments;
    }

    const asked = new URLSearchParams(window.location.search).get(FORCED_EXPERIMENTS_PARAM) ?? undefined;

    return forcedExperimentsOf(documentCookies(), window.location.host, asked);
  });
  // An address that forced variants keeps them for the rest of the visit, as the dev tools' tab does.
  useEffect(() => {
    if (debugModeProp && qaExperiments && new URLSearchParams(window.location.search).has(FORCED_EXPERIMENTS_PARAM)) {
      writeForcedExperiments(qaExperiments);
    }
  }, [debugModeProp, qaExperiments]);
  const finalServer = useMemo(() => getEnvironmentServer(server), [server]);

  useEffect(() => {
    console.log(
      '%cHello! We are hiring people like you! Reach us at contact@plitzi.com!',
      'background: linear-gradient(60deg, #01d0e2 0%, #4422ee 100%);\n  color: white;\n  display: block;\n  line-height: 25px;\n  height: 25px;\n  padding: 5px;'
    );
  }, []);

  const handleToggleDebug = useCallback(() => {
    const shown = !debugPreference;
    writeDebugPreference(debugCookie, shown);
    setDebugPreference(shown);
  }, [debugCookie, debugPreference]);
  useDebugShortcut({ authorized: debugModeProp, onToggle: handleToggleDebug });

  /**
   * The one state that is otherwise a dead end: the page allows debugging and the visitor has hidden it.
   *
   * There is nothing on screen at that point — no badge, no panel, nothing to click — so somebody who pressed
   * the shortcut once, or arrived after somebody else did, sees a page that simply has no dev tools and no
   * reason to think that is a preference rather than the truth. This line is the way back.
   */
  useEffect(() => {
    if (debugModeProp && !debugPreference) {
      console.info(
        `[plitzi] The dev tools are available here and currently hidden. Press shift+alt+D (or shift+F12) to show them, or clear the "${debugCookie}" cookie.`
      );
    }
  }, [debugModeProp, debugPreference, debugCookie]);

  /**
   * The render tracing, readable by a test while it is on: `inspectRenders` (`@plitzi/sdk-authoring`) marks,
   * lets the test act, and asks which elements rendered and what changed for each. Only under `debugMode`, where the
   * elements are profiled at all — and taken away with it, so a published page carries no such global.
   */
  useEffect(() => {
    if (!debugMode) {
      return undefined;
    }

    window.plitziTracing = {
      lastCommitId: tracingCollector.lastCommitId,
      commitsSince: tracingCollector.commitsSince
    };

    return () => {
      delete window.plitziTracing;
    };
  }, [debugMode]);

  // Tells the render profiler this app hydrated SSR output, so it can label the hydration commit (a pure client mount
  // looks identical at the React-phase level).
  useEffect(() => {
    if (sdkProps.isHydrating) {
      tracingCollector.setHydrated();
    }
  }, [sdkProps.isHydrating]);

  /**
   * The host's own plugins (`<PlitziSdk.Plugin>`), by type — the same object for as long as they are the same.
   *
   * Read off `children`, which is a new array on every render of the host — the bootstrap's own renders once hydration
   * is done among them — and a new object here is a new component registry every container redraws from: the whole page
   * drawn again, in one task, right after it hydrated.
   */
  const previousCustomComponents = useRef<Record<string, ComponentPlugin>>({});
  const localCustomComponents = useMemo(() => {
    const components: Record<string, ComponentPlugin> = {};
    Children.forEach(children, child => {
      if (!isValidElement(child)) {
        return;
      }

      if (child.type !== SdkPlugin) {
        return;
      }

      const { renderType, component: componentFC, assets = [], ...extraProps } = child.props as SdkPluginProps;
      if (!renderType || !(componentFC as ComponentPluginFC | undefined)) {
        return;
      }

      const component = componentFC as ComponentPlugin;
      component.type = renderType;
      component.assets = assets;
      component.extraProps = extraProps;
      components[renderType] = component;
    });

    const previous = previousCustomComponents.current;
    const types = Object.keys(components);
    if (types.length === Object.keys(previous).length && types.every(type => previous[type] === components[type])) {
      return previous;
    }

    previousCustomComponents.current = components;

    return components;
  }, [children]);

  const routerParams = {} as { location: Location | string };
  if (typeof window === 'undefined') {
    routerParams.location = finalServer.requestUrl ?? '';
  }

  const browserRouter = routing === 'memory' ? MemoryRouter : BrowserRouter;
  const ReactRouter = renderMode === 'widget' ? Fragment : typeof window === 'undefined' ? StaticRouter : browserRouter;
  const reactRouterProps =
    renderMode === 'widget'
      ? {}
      : {
          // A memory router keeps no basename and reads no location: it starts at `/`, which for an embedded space
          // is its home page, and every navigation after that stays inside this component.
          ...(routing === 'memory' && typeof window !== 'undefined'
            ? {}
            : {
                basename: get(finalServer, 'basePath', '/'),
                location: typeof window === 'undefined' ? (finalServer.requestUrl ?? '') : undefined
              })
        };

  return (
    <EnclosingSpaceContext value>
      <StoreProvider
        value={storeValue}
        middlewares={[
          loggerMw(createStoreDevToolsLogger<SdkState>('sdk')),
          runtimeStatePersist<SdkState>(webId),
          consentCookie<SdkState>(webId),
          ...(debugMode
            ? [
                tracingMiddleware<SdkState>(),
                // None of these is document state: time-travelling `rsc` would replay a stale server response as if
                // it were an edit, the theme mirror would make Undo flip the lights, and the flags are what decided
                // them plus what they resolved to.
                historyMw<SdkState>({
                  shouldRecord: p =>
                    !p?.startsWith('runtime.elements') &&
                    !p?.startsWith('rsc') &&
                    !p?.startsWith('theme') &&
                    !p?.startsWith('flags')
                })
              ]
            : [])
        ]}
      >
        <SpaceThemeProvider scope={themeScope} theme={theme} scheme={scheme}>
          {/* plitzi-ui's provider stamps `dark` on `<html>` by default — and takes it off, being `light` — so it would
            repaint the page around an embedded space. The theme is `SpaceThemeProvider`'s alone. */}
          <Provider components={components} applyColorModeClass={false}>
            <ThemedRoot
              scoped={themeScope === 'container'}
              className={clsx(SPACE_ROOT_CLASS, 'flex', className, { 'sdk-debug-mode': debugMode })}
            >
              <HelmetProvider>
                <ReactRouter {...(reactRouterProps as { location: string })}>
                  <ComponentProvider localCustomComponents={localCustomComponents} localComponents={sdkComponents}>
                    <AppMain
                      server={finalServer}
                      webKey={webKey}
                      renderMode={renderMode}
                      debugMode={debugMode}
                      webId={webId}
                      forcedFlags={qaFlags}
                      forcedExperiments={qaExperiments}
                      {...sdkProps}
                    />
                  </ComponentProvider>
                </ReactRouter>
              </HelmetProvider>
            </ThemedRoot>
          </Provider>
        </SpaceThemeProvider>
      </StoreProvider>
    </EnclosingSpaceContext>
  );
};

export default App;
