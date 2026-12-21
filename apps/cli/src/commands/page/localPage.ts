import { readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

/**
 * A page of this machine, as a file — what an agent was handed, saved — served from its folder on 127.0.0.1 so the
 * browser loads it as a site: its stylesheets, scripts and pictures beside it, and their rules readable (a file
 * opened as `file://` keeps every other file's rules from the page).
 */

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf'
};

export interface LocalPage {
  /** Where the browser opens it. */
  url: string;
  close: () => Promise<void>;
}

/** The file a page import was given, when it is one: an `.html` of this machine. */
export const localPageFile = async (address: string): Promise<string | undefined> => {
  const file = path.resolve(address);
  const found = await stat(file).catch(() => undefined);

  return found?.isFile() && /\.html?$/i.test(file) ? file : undefined;
};

/** The path a request asks for, or none when it does not decode — `100%.png` written with its `%` as it is. */
const askedPath = (url: string | undefined): string | undefined => {
  try {
    return decodeURIComponent(new URL(url ?? '/', 'http://local').pathname);
  } catch {
    return undefined;
  }
};

/** Serves `file`'s folder — nothing above it — on a port of its own choosing on 127.0.0.1. */
export const serveLocalPage = async (file: string): Promise<LocalPage> => {
  const root = path.dirname(file);
  const server = http.createServer((request, response) => {
    const asked = askedPath(request.url);
    // Thrown out of here it was nobody's to catch, and one wrong address in the page ended the whole command.
    if (asked === undefined) {
      response.writeHead(400).end();

      return;
    }

    const target = path.resolve(root, `.${asked}`);
    const relative = path.relative(root, target);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      response.writeHead(403).end();

      return;
    }

    readFile(target).then(
      body => {
        response.writeHead(200, {
          'content-type': TYPES[path.extname(target).toLowerCase()] ?? 'application/octet-stream'
        });
        response.end(body);
      },
      () => {
        response.writeHead(404).end();
      }
    );
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;

  return {
    url: `http://127.0.0.1:${String(port)}/${encodeURIComponent(path.basename(file))}`,
    close: () => new Promise(resolve => server.close(() => resolve()))
  };
};
