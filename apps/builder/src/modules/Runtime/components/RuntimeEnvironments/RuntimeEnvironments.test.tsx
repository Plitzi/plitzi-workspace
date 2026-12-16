import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import RuntimeEnvironments from './RuntimeEnvironments';

import type { SpaceRuntimeEnvironment } from '@plitzi/sdk-shared';

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: vi.fn() }) }));
vi.mock('@plitzi/plitzi-ui/Modal', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Modal')>()),
  useModal: () => ({ showDialog: vi.fn() })
}));
vi.mock('../RuntimePower', () => ({ default: () => null }));
vi.mock('../RuntimeSize', () => ({ default: () => null }));

const runtime = (extra: Partial<SpaceRuntimeEnvironment>): SpaceRuntimeEnvironment => ({
  environment: 'production',
  revision: 4,
  digest: 'abcdef0123456789',
  status: 'starting',
  error: null,
  stoppedReason: null,
  idleStopsAt: null,
  endpoints: [],
  tasks: [],
  startedAt: null,
  size: 'micro',
  tooSmall: null,
  waitingFor: null,
  ...extra
});

/** A runtime waiting for its code reads as waiting, and says why: never only "Starting" while Plitzi is closed. */
describe('RuntimeEnvironments', () => {
  it('says why a runtime starting waits for its code, since when and how many times it asked', () => {
    render(
      <RuntimeEnvironments
        environments={[runtime({ waitingFor: { reason: 'platform-maintenance', since: 1_797_000_000, attempts: 7 } })]}
        sizes={[]}
        idleMinutes={0}
        onChange={() => Promise.resolve()}
      />
    );

    expect(screen.getByText('Waiting to start')).toBeTruthy();
    expect(screen.getByText(/Waiting for its code: Plitzi is under maintenance — since .+, 7 tries\./)).toBeTruthy();
  });

  it('says nothing of a wait while it waits for nothing', () => {
    render(
      <RuntimeEnvironments environments={[runtime({})]} sizes={[]} idleMinutes={0} onChange={() => Promise.resolve()} />
    );

    expect(screen.getByText('Starting')).toBeTruthy();
    expect(screen.queryByText(/Waiting for its code/)).toBeNull();
  });
});
