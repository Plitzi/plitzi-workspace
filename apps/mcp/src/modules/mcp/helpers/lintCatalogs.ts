import { connectorFieldsOf, dataFilesReader } from '@plitzi/sdk-authoring';

import { pluginTypesOf } from './space';

import type { Space } from './space';
import type { LintCatalogs } from '@plitzi/sdk-authoring';

/**
 * What a space's documents are read with, wherever this server reads them. The deployment's own plugins are types too;
 * without them every one of them reads as a typo. What each connector declares of its records, and the space's data
 * files, are what the page's bindings are held to.
 */
export const catalogsOf = (
  space: Space
): { pluginTypes: string[] } & Pick<LintCatalogs, 'connectorFields' | 'serverData'> => ({
  pluginTypes: pluginTypesOf(space),
  connectorFields: connectorFieldsOf(space.connectors),
  ...(space.data ? { serverData: dataFilesReader(space.data.files) } : {})
});
