import { describe, expect, it } from 'vitest';

import { refuseLooseEngineConfig } from './movedConfig';

describe('the space’s lookups given where they were', () => {
  it('is refused, naming where they go now', () => {
    expect(() => refuseLooseEngineConfig({ action: { lookups: {} }, connectors: {} }, 'createWorker')).toThrow(
      'createWorker does not take action.lookups, connectors: action.lookups is adapters.space: action, actions, ' +
        'scheduled, credential, connector, functions, pluginFunctions, data, flags'
    );
    expect(() => refuseLooseEngineConfig({ connectors: {} }, 'createWorker')).toThrow(
      'connectors is adapters.space: connector, credential'
    );
  });

  it('lets an engine configured by behaviour and stores through', () => {
    expect(() =>
      refuseLooseEngineConfig({ action: { kv: {}, jobs: false }, realtime: false }, 'createWorker')
    ).not.toThrow();
  });
});
