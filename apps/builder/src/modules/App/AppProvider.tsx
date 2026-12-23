import { ModalProvider } from '@plitzi/plitzi-ui/Modal';
import { Suspense } from 'react';

import { AuthContextProvider } from '@plitzi/sdk-auth';
import { EventBridgeContextProvider } from '@plitzi/sdk-event-bridge';
import ActionsContextProvider from '@pmodules/Actions/ActionsContextProvider';
import BranchWatch from '@pmodules/Branches/components/BranchWatch';
import ConnectorsContextProvider from '@pmodules/Connectors/ConnectorsContextProvider';
import RollbackNotice from '@pmodules/History/components/RollbackNotice';
import PageWatch from '@pmodules/Navigation/components/PageWatch';
import NavigationProvider from '@pmodules/Navigation/NavigationProvider';
import MissedChanges from '@pmodules/Network/components/MissedChanges';
import SiteOrigin from '@pmodules/Network/components/SiteOrigin';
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

import SlowStart from './components/SlowStart';
import useWorkingPlace from './hooks/useWorkingPlace';
import WorkingPlaceContext from './WorkingPlaceContext';

import type { Environment, Server } from '@plitzi/sdk-shared';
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
  // Where the builder works, read off its address: moved between the draft and a branch in place.
  const { place, drawnKey, working } = useWorkingPlace(environment);

  return (
    <WorkingPlaceContext value={working}>
      {/* The first load shows nothing until it takes too long; a move to another place keeps what is shown until it is read. */}
      <Suspense fallback={<SlowStart />}>
        <NetworkContextProvider
          // Drawn again for each space (`instanceId`) and place: everything below works on one place's documents,
          // subscriptions and room.
          key={`${instanceId}/${drawnKey}`}
          loadKey={drawnKey}
          instanceId={instanceId}
          webKey={webKey}
          webId={webId}
          place={place}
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
                                {/* What the others changed while the subscriptions were down. */}
                                <MissedChanges />
                                <RollbackNotice />
                                {/* On a page that is there: a renamed one followed, a removed one left, saying so. */}
                                <PageWatch />
                                {/* The canvas drawn for the site of the page open: a tenant's as one of the draft's. */}
                                <TenantFollowsPage />
                                {/* The tenant the canvas is tried as: everything below reads it as the server's. */}
                                <TenantPreview>
                                  <JourneyVisitor>
                                    <NavigationProvider>
                                      <SiteOrigin>{children}</SiteOrigin>
                                    </NavigationProvider>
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
      </Suspense>
    </WorkingPlaceContext>
  );
};

export default AppProvider;
