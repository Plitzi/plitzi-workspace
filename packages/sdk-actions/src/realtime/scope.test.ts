import { describe, expect, it } from 'vitest';

import { adapterTopic } from './hub';
import { realtimeScope } from './scope';

describe('a tenant’s realtime', () => {
  it('is under its space and its tenant: one topic name, two tenants, two channels', () => {
    expect(adapterTopic({ spaceId: 7, environment: 'production', tenant: 'a' }, 'orders')).toBe(
      '7/production/t~a/orders'
    );
    expect(adapterTopic({ spaceId: 7, environment: 'production', tenant: 'b' }, 'orders')).not.toBe(
      adapterTopic({ spaceId: 7, environment: 'production', tenant: 'a' }, 'orders')
    );
    // A space that serves no tenants keeps the channels it always had.
    expect(adapterTopic({ spaceId: 7, environment: 'production' }, 'orders')).toBe('7/production/orders');
    expect(realtimeScope({ spaceId: 7, environment: 'main', tenant: 'a' })).toBe('7:main:t~a');
  });
});
