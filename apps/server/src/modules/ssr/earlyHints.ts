import { pageAssets } from '../../core/sdkAssets';

import type { SSRPageServerConfig } from '../../types';
import type { SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { FontHead } from '@plitzi/sdk-shared';

/**
 * What every page this server renders paints with, as `Link` values: the SDK's stylesheets. Only what is the same
 * whatever the page turns out to be — the space's own stylesheet is known once it is read — and only what the first
 * paint waits for: the SDK itself is asked once the page has painted (the bootstrap, `views/template.ejs`), and a
 * hint for it would put it back on the line beside the stylesheets.
 */
export const pageLinks = (config: Pick<SSRPageServerConfig, 'assetVersion'>): string[] => {
  const { cssPath, iconsCssPath } = pageAssets(config.assetVersion);

  return [`<${cssPath}>; rel=preload; as=style`, `<${iconsCssPath}>; rel=preload; as=style`];
};

/**
 * What THIS page paints with beyond the SDK's, known once its space is read: the space's stylesheet — on a large space
 * most of what the first paint waits for (Plitzi's site: 572 KB) — and its fonts, whose stylesheet and files the browser
 * otherwise finds only once the head is parsed. Said on the page's response (and kept with it), where a CDN in front
 * learns it and hints the next visitor with all of it before the server has answered at all.
 */
export const renderedLinks = ({ styleSheetPath, fonts }: { styleSheetPath?: string; fonts?: FontHead }): string[] => {
  const links: string[] = [];
  if (styleSheetPath) {
    links.push(`<${styleSheetPath}>; rel=preload; as=style`);
  }

  for (const link of fonts?.links ?? []) {
    const as = link.rel === 'stylesheet' ? 'style' : link.as;
    if (as) {
      const type = link.type ? `; type="${link.type}"` : '';
      links.push(`<${link.href}>; rel=preload; as=${as}${type}${link.crossorigin ? '; crossorigin' : ''}`);
    }
  }

  return [...new Set(links)];
};

/** The `Link` a page's response says: the SDK's, then the page's own (`renderedLinks`). Nothing with hints off. */
export const sayPageLinks = (config: SSRPageServerConfig, res: SSRResponseHelpers, own: readonly string[]): void => {
  if (config.earlyHints === false || own.length === 0) {
    return;
  }

  res.setHeader('Link', [...new Set([...pageLinks(config), ...own])].join(', '));
};

/**
 * Says what the page will load: the same `Link` on every response, which is what a CDN in front (Cloudflare) keeps to
 * answer the next request's hints itself — and a `103 Early Hints` where the connection can carry one, sent by the
 * function this returns, called only when the page is to be rendered. The browser fetches the hinted files while the
 * server reads the space and renders it, which on a small server is most of what the visitor waits; a kept page is
 * answered in under a millisecond, and a 103 before it was one more write on the socket for every page served: the
 * bench served cached pages up to a quarter slower with it.
 */
export const pageHints = (config: SSRPageServerConfig, res: SSRResponseHelpers): (() => void) => {
  if (config.earlyHints === false) {
    return () => undefined;
  }

  const links = pageLinks(config);
  res.setHeader('Link', links.join(', '));
  let sent = false;

  return () => {
    if (!sent) {
      sent = true;
      res.earlyHints?.(links);
    }
  };
};
