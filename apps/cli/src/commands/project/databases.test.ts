import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { projectMark } from '@plitzi/sdk-shared/project';

import {
  installedSchemaVersions,
  pendingFrom,
  pendingSchemas,
  pendingText,
  schemasOf,
  staleServerOf,
  staleText
} from './databases';

import type { Server } from 'node:http';

const folders: string[] = [];
const servers: Server[] = [];

afterEach(() => {
  folders.splice(0).forEach(folder => rmSync(folder, { recursive: true, force: true }));
  servers.splice(0).forEach(server => server.close());
});

/** A server on a free port answering `/health` with `answer` — or, given none, taking the connection and never answering. */
const listening = (answer?: Record<string, unknown>): Promise<number> =>
  new Promise(resolve => {
    const server = createServer((_request, response) => {
      if (answer) {
        response.setHeader('content-type', 'application/json');
        response.end(JSON.stringify(answer));
      }
    });
    servers.push(server);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(typeof address === 'object' && address ? address.port : 0);
    });
  });

/** Where the project's last start says it serves, as `npm start` writes it. */
const recordServer = (root: string, port: number): void => {
  mkdirSync(path.join(root, 'tmp'), { recursive: true });
  writeFileSync(
    path.join(root, 'tmp', 'dev-server.json'),
    JSON.stringify({ port, url: `http://127.0.0.1:${String(port)}` })
  );
};

/** A project with a release of each package installed, each saying the version its `schemas` export needs. */
const projectWith = (versions: { kernel?: number; actions?: number }): string => {
  const root = mkdtempSync(path.join(tmpdir(), 'plitzi-schemas-'));
  folders.push(root);
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'shop', type: 'module' }));
  const installed = (name: string, constant: string, version: number) => {
    const dir = path.join(root, 'node_modules', '@plitzi', name);
    mkdirSync(path.join(dir, 'dist', 'schemas'), { recursive: true });
    writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: `@plitzi/${name}`, type: 'module', exports: { './*': { default: './dist/*/index.mjs' } } })
    );
    writeFileSync(path.join(dir, 'dist', 'schemas', 'index.mjs'), `export const ${constant} = ${String(version)};\n`);
  };
  if (versions.kernel !== undefined) {
    installed('sdk-kernel', 'AUTH_SCHEMA_VERSION', versions.kernel);
  }
  if (versions.actions !== undefined) {
    installed('sdk-actions', 'JOB_SCHEMA_VERSION', versions.actions);
  }

  return root;
};

describe('the databases of a project’s servers', () => {
  it('are read off /health — and none of a server that keeps none, or an older one that does not say', () => {
    expect(
      schemasOf({
        status: 'ok',
        schemas: [
          { component: 'sdk-server-auth', version: 8, latest: 8, migrates: true, stores: 1 },
          { component: 'broken', version: 'eight' }
        ]
      })
    ).toEqual([{ component: 'sdk-server-auth', version: 8, latest: 8, migrates: true }]);
    expect(schemasOf({ status: 'ok' })).toEqual([]);
    expect(schemasOf(null)).toEqual([]);
  });

  it('need what the packages installed now say — a package not installed says nothing', async () => {
    expect(await installedSchemaVersions(projectWith({ kernel: 9, actions: 2 }))).toEqual({
      'sdk-server-auth': 9,
      'sdk-actions-jobs': 2
    });
    expect(await installedSchemaVersions(projectWith({ kernel: 9 }))).toEqual({ 'sdk-server-auth': 9 });
  });

  // What `plitzi upgrade` says once it installed a release whose stores migrate further than the server running.
  it('are behind where the installed release needs more: a restart where the server migrates, its SQL first where not', () => {
    const pending = pendingFrom(
      [
        {
          port: 3000,
          schemas: [
            { component: 'sdk-server-auth', version: 8, latest: 8, migrates: true },
            { component: 'sdk-actions-jobs', version: 1, latest: 1, migrates: false }
          ]
        }
      ],
      { 'sdk-server-auth': 9, 'sdk-actions-jobs': 1 }
    );

    expect(pending).toEqual([
      {
        component: 'sdk-server-auth',
        what: 'the accounts and sessions (MySQL)',
        port: 3000,
        at: 8,
        needs: 9,
        migrates: true
      }
    ]);
    expect(pendingText(pending[0])).toContain('migrated by the server as it starts — restart the one on :3000');

    const manual = pendingFrom(
      [{ port: 3000, schemas: [{ component: 'sdk-actions-jobs', version: 1, latest: 1, migrates: false }] }],
      { 'sdk-actions-jobs': 2 }
    );

    expect(manual[0].apply).toBe('mysqlJobSchemaStatements(tablePrefix, 1) from @plitzi/sdk-actions/mysql');
    expect(pendingText(manual[0])).toContain('it refuses to start until then');
  });

  it('are up to date where the server is at what both it and the installed packages need', () => {
    expect(
      pendingFrom(
        [{ port: 3000, schemas: [{ component: 'sdk-server-auth', version: 9, latest: 9, migrates: true }] }],
        {
          'sdk-server-auth': 9
        }
      )
    ).toEqual([]);
  });

  it('are read from the server its last start recorded — when it says it serves this folder', async () => {
    const root = projectWith({ kernel: 9 });
    recordServer(
      root,
      await listening({
        Instance: projectMark(root),
        schemas: [{ component: 'sdk-server-auth', version: 8, latest: 8, migrates: true, stores: 1 }]
      })
    );

    expect(await pendingSchemas(root)).toMatchObject({ servers: 1, pending: [{ at: 8, needs: 9, migrates: true }] });
  });

  // A run upgraded with its server running: pages drawn by the old packages, hydrated by the new — said nowhere.
  it('say a running server keeps the packages it started with, against the ones installed since', async () => {
    const root = projectWith({ kernel: 9 });
    const server = path.join(root, 'node_modules', '@plitzi', 'sdk-server');
    mkdirSync(server, { recursive: true });
    writeFileSync(
      path.join(server, 'package.json'),
      JSON.stringify({ name: '@plitzi/sdk-server', version: '0.39.35' })
    );
    const port = await listening({ Instance: projectMark(root), Version: 'v0.39.33', schemas: [] });
    recordServer(root, port);

    const { stale } = await pendingSchemas(root);
    expect(stale).toEqual({ port, runs: '0.39.33', installed: '0.39.35' });
    expect(staleText({ port: 3000, runs: '0.39.33', installed: '0.39.35' })).toContain(
      'the server on :3000 runs 0.39.33 and 0.39.35 is installed: restart it'
    );
    expect(staleServerOf(3000, { Version: 'v0.39.35' }, '0.39.35')).toBeUndefined();
    // An older server that says no version, or nothing installed to set it beside: nothing to tell.
    expect(staleServerOf(3000, { Version: 'unknown' }, '0.39.35')).toBeUndefined();
    expect(staleServerOf(3000, { Version: 'v0.39.33' }, undefined)).toBeUndefined();
  });

  it('are nobody’s to read with no record, another folder’s server, or one that never answers — never waited out', async () => {
    const root = projectWith({ kernel: 9 });

    expect(await pendingSchemas(root)).toEqual({ servers: 0, pending: [] });

    recordServer(root, await listening({ Instance: 'another-folder', schemas: [] }));
    expect(await pendingSchemas(root)).toEqual({ servers: 0, pending: [] });

    recordServer(root, await listening());
    const started = Date.now();
    expect(await pendingSchemas(root)).toEqual({ servers: 0, pending: [] });
    expect(Date.now() - started).toBeLessThan(4000);
  });
});
