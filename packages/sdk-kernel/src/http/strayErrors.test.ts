import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { isStraySocketError } from './strayErrors';

const failed = (code: string, syscall: string) => Object.assign(new Error(`${syscall} ${code}`), { code, syscall });

describe('isStraySocketError', () => {
  it('knows a connection that failed, whoever ended it', () => {
    expect(isStraySocketError(failed('ECONNRESET', 'read'))).toBe(true);
    expect(isStraySocketError(failed('ENOTFOUND', 'getaddrinfo'))).toBe(true);
    expect(
      isStraySocketError(new AggregateError([failed('ENETUNREACH', 'connect'), failed('ETIMEDOUT', 'connect')]))
    ).toBe(true);
  });

  it('takes nothing else for one: a bug, a port taken, a file, a closed output, several errors with one of those', () => {
    expect(isStraySocketError(new TypeError('x is undefined'))).toBe(false);
    expect(isStraySocketError(failed('EADDRINUSE', 'listen'))).toBe(false);
    expect(isStraySocketError(failed('EADDRNOTAVAIL', 'listen'))).toBe(false);
    expect(isStraySocketError(failed('ENOENT', 'open'))).toBe(false);
    expect(isStraySocketError(failed('EPIPE', 'write'))).toBe(false);
    expect(isStraySocketError(new AggregateError([failed('ECONNRESET', 'read'), new Error('ours')]))).toBe(false);
    expect(isStraySocketError(new AggregateError([]))).toBe(false);
    expect(isStraySocketError('ECONNRESET')).toBe(false);
  });
});

/** A process of its own, which only an uncaught error can end. */
const processWith = (thrown: string) =>
  new Promise<{ code: number | null; said: string }>((resolve, reject) => {
    const module = pathToFileURL(new URL('./strayErrors.ts', import.meta.url).pathname).href;
    const child = spawn(process.execPath, [
      '--conditions=@plitzi/source',
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `const { outliveStraySocketErrors } = await import(${JSON.stringify(module)});
       outliveStraySocketErrors();
       setTimeout(() => { throw ${thrown}; }, 0);
       setTimeout(() => { console.log('still serving'); process.exit(0); }, 50);`
    ]);
    let said = '';
    child.stdout.on('data', (chunk: Buffer) => (said += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (said += chunk.toString()));
    child.on('error', reject);
    child.on('close', code => {
      resolve({ code, said });
    });
  });

describe('a server with an error nobody caught', () => {
  it('goes on past a connection’s, saying it', async () => {
    const { code, said } = await processWith(
      "Object.assign(new Error('gone'), { code: 'ECONNRESET', syscall: 'read' })"
    );

    expect(said).toContain('the server goes on');
    expect(said).toContain('still serving');
    expect(code).toBe(0);
  });

  it('ends by any other, saying it', async () => {
    const { code, said } = await processWith("new TypeError('ours')");

    expect(said).toContain('TypeError: ours');
    expect(said).not.toContain('still serving');
    expect(code).toBe(1);
  });
});
