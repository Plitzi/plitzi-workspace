import fs from 'node:fs';
import path from 'node:path';

import { jsonForScript } from '@plitzi/sdk-shared/schema';

import { newScriptNonce } from '../contentSecurityPolicy';
import { takeDraftOverride } from '../preview';
import { installedViewsDir, viewsDir } from '../template';

import type { SSRPageServerConfig } from '../../../types';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';

/**
 * The page a space's journeys are played in on the server: the space's own pages in a frame, and the player around it —
 * the one the builder plays its canvas with. A browser is asked to open it and to say how each step went, and nothing
 * else: no browser driver plays the journey, so any browser there is will do (the screenshot service's, `POST /play`).
 *
 * Only for a draft session minted for a test runner (`mode: 'tests'` of the preview endpoint, behind its secret): its
 * document is written in the page, and its pages say their windows to it.
 */

const CLIENT = 'testPage.js';

let client: string | undefined;

/** The player, bundled as this package was built (`vite.config.ts`, `bundleTestPage`): run from its source, the build's. */
const clientScript = (): string => {
  if (client === undefined) {
    const file = [viewsDir(), installedViewsDir()]
      .map(dir => path.join(dir, CLIENT))
      .find(candidate => fs.existsSync(candidate));
    if (file === undefined) {
      throw new Error('The test page has no player: @plitzi/sdk-server was not built (yarn build:dev).');
    }

    client = fs.readFileSync(file, 'utf-8');
  }

  return client;
};

const testPageHtml = (nonce: string, schema: unknown): string =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Plitzi tests</title><style nonce="${nonce}">html,body{margin:0;overflow:hidden;background:#fff}iframe{display:block;border:0}</style></head><body><iframe title="The page under test" sandbox="allow-same-origin allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads"></iframe><script type="application/json" id="space">${jsonForScript(schema)}</script><script type="module" nonce="${nonce}">${clientScript()}</script></body></html>`;

export const handleTestPage = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  config: SSRPageServerConfig
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const draft = await takeDraftOverride(req, config);
  if (!draft?.inspected) {
    res.setStatus(404);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      "The test page plays a space's draft: open it with the token of a preview session made with mode 'tests' (?__pt=<token>), before it expires."
    );

    return;
  }

  const nonce = newScriptNonce();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
  );
  res.send(testPageHtml(nonce, draft.data.schema));
};
