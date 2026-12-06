import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { createPool, execute, selectRows } from '@plitzi/sdk-kernel/mysql';

import { operate } from './operate';

import type { OperateIo } from './operate';

/** A run of the command, what it said and how it exited — `answers`, what a person types, each in turn, when asked. */
const run = async (argv: string[], env: NodeJS.ProcessEnv = {}, answers?: string[]) => {
  const out: string[] = [];
  const err: string[] = [];
  const asked: string[] = [];
  const io: OperateIo = {
    out: line => out.push(line),
    err: line => err.push(line),
    env,
    ...(answers ? { ask: question => (asked.push(question), Promise.resolve(answers.shift() ?? '')) } : {})
  };
  const code = await operate(argv, io);

  return { code, out: out.join('\n'), err: err.join('\n'), asked };
};

const folder = mkdtempSync(path.join(tmpdir(), 'plitzi-operate-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe('plitzi-server maintenance', () => {
  it('begins it with the operator’s way through, says it, and ends it', async () => {
    const file = ['--file', path.join(folder, 'maintenance.json')];

    const on = await run(['maintenance', 'on', '--message', 'Release 0.40', '--by', 'pipeline', ...file]);
    expect(on.code).toBe(0);
    expect(on.out).toMatch(/Under maintenance — file .*maintenance\.json/);
    expect(on.out).toMatch(/\?plitzi-maintenance=[\w-]{20,}/);

    const status = await run(['maintenance', 'status', '--json', ...file]);
    const said = JSON.parse(status.out) as { state: Record<string, unknown> };
    expect(said.state).toMatchObject({ on: true, message: 'Release 0.40', by: 'pipeline' });
    // The operator's token is said once, as it began, and never again — not even hashed.
    expect(said.state).not.toHaveProperty('bypass');

    expect((await run(['maintenance', 'off', ...file])).code).toBe(0);
    expect((await run(['maintenance', 'status', ...file])).out).toMatch(/^Not under maintenance/);
  });

  it('asks a person step by step — what visitors read, until when, by whom — and writes nothing until they agree', async () => {
    const file = ['--file', path.join(folder, 'asked.json')];

    const declined = await run(['maintenance', ...file], { USER: 'ana' }, ['Moving the oven', 'soon', '2h', '', 'n']);
    expect(declined.out).toMatch(/^Not under maintenance/);
    expect(declined.err).toMatch(/or a while from now \(30m, 2h, 1d\), not "soon"/);
    expect(declined.asked.at(-1)).toMatch(/"Moving the oven", until .*, by ana\?/);
    expect(declined.out).toMatch(/Nothing changed\.$/);
    expect((await run(['maintenance', 'status', ...file])).out).toMatch(/^Not under maintenance/);

    const begun = await run(['maintenance', ...file], {}, ['Moving the oven', '30m', 'pipeline', 'y']);
    expect(begun.out).toMatch(/\?plitzi-maintenance=[\w-]{20,}/);
    expect((await run(['maintenance', 'status', ...file])).out).toMatch(/until .*, by pipeline — "Moving the oven"/);

    const kept = await run(['maintenance', ...file], {}, ['']);
    expect(kept.out).toMatch(/Left under maintenance\.$/);
    expect((await run(['maintenance', ...file], {}, ['yes'])).out).toMatch(/Out of maintenance/);
  });

  it('asks nothing where nobody can answer, saying what to write', async () => {
    expect(await run(['maintenance', '--file', path.join(folder, 'pipeline.json')])).toMatchObject({
      code: 2,
      err: expect.stringMatching(/needs on, off or status/) as string
    });
  });

  it('says a maintenance the environment set, which neither the command nor a person ends', async () => {
    const env = { PLITZI_MAINTENANCE: 'on', PLITZI_MAINTENANCE_MESSAGE: 'Release 0.41' };
    const file = ['--file', path.join(folder, 'env.json')];

    expect((await run(['maintenance', 'status', ...file], env)).out).toMatch(
      /^Under maintenance since .*by PLITZI_MAINTENANCE — "Release 0.41" \(environment variable PLITZI_MAINTENANCE\)/
    );
    expect(await run(['maintenance', 'off', ...file], env)).toMatchObject({
      code: 1,
      err: expect.stringMatching(/set PLITZI_MAINTENANCE=off, or remove it, and deploy again/) as string
    });
    const asked = await run(['maintenance', ...file], env, []);
    expect(asked.asked).toEqual([]);
    expect(asked.out).toMatch(/Set by the deployment's environment/);
  });

  it('refuses an end that is no date, and a command it does not have', async () => {
    const file = ['--file', path.join(folder, 'other.json')];

    expect(await run(['maintenance', 'on', '--until', 'soon', ...file])).toMatchObject({ code: 1 });
    expect(await run(['maintenance', 'pause', ...file])).toMatchObject({ code: 2 });
    expect(await run([])).toMatchObject({ code: 2 });
  });
});

describe('plitzi-server edge purge', () => {
  it('says what it needs — the hosts, and the layers the environment names — before it asks any', async () => {
    expect(await run(['edge', 'purge'])).toMatchObject({
      code: 2,
      err: expect.stringMatching(/needs the hosts whose copies to drop/) as string
    });
    expect(await run(['edge', 'purge', 'shop.example'])).toMatchObject({
      code: 2,
      err: expect.stringMatching(/No edge is named: set PLITZI_EDGE_PURGE/) as string
    });
    expect(await run(['edge', 'purge', 'shop.example'], { PLITZI_EDGE_PURGE: 'cloudflare' })).toMatchObject({
      code: 1,
      err: expect.stringMatching(/needs PLITZI_EDGE_CLOUDFLARE_ZONE/) as string
    });
  });
});

const MYSQL = `mysql://${process.env.MYSQL_USER ?? 'user'}:${process.env.MYSQL_PASSWORD ?? 'password'}@${process.env.MYSQL_HOST ?? '127.0.0.1'}:${process.env.MYSQL_PORT ?? '33006'}/${process.env.MYSQL_TEST_DATABASE ?? 'plitzi_example'}`;
const PREFIX = `itest_operate_${String(process.pid)}_`;

const reachable = async (): Promise<boolean> => {
  try {
    const pool = await createPool({ url: MYSQL, tablePrefix: '' });
    await execute(pool, 'SELECT 1');
    await pool.end();

    return true;
  } catch {
    return false;
  }
};

describe.skipIf(!(await reachable()))('plitzi-server migrate, against a real database', () => {
  const args = ['--mysql', MYSQL, '--auth-prefix', `${PREFIX}a_`, '--jobs-prefix', `${PREFIX}j_`];

  afterAll(async () => {
    const pool = await createPool({ url: MYSQL, tablePrefix: '' });
    const tables = await selectRows<{ name: string }>(
      pool,
      'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE ?',
      [`${PREFIX}%`]
    );
    await execute(pool, 'SET FOREIGN_KEY_CHECKS = 0');
    for (const { name } of tables) {
      await execute(pool, `DROP TABLE \`${name}\``);
    }
    await pool.end();
  });

  it('says what is pending (exit 1), shows the SQL, applies it, and is current after (exit 0)', async () => {
    const before = await run(['migrate', 'status', '--json', ...args]);
    expect(before.code).toBe(1);
    expect(JSON.parse(before.out)).toMatchObject({
      pending: true,
      schemas: [
        { schema: 'auth', version: 0 },
        { schema: 'jobs', version: 0 }
      ]
    });

    const plan = await run(['migrate', 'plan', ...args]);
    expect(plan.code).toBe(0);
    expect(plan.out).toContain(`CREATE TABLE IF NOT EXISTS \`${PREFIX}a_account\``);
    expect(plan.out).toContain(`CREATE TABLE IF NOT EXISTS \`${PREFIX}j_action_jobs\``);

    const apply = await run(['migrate', 'apply', ...args]);
    expect(apply).toMatchObject({ code: 0 });
    expect(apply.out).toMatch(/auth: migrated 0 → \d+/);
    expect(apply.out).toMatch(/jobs: migrated 0 → \d+/);

    expect((await run(['migrate', 'status', ...args])).code).toBe(0);
    expect((await run(['migrate', 'apply', ...args])).out).toMatch(/auth: version \d+ — nothing to apply/);
    expect((await run(['migrate', 'plan', ...args])).out).toContain('-- auth: nothing to apply');
  });

  it('asks for what it needs to know: the database, and which schemas', async () => {
    expect(await run(['migrate', 'status', '--auth'])).toMatchObject({ code: 2 });
    expect((await run(['migrate', 'status', '--mysql', MYSQL])).err).toContain('needs the schemas');
  });
});
