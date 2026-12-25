import { createServer } from 'node:http';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { projectMark } from '@plitzi/sdk-shared/project';

import { doctorProjectEachTest, findingOf, project, run, write } from './tests/doctorProject';

import type { Server } from 'node:http';

vi.mock('../commands/browser/browser', () => ({ browserInUse: () => Promise.resolve({ said: 'a browser' }) }));

let server: Server | undefined;

/** This project's server, answering `/health` with `advice` — recorded where `npm start` records it. */
const serving = async (advice: unknown): Promise<void> => {
  const health = { Server: 'site', Instance: projectMark(project), advice };
  server = createServer((_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(health));
  });
  const listening = server;
  // Any free port: nothing else asks for this one.
  await new Promise<void>(resolve => listening.listen(0, '127.0.0.1', resolve));
  const address = listening.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  await write('tmp/dev-server.json', JSON.stringify({ name: 'site', port, url: `http://127.0.0.1:${String(port)}` }));
};

const advice = { code: 'csp-would-refuse', message: 'A plugin', fix: 'Allow it', times: 2, lastAt: '2026-01-01' };

describe('what the project’s running server says is worth changing', () => {
  doctorProjectEachTest();
  afterEach(() => {
    server?.close();
    server = undefined;
  });

  it('is a warning each, with its fix and where it was met', async () => {
    await serving([{ ...advice, at: '/a.js:3', file: 'src/config/serverOptions.ts' }]);

    expect(findingOf(await run(), 'csp-would-refuse')).toEqual({
      area: 'server',
      severity: 'warning',
      code: 'csp-would-refuse',
      message: 'A plugin — /a.js:3',
      file: 'src/config/serverOptions.ts',
      fix: 'Allow it'
    });
  });

  // The server reads the same layout: said by both, one problem would be two.
  it('leaves what the layout check says to it, and what is no advice out', async () => {
    await serving([{ ...advice, code: 'data-not-json' }, { code: 'half' }, 'words']);

    expect((await run()).findings.filter(finding => finding.area === 'server')).toEqual([]);
  });

  it('says a server that is not running as a note, never a problem', async () => {
    const report = await run();

    expect(findingOf(report, 'server-not-running')).toMatchObject({ severity: 'info' });
    expect(report.ok).toBe(true);
  });
});
