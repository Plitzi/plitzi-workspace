import { compressBody, DEFAULT_COMPRESSION, selectEncoding } from './compress';

import type { ContentEncoding, ResolvedCompression } from './compress';
import type { CompressedBodies, SSRResponseHelpers } from '../types';

/**
 * Adds `name` to what the response varies by, beside what a stage already said (a page varies by its scheme hint too):
 * set whole, the encoding's `Vary` put the page's out.
 */
const varyOn = (raw: RawResponse, name: string): void => {
  // A header nobody set is absent from the record, whatever its type says.
  const headers: Partial<ReturnType<RawResponse['getHeaders']>> = raw.getHeaders();
  const said = headers.vary;
  const names = (Array.isArray(said) ? said.join(',') : String(said ?? ''))
    .split(',')
    .map(part => part.trim())
    .filter(Boolean);
  if (!names.some(part => part.toLowerCase() === name.toLowerCase())) {
    raw.setHeader('Vary', [...names, name].join(', '));
  }
};

export type RawResponse = {
  headersSent: boolean;
  /** The status actually written to the wire — the access log reads it once the response is out. */
  statusCode: number;
  setHeader(name: string, value: string | number | readonly string[]): unknown;
  getHeaders(): Record<string, string | number | readonly string[]>;
  removeHeader(name: string): void;
  writeHead(statusCode: number, headers?: Record<string, string | number | readonly string[]>): unknown;
  write(chunk: string | Buffer): unknown;
  end(chunk?: string | Buffer): unknown;
  /**
   * Optional, because this type is the MINIMUM a host has to provide — node's own, http2's, or a fake in a test.
   *
   * They are how the dispatcher tells "the caller left" from "the answer was sent": a host that exposes neither
   * simply never cancels early, which is the behaviour of every host that had no such notion to begin with.
   */
  once?(event: 'close', listener: () => void): unknown;
  writableFinished?: boolean;
  /** A `103 Early Hints` — node's, over HTTP/1.1 and HTTP/2 alike. Optional: a host without it sends none. */
  writeEarlyHints?(hints: Record<string, string | string[]>): void;
};

/**
 * `compressBody`, remembered in `store` when the caller keeps one: the same body in the same encoding is compressed
 * once. What comes back uncompressed (identity, or a body under the threshold) is never stored — there is nothing to
 * reuse, and a stored copy would only be the body again.
 */
const compressOnce = (
  body: string,
  encoding: ContentEncoding,
  compression: ResolvedCompression,
  store: CompressedBodies | undefined
): Buffer | string => {
  if (!store || encoding === 'identity') {
    return compressBody(body, encoding, compression);
  }

  const kept = store[encoding];
  if (kept) {
    return kept;
  }

  const compressed = compressBody(body, encoding, compression, true);
  if (typeof compressed !== 'string') {
    store[encoding] = compressed;
  }

  return compressed;
};

export const buildResponseHelpers = (
  raw: RawResponse,
  acceptEncoding?: string,
  compression: ResolvedCompression = DEFAULT_COMPRESSION
): SSRResponseHelpers => {
  let statusCode = 200;
  const encoding: ContentEncoding = selectEncoding(acceptEncoding, compression);

  /**
   * `Cache-Control: no-transform` means what it says, and this server is one of the parties it addresses.
   *
   * A stage sets it on a response whose body must reach the client byte for byte — the OAuth token endpoint above
   * all, where a credential travels beside a value the caller chose (the `scope` it echoes back). Compressing the
   * two together is the shape a BREACH-style attack needs, and the stage that knows this is the one that has
   * already said so in a header.
   *
   * A stage that says it to the proxies alone — a page, whose HTML must not be rewritten on the way but is this
   * server's to compress — sends with `ownEncoding`.
   */
  const transformable = (ownEncoding: boolean): boolean =>
    ownEncoding || !String(raw.getHeaders()['cache-control']).includes('no-transform');

  /** A stored form this request can take as it is, without the body it was made from. */
  const storedFor = (store: CompressedBodies | undefined, ownEncoding: boolean): Buffer | undefined =>
    encoding === 'identity' || !transformable(ownEncoding) ? undefined : store?.[encoding];

  const writeBody = (payload: string | Buffer, encoded: boolean) => {
    if (encoded) {
      raw.setHeader('Content-Encoding', encoding);
      varyOn(raw, 'Accept-Encoding');
    }
    raw.setHeader('Content-Length', Buffer.byteLength(payload).toString());
    if (!raw.headersSent) {
      raw.writeHead(statusCode);
    }
    raw.end(payload);
  };

  const writeSend = (content: string | Buffer | (() => string), store?: CompressedBodies, ownEncoding = false) => {
    const stored = typeof content === 'function' ? storedFor(store, ownEncoding) : undefined;
    if (stored) {
      writeBody(stored, true);

      return;
    }

    const body = typeof content === 'function' ? content() : content;
    /**
     * A Buffer goes out untouched.
     *
     * It is the only way a binary reaches the wire — this response object had `send(body: string)` and every
     * caller went through a UTF-8 round trip, which silently replaces every byte that is not valid UTF-8 and so
     * corrupts any font, image or archive served through it. What a Buffer holds is also compressed already
     * (woff2, png), so re-encoding it would cost CPU to make it bigger.
     */
    const compressed =
      typeof body === 'string' && transformable(ownEncoding) ? compressOnce(body, encoding, compression, store) : body;
    writeBody(compressed, compressed !== body);
  };

  return {
    get status() {
      return statusCode;
    },
    get headers() {
      return raw.getHeaders() as Record<string, string>;
    },
    setHeader(name, value) {
      raw.setHeader(name, value);
    },
    removeHeader(name) {
      raw.removeHeader(name);
    },
    setStatus(code) {
      statusCode = code;
    },
    send(body, options) {
      writeSend(body, options?.compressed, options?.ownEncoding);
    },
    write(chunk) {
      if (!raw.headersSent) {
        raw.writeHead(statusCode);
      }
      raw.write(chunk);
    },
    end() {
      if (!raw.headersSent) {
        raw.writeHead(statusCode);
      }
      raw.end();
    },
    earlyHints(links) {
      if (links.length === 0 || raw.headersSent || !raw.writeEarlyHints) {
        return;
      }

      raw.writeEarlyHints({ link: links });
    }
  };
};
