import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

import { PORTS } from '../launchConfig';

/**
 * The SDK as npm ships it, and a page that loads it as a person installing it would: a static server, with nothing
 * behind it. `/` is that page (`bundle/index.html`); `/sdk-assets/` the SDK's built files (`apps/sdk/dist`); every
 * other path answers 404, as a host with no Plitzi server does — what the SDK asks of one, a spec sees refused.
 */

const PAGE = path.resolve(import.meta.dirname, '../bundle/index.html');
const SDK_DIST = path.resolve(import.meta.dirname, '../../apps/sdk/dist');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml'
};

const fileOf = (urlPath: string): string | undefined => {
  if (urlPath === '/' || urlPath === '/index.html') {
    return PAGE;
  }

  if (!urlPath.startsWith('/sdk-assets/')) {
    return undefined;
  }

  const file = path.resolve(SDK_DIST, urlPath.slice('/sdk-assets/'.length));

  // Never outside the SDK's build, whatever the URL claims.
  return file.startsWith(SDK_DIST + path.sep) ? file : undefined;
};

createServer((req, res) => {
  const file = fileOf(decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname));
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');

    return;
  }

  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(PORTS.bundle, '127.0.0.1', () => {
  console.log(`[bundle] http://127.0.0.1:${String(PORTS.bundle)}/`);
});
