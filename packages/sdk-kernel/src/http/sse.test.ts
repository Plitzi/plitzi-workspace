import http2 from 'node:http2';

import { describe, expect, it } from 'vitest';

import { openEventStream } from './sse';
import { unusedPort } from './unusedPort';

import type { RawResponse } from './buildResponseHelpers';

describe('openEventStream', () => {
  // HTTP/2 has no `Connection`: Node dropped the header and printed `UnsupportedWarning` in every terminal with TLS.
  it('answers over HTTP/2 with nothing Node warns of', async () => {
    const warnings: string[] = [];
    const heard = (warning: Error): void => {
      warnings.push(warning.message);
    };
    process.on('warning', heard);
    const server = http2.createServer((_req, res) => {
      // The kernel hands its handler Node's HTTP/2 response the same way (`transports.ts`): the two types differ in one key.
      openEventStream(res as unknown as RawResponse, { onAbort: () => undefined, retryMs: 1000 }).close();
    });
    const port = await unusedPort();
    await new Promise<void>(resolve => server.listen(port, '127.0.0.1', resolve));
    const client = http2.connect(`http://127.0.0.1:${String(port)}`);
    const body = await new Promise<string>((resolve, reject) => {
      const request = client.request({ ':path': '/' });
      let said = '';
      request.setEncoding('utf8');
      request.on('data', (chunk: string) => (said += chunk));
      request.on('end', () => resolve(said));
      request.on('error', reject);
      request.end();
    });
    // A warning is emitted on the next tick.
    await new Promise(resolve => setImmediate(resolve));
    client.close();
    server.close();
    process.off('warning', heard);

    expect(body).toContain('retry: 1000');
    expect(warnings).toEqual([]);
  });
});
