import { describe, expect, it } from 'vitest';

import { MOVED_BASE_OPTIONS, refuseLooseAdapters, refuseMovedOptions } from './movedConfig';

describe('an adapter given where it used to be', () => {
  it('is refused, naming where each goes now', () => {
    const loose = { getSpaceDeployment: () => undefined, meter: () => undefined, saveSchema: () => undefined };

    expect(() => refuseLooseAdapters(loose, 'createServer')).toThrow(
      "createServer's adapters do not take getSpaceDeployment, meter, saveSchema: getSpaceDeployment is " +
        'adapters.space.resolve, meter is adapters.metering.meter, saveSchema is adapters.authoring.schema.save.'
    );
  });

  it('lets adapters given by subject through', () => {
    expect(() => refuseLooseAdapters({ space: {}, authoring: {}, metering: {} }, 'createServer')).not.toThrow();
  });
});

describe('an option given where it used to be', () => {
  it('is refused, naming where each goes now', () => {
    expect(() =>
      refuseMovedOptions({ frameOptions: 'DENY', cacheTtlMs: 0, port: 1 }, MOVED_BASE_OPTIONS, 'createWorker')
    ).toThrow(
      'createWorker does not take frameOptions, cacheTtlMs: frameOptions is security.frameOptions, cacheTtlMs is cache.ttlMs.'
    );
  });
});
