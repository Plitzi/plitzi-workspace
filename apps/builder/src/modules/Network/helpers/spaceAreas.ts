import type { BuilderQueriesMap, SpaceArea } from '@plitzi/sdk-shared/network';
import type { PanelId } from '@pmodules/App/panels';

export type SpaceAreaView = {
  /** What the builder reads of the area, by query: read again, wherever it is shown, when the area is written. */
  queries: readonly (keyof BuilderQueriesMap)[];
  /** Where the area is worked on — and the space permission it takes: where who writes it is followed to. */
  at: { panel: PanelId; section?: string; needs: string };
};

/** Each thing a space keeps beside its documents, and where the builder shows it. */
export const SPACE_AREA_VIEWS: Record<SpaceArea, SpaceAreaView> = {
  actions: {
    queries: ['SpaceActions', 'SpaceActionTasks'],
    at: { panel: 'server', section: 'actions', needs: 'spaceCode' }
  },
  connectors: {
    queries: ['SpaceConnectors'],
    at: { panel: 'server', section: 'connectors', needs: 'spaceCode' }
  },
  credentials: {
    queries: ['SpaceCredentials'],
    at: { panel: 'server', section: 'credentials', needs: 'spaceManage' }
  },
  data: {
    queries: ['SpaceData', 'SpaceStorage'],
    at: { panel: 'server', section: 'data', needs: 'spaceContent' }
  },
  domains: {
    queries: ['SpaceDeployments', 'SpaceMaintenance', 'SpaceSecurity'],
    at: { panel: 'settings', section: 'domains', needs: 'spaceManage' }
  },
  functions: {
    queries: ['SpaceFunctions', 'SpaceActionTasks', 'SpaceStorage'],
    at: { panel: 'server', section: 'functions', needs: 'spaceCode' }
  },
  resources: {
    queries: ['SpaceResources'],
    at: { panel: 'assets', section: 'files', needs: 'spaceContent' }
  },
  runtime: {
    queries: ['SpaceRuntime'],
    at: { panel: 'server', section: 'runtime', needs: 'spaceCode' }
  },
  skills: {
    queries: ['SpaceInstructions'],
    at: { panel: 'server', section: 'skills', needs: 'spaceCode' }
  },
  storage: {
    queries: ['SpaceCdns', 'SpaceStorage'],
    at: { panel: 'server', section: 'storage', needs: 'spaceContent' }
  }
};
