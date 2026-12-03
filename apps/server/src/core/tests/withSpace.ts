import type { SpaceAdapter } from '@plitzi/sdk-kernel/types';

/** Adapters with more of their space: what a test reads beside the documents `createJsonAdapters` serves. */
export const withSpace = <T extends { space: object }>(adapters: T, space: SpaceAdapter): T => ({
  ...adapters,
  space: { ...adapters.space, ...space }
});
