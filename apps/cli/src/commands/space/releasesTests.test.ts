import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

/** `plitzi space snapshot` and `plitzi space publish` beside the space's own tests: waited for, told, or gone past. */

type Asked = { path: string; body: Record<string, unknown> };

const platform = vi.hoisted(() => ({
  asked: [] as Asked[],
  answers: [] as { status: number; data: unknown }[]
}));
const said = { out: '', err: '' };

vi.mock('../../account/session', async importOriginal => ({
  ...(await importOriginal<typeof import('../../account/session')>()),
  authorizedRequest: (_connection: unknown, path: string, { body }: { body: string }) => {
    platform.asked.push({ path, body: JSON.parse(body) as Record<string, unknown> });

    return Promise.resolve({ ok: true, value: { reply: platform.answers.shift() } });
  }
}));
vi.mock('../account/account', async importOriginal => ({
  ...(await importOriginal<typeof import('../account/account')>()),
  connectToSpace: () => Promise.resolve({ space: { id: 3 } })
}));

const { publish, snapshot } = await import('./releases');

const PLAYING: TestsStanding = { state: 'playing', total: 3, journeys: 2, played: 1, failures: [] };

const refused = (code: string, status: number, error: string) => ({ status, data: { error, code, standing: PLAYING } });

beforeEach(() => {
  vi.useFakeTimers();
  platform.asked = [];
  platform.answers = [];
  said.out = '';
  said.err = '';
  vi.spyOn(console, 'log').mockImplementation((line: string) => {
    said.out += `${line}\n`;
  });
  vi.spyOn(console, 'error').mockImplementation((line: string) => {
    said.err += `${line}\n`;
  });
  process.exitCode = undefined;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe('a version beside the space’s own tests', () => {
  it('is kept whatever they come to, saying how they stand', async () => {
    const kept = { environment: 'production', revision: 4, tests: { ...PLAYING, state: 'passed' } };
    platform.answers = [{ status: 201, data: { snapshot: kept } }];
    await snapshot({ message: 'Spring' });

    expect(process.exitCode).toBeUndefined();
    expect(said.out).toContain('Its 3 tests pass.');
  });

  it('is published once they pass: asked again while they are played, each step said once', async () => {
    const waits = refused('SPACE_TESTS_PLAYING', 409, 'Not yet');
    platform.answers = [waits, waits, refused('SPACE_TESTS_FAILED', 422, 'test "opens" (Opens) fails')];
    const done = publish('example.com', {});
    await vi.runAllTimersAsync();
    await done;

    expect(platform.asked).toHaveLength(3);
    expect(said.err.match(/Its tests are being played: 1 of 2\./gu)).toHaveLength(1);
    expect(process.exitCode).toBe(1);
    expect(said.err).toContain('test "opens" (Opens) fails');
    expect(said.err).toContain('--despite-tests');
  });

  it('carries why it goes on without them', async () => {
    platform.answers = [refused('PLAN_REQUIRED', 402, 'Not in the plan')];
    await publish('example.com', { despiteTests: 'Closed today' });

    expect(platform.asked[0]?.body).toMatchObject({ despiteTests: 'Closed today' });
    expect(said.err).not.toContain('--despite-tests');
  });
});
