import { createPageServer } from '../server/pageServer';
import { resolveServices } from '../services/resolve';

import type { SSRPageServerConfig, SSRServer } from '../../types';
import type { PipelineExtensions } from '../http/pageContext';

/**
 * A page server answered by the identity adapters a test gives it itself (`getUser`, `authenticate`, `endSessions`,
 * `exchangeCredential`) — what `createServer` makes of `adapters.users`. For a test of a stage that reads them, not of
 * the input a deployment gives.
 */
export const pageServerWith = (config: SSRPageServerConfig, extensions?: PipelineExtensions): SSRServer =>
  createPageServer(config, resolveServices(config), extensions);
