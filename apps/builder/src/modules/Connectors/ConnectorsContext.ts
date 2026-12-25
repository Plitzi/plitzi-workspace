import { createContext } from 'react';

import type { ConnectorManifestDraft, ConnectorSample, SpaceConnector } from '@plitzi/sdk-shared';

export type ConnectorsContextValue = {
  connectors: Record<string, SpaceConnector>;
  isLoading: boolean;
  error: string;
  addConnector: (name: string, manifest: ConnectorManifestDraft) => Promise<SpaceConnector | undefined>;
  updateConnector: (
    identifier: string,
    name: string,
    manifest: ConnectorManifestDraft
  ) => Promise<SpaceConnector | undefined>;
  removeConnector: (identifier: string) => Promise<boolean>;
  /** What the records of a manifest hold, asked of its API now: it need not be saved. Refused, it answers nothing. */
  sampleConnector: (
    manifest: ConnectorManifestDraft,
    endpoint: string,
    resource: string
  ) => Promise<ConnectorSample | undefined>;
};

const ConnectorsContext = createContext<ConnectorsContextValue>({
  connectors: {},
  isLoading: false,
  error: '',
  addConnector: () => Promise.resolve(undefined),
  updateConnector: () => Promise.resolve(undefined),
  removeConnector: () => Promise.resolve(false),
  sampleConnector: () => Promise.resolve(undefined)
});
ConnectorsContext.displayName = 'ConnectorsContext';

export default ConnectorsContext;
