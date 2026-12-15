import { ModalProvider } from '@plitzi/plitzi-ui/Modal';

import { AuthContextProvider } from '@plitzi/sdk-auth';
import { EventBridgeContextProvider } from '@plitzi/sdk-event-bridge';
import { branchDocumentsKey, isBranchName } from '@plitzi/sdk-shared/branches';
import ActionsContextProvider from '@pmodules/Actions/ActionsContextProvider';
import BranchWatch from '@pmodules/Branches/components/BranchWatch';
import ConnectorsContextProvider from '@pmodules/Connectors/ConnectorsContextProvider';
import NavigationProvider from '@pmodules/Navigation/NavigationProvider';
import NetworkContextProvider from '@pmodules/Network/NetworkContextProvider';
import NetworkSubscriptionsContextProvider from '@pmodules/Network/NetworkSubscriptionsContextProvider';
import PluginsContextProvider from '@pmodules/Plugins/PluginsContextProvider';
import QueueContextProvider from '@pmodules/Queue/QueueContextProvider';
import SchemaContextProvider from '@pmodules/Schema/SchemaContextProvider';
import StyleContextProvider from '@pmodules/Style/StyleContextProvider';
import TenantFollowsPage from '@pmodules/Tenants/components/TenantFollowsPage';
import TenantPreview from '@pmodules/Tenants/components/TenantPreview';
import JourneyVisitor from '@pmodules/Tests/studio/JourneyVisitor';
import UndoableContextProducer from '@pmodules/Undoable/UndoableContextProducer';

import type { Environment, Server } from '@plitzi/sdk-shared';
import type { DocumentsKey } from '@plitzi/sdk-shared/branches';
import type { ReactNode } from 'react';

export type AppProviderProps = {
  children?: ReactNode;
  instanceId: string;
  webKey: string;
  webId: number;
  environment: Environment;
  userKey: string;
  server: Server;
  includeSubscriptions: boolean;
  includeRealTime: boolean;
  debugMode?: boolean;
};

/**
 * What the builder works on: the environment it was opened for — or, opened on the draft with `?branch=<name>`, that
 * branch, a draft of its own.
 */
const workingOn = (environment: Environment, search: string): DocumentsKey => {
  const asked = new URLSearchParams(search).get('branch');

  return environment === 'main' && isBranchName(asked) ? branchDocumentsKey(asked) : environment;
};

const AppProvider = ({
  children,
  instanceId,
  webKey = '',
  webId,
  environment = 'main',
  userKey = '',
  server,
  includeSubscriptions = true,
  includeRealTime = true,
  debugMode = false
}: AppProviderProps) => {
  return (
    <NetworkContextProvider
      instanceId={instanceId}
      webKey={webKey}
      webId={webId}
      environment={workingOn(environment, window.location.search)}
      userKey={userKey}
      server={server}
    >
      <NetworkSubscriptionsContextProvider
        includeSubscriptions={includeSubscriptions}
        includeRealTime={includeRealTime}
      >
        <QueueContextProvider includeSubscriptions={includeSubscriptions}>
          <UndoableContextProducer>
            <EventBridgeContextProvider debugMode={debugMode}>
              <ConnectorsContextProvider>
                <ActionsContextProvider>
                  <PluginsContextProvider>
                    <ModalProvider>
                      <SchemaContextProvider includeSubscriptions={includeSubscriptions}>
                        <StyleContextProvider includeSubscriptions={includeSubscriptions}>
                          <AuthContextProvider server={server}>
                            {/* Off a branch that is merged or removed: back on the draft, saying why. */}
                            <BranchWatch />
                            {/* The canvas drawn for the site of the page open: a tenant's as one of the draft's. */}
                            <TenantFollowsPage />
                            {/* The tenant the canvas is tried as: everything below reads it as the server's. */}
                            <TenantPreview>
                              <JourneyVisitor>
                                <NavigationProvider>{children}</NavigationProvider>
                              </JourneyVisitor>
                            </TenantPreview>
                          </AuthContextProvider>
                        </StyleContextProvider>
                      </SchemaContextProvider>
                    </ModalProvider>
                  </PluginsContextProvider>
                </ActionsContextProvider>
              </ConnectorsContextProvider>
            </EventBridgeContextProvider>
          </UndoableContextProducer>
        </QueueContextProvider>
      </NetworkSubscriptionsContextProvider>
    </NetworkContextProvider>
  );
};

export default AppProvider;
