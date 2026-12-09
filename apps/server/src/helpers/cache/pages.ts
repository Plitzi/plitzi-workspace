import { brotliDecompressSync, gunzipSync } from 'node:zlib';

import { compressBody } from '@plitzi/sdk-kernel/http';

import type { SharedPage } from '../../types';
import type { ResolvedCompression } from '@plitzi/sdk-kernel/http';
import type { CompressedBodies } from '@plitzi/sdk-kernel/types';

/**
 * A rendered page as a process keeps it: compressed once, in the encoding the server prefers, and the HTML itself only
 * when there is nothing to compress it to (compression off, a page under the threshold). A 1 MB page is kept as the
 * ~90 KB a browser is sent; the HTML is made from it again for the rare client that takes no encoding.
 */
export type CachedPage = {
  compressed: CompressedBodies;
  html?: string;
  /** The nonce the page was rendered with (`newScriptNonce`), which every response of it names. */
  nonce: string;
  /** What the page paints with beyond the SDK's (`renderedLinks`), said again on every response of it. */
  links?: string[];
  /** What the deployment drew into it beside the space (`SharedPage.drawnWith`). */
  drawnWith?: string;
  /**
   * A page kept as a shell without its server elements (`postponed.tsx`): the page above is what comes before their
   * branches, `tail` what after, and `state` what each visit resumes them from.
   */
  postponed?: { tail: string; state: string };
};

export const keepPage = (html: string, compression: ResolvedCompression, nonce: string): CachedPage => {
  const encoding = compression.encodings.at(0);
  if (!encoding) {
    return { html, compressed: {}, nonce };
  }

  const body = compressBody(html, encoding, compression, true);

  return typeof body === 'string' ? { html, compressed: {}, nonce } : { compressed: { [encoding]: body }, nonce };
};

export const pageHtml = (page: CachedPage): string => {
  if (page.html !== undefined) {
    return page.html;
  }

  if (page.compressed.br) {
    return brotliDecompressSync(page.compressed.br).toString('utf-8');
  }

  if (page.compressed.gzip) {
    return gunzipSync(page.compressed.gzip).toString('utf-8');
  }

  return '';
};

/** What a kept page costs, in bytes: its compressed bodies, and its HTML when it is kept as it is. */
export const sizeOfPage = (page: CachedPage): number =>
  (page.html?.length ?? 0) + (page.compressed.br?.length ?? 0) + (page.compressed.gzip?.length ?? 0);

export const toSharedPage = (page: CachedPage, renderedAt: number): SharedPage => {
  const { nonce } = page;
  const drawn = {
    ...(page.drawnWith === undefined ? {} : { drawnWith: page.drawnWith }),
    ...(page.postponed === undefined ? {} : { postponed: page.postponed })
  };
  if (page.compressed.br) {
    return { encoding: 'br', body: page.compressed.br, renderedAt, nonce, ...drawn };
  }

  if (page.compressed.gzip) {
    return { encoding: 'gzip', body: page.compressed.gzip, renderedAt, nonce, ...drawn };
  }

  return { encoding: 'identity', body: Buffer.from(page.html ?? '', 'utf-8'), renderedAt, nonce, ...drawn };
};

export const fromSharedPage = ({ encoding, body, nonce, drawnWith, postponed }: SharedPage): CachedPage => ({
  ...(encoding === 'identity'
    ? { html: body.toString('utf-8'), compressed: {} }
    : { compressed: { [encoding]: body } }),
  nonce,
  ...(drawnWith === undefined ? {} : { drawnWith }),
  ...(postponed === undefined ? {} : { postponed })
});
