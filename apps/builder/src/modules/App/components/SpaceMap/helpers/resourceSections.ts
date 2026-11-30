import type { SpaceMapResourceKind } from '@plitzi/sdk-authoring';

/** Where the builder keeps or configures each kind of resource, by its section of the Server view. */
export const RESOURCE_SECTIONS: Partial<Record<SpaceMapResourceKind, string>> = {
  code: 'functions',
  connector: 'connectors',
  database: 'credentials',
  email: 'credentials'
};
