import { InMemoryCache } from '@apollo/client/cache';
import { ApolloClient, ApolloLink } from '@apollo/client/core';
import { SetContextLink } from '@apollo/client/link/context';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { ApolloProvider } from '@apollo/client/react';
import { getMainDefinition } from '@apollo/client/utilities';
import { sdkComponents } from '@plitzi/plitzi-sdk';
import {
  accordionTheme,
  alertTheme,
  badgeTheme,
  breadcrumbTheme,
  buttonTheme,
  cardTheme,
  checkboxTheme,
  codeMirrorTheme,
  colorPickerTheme,
  containerCollapsableTheme,
  containerDraggableTheme,
  containerFloatingTheme,
  containerFrameTheme,
  containerResizableTheme,
  containerTabsTheme,
  contentEditableTheme,
  errorMessageTheme,
  fileUploadTheme,
  flexTheme,
  formTheme,
  headingTheme,
  iconGroupTheme,
  iconTheme,
  inputTheme,
  kvInputTheme,
  labelTheme,
  markdownTheme,
  menuListTheme,
  metricInputTheme,
  modalTheme,
  popupTheme,
  queriBuilderTheme,
  select2Theme,
  selectTheme,
  sidebarTheme,
  switchTheme,
  textAreaTheme,
  textTheme,
  treeCanvasTheme,
  treeTheme
} from '@plitzi/plitzi-ui/components';
import ContainerRoot from '@plitzi/plitzi-ui/ContainerRoot';
import { omit } from '@plitzi/plitzi-ui/helpers/lodash';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Provider from '@plitzi/plitzi-ui/Provider';
import { ToastProvider } from '@plitzi/plitzi-ui/Toast';
import UploadHttpLink from 'apollo-upload-client/UploadHttpLink.mjs';
import clsx from 'clsx';
import { Kind, OperationTypeNode } from 'graphql';
import { createClient } from 'graphql-ws';
import { Children, isValidElement, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';

import { historyMiddleware as historyMw, loggerMiddleware as loggerMw } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { ComponentProvider } from '@plitzi/sdk-elements/Component';
import { type BuilderState } from '@plitzi/sdk-shared';
import { CLIENT_HEADER, clientHeaderValue } from '@plitzi/sdk-shared/clients';
import { createStoreDevToolsLogger } from '@plitzi/sdk-shared/devTools';
import { getKeyDecoded } from '@plitzi/sdk-shared/helpers';
import { runtimeStatePersist } from '@plitzi/sdk-shared/store';
import { DEFAULT_RENDER_SETTINGS } from '@plitzi/sdk-shared/store';
import { tracingMiddleware } from '@plitzi/sdk-shared/store/tracing';
import { ThemeProvider } from '@plitzi/sdk-shared/theme/react';
import AppMain from '@pmodules/App/AppMain';
import BuilderCredentialContext from '@pmodules/Network/contexts/BuilderCredentialContext';
import { createCredential } from '@pmodules/Network/helpers/credential';
import customFetch from '@pmodules/Network/helpers/customFetch';
import { createOutdatedLink } from '@pmodules/Network/helpers/outdatedLink';
import { versionedFetch } from '@pmodules/Network/helpers/platformVersion';
import { CREDENTIAL_HEADER, renewingFetch } from '@pmodules/Network/helpers/renewingFetch';
import { resumingWebSocket } from '@pmodules/Network/helpers/resumingWebSocket';
import { createStripTypenameLink } from '@pmodules/Network/helpers/stripTypename';
import { subscriptionRenewal } from '@pmodules/Network/helpers/subscriptionRenewal';
import useInstanceId from '@pmodules/Network/hooks/useInstanceId';

import { getEnvironmentServer } from './config';
import packageSettings from '../package.json';

import './assets/index.scss';

import type { ComponentPlugin, ComponentPluginFC, Server } from '@plitzi/sdk-shared';
import type { BuilderPluginProps } from '@pmodules/Builder/BuilderPlugin';
import type { Client } from 'graphql-ws';
import type { ReactNode } from 'react';

export type AppProps = {
  children?: ReactNode;
  className?: string;
  server?: Partial<Server>;
  webKey: string;
  includeSubscriptions?: boolean;
  userKey?: string;
  debugMode?: boolean;
  /**
   * Where the TypeScript worker the Functions panel types a space's code with is served — `plitzi-functions-worker.js`
   * of this package, from wherever the host serves the builder's files. Absent, the panel edits and saves without it.
   */
  functionsWorkerUrl?: string;
  /**
   * Where the SDK's Font Awesome sheet (`plitzi-sdk-icons.css`) is served, with its `webfonts/` beside it — the one
   * the host already gives the pages it renders. The canvas links it; absent, its icons draw as empty boxes.
   */
  sdkIconsStylePath?: string;
  /** Where this deployment's docs are (`https://docs.example.org`): the Plitzi menu's help. Absent, it links none. */
  docsUrl?: string;
};

const components = {
  Button: buttonTheme,
  FileUpload: fileUploadTheme,
  ContentEditable: contentEditableTheme,
  Card: cardTheme,
  Form: formTheme,
  Input: inputTheme,
  Switch: switchTheme,
  Checkbox: checkboxTheme,
  Select: selectTheme,
  Select2: select2Theme,
  Heading: headingTheme,
  Flex: flexTheme,
  ContainerResizable: containerResizableTheme,
  ContainerCollapsable: containerCollapsableTheme,
  Icon: iconTheme,
  IconGroup: iconGroupTheme,
  Popup: popupTheme,
  Sidebar: sidebarTheme,
  Tree: treeTheme,
  TreeCanvas: treeCanvasTheme,
  Accordion: accordionTheme,
  QueryBuilder: queriBuilderTheme,
  Alert: alertTheme,
  Modal: modalTheme,
  Text: textTheme,
  Label: labelTheme,
  TextArea: textAreaTheme,
  ContainerFrame: containerFrameTheme,
  KVInput: kvInputTheme,
  Markdown: markdownTheme,
  MenuList: menuListTheme,
  ContainerDraggable: containerDraggableTheme,
  Breadcrumb: breadcrumbTheme,
  CodeMirror: codeMirrorTheme,
  ErrorMessage: errorMessageTheme,
  ColorPicker: colorPickerTheme,
  MetricInput: metricInputTheme,
  ContainerTabs: containerTabsTheme,
  ContainerFloating: containerFloatingTheme,
  Badge: badgeTheme
};

const App = (props: AppProps) => {
  const {
    children,
    server: serverProp,
    webKey = '',
    includeSubscriptions = true,
    userKey = '',
    className = 'min-h-screen',
    debugMode: debugModeProp = false
  } = props;
  const webId = useMemo(() => getKeyDecoded(webKey, true), [webKey]);
  const instanceId = useInstanceId(webId);
  const [debugMode, setDebugMode] = useStorage('builder-state.debugMode', false, 'localStorage', debugModeProp);
  const server = useMemo(() => getEnvironmentServer(serverProp), [serverProp]);
  // One for the builder's life: its client reads the credential as each request leaves, so a renewal reaches every
  // request without making the client again — which dropped its cache and its subscriptions on every renewal.
  const [credential] = useState(() => createCredential(userKey));

  useEffect(() => {
    credential.set(userKey);
  }, [credential, userKey]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === 'F12') {
        setDebugMode(state => !state);
      }
    },
    [setDebugMode]
  );

  useEffect(() => {
    if (!debugModeProp) {
      return;
    }

    window.addEventListener('keydown', handleKeyDown);
  }, [handleKeyDown, debugModeProp]);

  useEffect(() => {
    console.log(
      '%cHello! We are hiring people like you! Reach us at contact@plitzi.com!',
      'background: linear-gradient(60deg, #01d0e2 0%, #4422ee 100%);\n color: white;\n display: block;\n line-height: 25px;\n height: 25px;\n padding: 5px;'
    );
  }, []);

  let hasBrowserRouter = false as boolean;
  try {
    // This logic is used to identify if the builder is inside another app with react-router, for example in the SDK
    useLocation();
    hasBrowserRouter = true;
  } catch {
    hasBrowserRouter = false;
  }

  const generateClient = useCallback(
    (
      server: AppProps['server'],
      webKey: string,
      includeSubscriptions: boolean,
      instanceId: string
    ): (ApolloClient & { wsLink?: GraphQLWsLink; subscriptionClient?: Client }) | undefined => {
      if (!server) {
        return undefined;
      }

      const cache = new InMemoryCache();
      const httpWithUploadLink = new UploadHttpLink({
        uri: server.serverUrl,
        fetch: versionedFetch(renewingFetch(customFetch, credential))
      });
      const authLink = new SetContextLink(prev => {
        const base = (prev.headers ?? {}) as Record<string, string>;
        const headers: Record<string, string> = {
          ...base,
          'plitzi-instance-id': instanceId,
          [CREDENTIAL_HEADER]: credential.current,
          [CLIENT_HEADER]: clientHeaderValue('builder', packageSettings.version),
          'Apollo-Require-Preflight': 'true'
        };

        if (webKey) {
          headers.authorization = `Bearer ${webKey}`;
        }

        return { headers };
      });

      const mainLink = ApolloLink.from([createOutdatedLink(), createStripTypenameLink(), authLink, httpWithUploadLink]);
      if (!includeSubscriptions || !server.subscriptionServer) {
        return new ApolloClient({ link: mainLink, cache });
      }

      const renewal = subscriptionRenewal(credential, server.subscriptionServer);
      const subscriptionClient = createClient({
        url: server.subscriptionServer,
        webSocketImpl: resumingWebSocket(),
        shouldRetry: () => true,
        retryAttempts: Infinity,
        // Read at each connection, so a reconnect after a renewal carries the new credential.
        connectionParams: () => ({ authToken: webKey, instanceId, userToken: renewal.credentialToSend() }),
        retryWait: renewal.retryWait,
        on: renewal.on,
        onNonLazyError: error => {
          if (error instanceof Error) {
            const { message } = error;
            if (
              message === 'You do not have access to this space' ||
              message === 'Invalid Token' ||
              message === 'Missing auth token' ||
              message === 'Missing instanceId' ||
              message === 'Access not authorised' ||
              message === 'Token Invalid'
            ) {
              void subscriptionClient.dispose();
            }
          }
        }
      });

      const wsLink = new GraphQLWsLink(subscriptionClient);
      const link = ApolloLink.split(
        ({ query }) => {
          const definition = getMainDefinition(query);

          return (
            definition.kind === Kind.OPERATION_DEFINITION && definition.operation === OperationTypeNode.SUBSCRIPTION
          );
        },
        ApolloLink.from([createStripTypenameLink(), wsLink]),
        mainLink
      );

      const client: ApolloClient & { subscriptionClient?: Client } = new ApolloClient({ link, cache });
      client.subscriptionClient = subscriptionClient;

      return client;
    },
    [credential]
  );

  const client = useMemo(
    () => generateClient(server, webKey, includeSubscriptions, instanceId),
    [generateClient, server, webKey, includeSubscriptions, instanceId]
  );

  const localComponents = useMemo(() => {
    const localComponents: Record<string, ComponentPlugin> = {};
    if (!children) {
      return localComponents;
    }

    Children.forEach(children, child => {
      if (!isValidElement(child)) {
        return;
      }

      const {
        renderType,
        component: componentFC,
        settings,
        definition,
        ...extraProps
      } = child.props as BuilderPluginProps;
      if (!renderType || !(componentFC as ComponentPluginFC | undefined)) {
        return;
      }

      const component = componentFC as ComponentPlugin;
      component.type = renderType;
      component.pluginSettings = settings;
      component.extraProps = extraProps;
      if (definition) {
        component.content = definition;
      }

      localComponents[renderType] = component;
    });

    return localComponents;
  }, [children]);

  useEffect(() => {
    if (!client) {
      return;
    }

    return () => {
      const ws = client.subscriptionClient;
      if (ws) {
        void ws.dispose();
      }
    };
  }, [client]);

  const childrenParsed = useMemo(
    () =>
      client && (
        <BuilderCredentialContext value={credential}>
          <ApolloProvider client={client}>
            <ComponentProvider localCustomComponents={localComponents} localComponents={sdkComponents}>
              <ToastProvider>
                <AppMain
                  {...omit(props, ['children', 'server'])}
                  debugMode={debugMode}
                  server={server}
                  instanceId={instanceId}
                  webId={webId}
                />
              </ToastProvider>
            </ComponentProvider>
          </ApolloProvider>
        </BuilderCredentialContext>
      ),
    [client, credential, debugMode, instanceId, localComponents, props, server, webId]
  );

  // Same floor as the SDK, minus what the builder is not: an editor opens in edit mode, not preview, the head of the
  // document is the editor's, never the page's on its canvas, and its canvas draws no visitor's variant of an A/B test. `AppMain` syncs the live values (its preview toggle,
  // debugMode, environment) over this.
  const storeValue = useMemo(
    () => ({
      styleSelector: 'base',
      collaboration: { collaborators: [] },
      render: { ...DEFAULT_RENDER_SETTINGS, previewMode: false, ownsHead: false, builder: true }
    }),
    []
  );

  return (
    <StoreProvider
      value={storeValue}
      middlewares={[
        loggerMw(createStoreDevToolsLogger<BuilderState>('builder')),
        runtimeStatePersist<BuilderState>(webId),
        ...(debugMode
          ? [
              tracingMiddleware<BuilderState>(),
              historyMw<BuilderState>({
                // None of these is document state: time-travelling presence would replay other people's cursors
                // as if they were edits, the theme mirror would make Undo flip the lights, and the flags are what an
                // author forced to preview plus what that resolved to.
                shouldRecord: p =>
                  !p?.startsWith('runtime.elements') &&
                  !p?.startsWith('collaboration') &&
                  !p?.startsWith('theme') &&
                  !p?.startsWith('flags')
              })
            ]
          : [])
      ]}
    >
      {/* Its own cookie: the builder and the space it edits share an origin, and the editor's theme is not the page's. */}
      <ThemeProvider defaultTheme="dark" cookieName="builder-theme">
        {/* The class is `ThemeProvider`'s: plitzi-ui's provider would otherwise take `dark` off `<html>` as it mounts. */}
        <Provider components={components} applyColorModeClass={false}>
          <ContainerRoot className={clsx('plitzi-builder flex items-stretch', className)}>
            {!hasBrowserRouter && <BrowserRouter basename={server.basePath ?? ''}>{childrenParsed}</BrowserRouter>}
            {hasBrowserRouter && childrenParsed}
          </ContainerRoot>
        </Provider>
      </ThemeProvider>
    </StoreProvider>
  );
};

export default App;
