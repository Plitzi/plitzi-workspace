import { describe, expect, it, vi } from 'vitest';

import { resolveRscEndpoint, resolveServices } from './resolve';

import type { SSRServerConfig } from '../../types';
import type { SpaceAdapter } from '@plitzi/sdk-kernel/types';

const config = (overrides: Partial<SSRServerConfig> = {}, space: SpaceAdapter = {}): SSRServerConfig => ({
  adapters: { space: { document: vi.fn(), resolve: vi.fn(), ...space } },
  ...overrides
});

describe('resolveServices', () => {
  it('turns RSC on when the space gives rscData and off when it is not', () => {
    expect(resolveServices(config({}, { rscData: vi.fn() })).rsc).toBe(true);
    expect(resolveServices(config()).rsc).toBe(false);
  });
});

describe('resolveRscEndpoint', () => {
  it('publishes the configured path when the endpoint is mounted', () => {
    expect(resolveRscEndpoint(config({}, { rscData: vi.fn() }))).toBe('/_rsc');
    expect(resolveRscEndpoint(config({ rsc: { path: '/_data' } }, { rscData: vi.fn() }))).toBe('/_data');
  });

  it('publishes nothing without an adapter, with rsc disabled, or with the service switched off', () => {
    expect(resolveRscEndpoint(config())).toBeUndefined();
    expect(resolveRscEndpoint(config({ rsc: { enabled: false } }, { rscData: vi.fn() }))).toBeUndefined();
    expect(resolveRscEndpoint(config({ services: { rsc: false } }, { rscData: vi.fn() }))).toBeUndefined();
  });
});
