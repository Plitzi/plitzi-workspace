import { randomUUID } from 'node:crypto';

import { closest } from '@plitzi/sdk-authoring';
import { buildBody } from '@plitzi/sdk-server/ssr';
import { placeKey, readWorkingPlace } from '@plitzi/sdk-shared/branches';
import {
  getPageFullPath,
  getSlugParams,
  MAINTENANCE_COPY_PATH,
  pageTypeOf,
  UNAVAILABLE_COPY_PATH,
  unavailableWhenOf
} from '@plitzi/sdk-shared/navigation';
import { collectServerElements } from '@plitzi/sdk-shared/schema';
import { generateCache } from '@plitzi/sdk-style';

import { computeVersion, findPageByRef, getPageElements } from '../modules/mcp/helpers';
import { draftBatch } from '../modules/mcp/tools/shared/draftBatch';

import type { PreviewRequestBody, PreviewResult } from '../modules/mcp/types';
import type { SSRContext, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { SSRPageServerConfig, SSRTemplateFn } from '@plitzi/sdk-server';
import type { PluginManager } from '@plitzi/sdk-server/ssr';
import type { Schema } from '@plitzi/sdk-shared';

/** A route parameter, as a slug spells it: `:spaceId` or `{{spaceId}}`. */
const ROUTE_PARAM = /:([A-Za-z0-9_-]+)|{{\s*([A-Za-z0-9_-]+)\s*}}/g;

type ResolvedPage = { path: string; pageId: string; signedInOnly: boolean; ctx?: SSRContext } | { refused: string };

/** Whether a page's answer decides the status it is sent with: its own `notFound`, or a server provider's on it. */
const statusFromData = (schema: Schema, pageId: string): boolean =>
  Boolean(schema.flat[pageId].attributes.notFound) ||
  collectServerElements(schema, pageId).some(
    ({ attributes }) => Boolean(attributes.notFound) || attributes.essential === true
  );

/**
 * A page drawn in another's place, never at an address of its own — the maintenance page, the unavailable page — is
 * looked at where the page server keeps its copy, drawn as it is then: no maintenance or outage is begun to see it.
 */
const standInOf = (page: { id: string; attributes: Record<string, unknown> }): ResolvedPage | undefined => {
  const type = pageTypeOf(page.attributes);
  if (type === 'maintenance') {
    return {
      path: MAINTENANCE_COPY_PATH,
      pageId: page.id,
      signedInOnly: false,
      ctx: { spaceMaintenance: { since: new Date().toISOString() }, maintenanceCopy: true }
    };
  }

  if (type !== 'unavailable') {
    return undefined;
  }

  // Its copy is the one kept for a server that cannot be reached: a page drawn only for a failed provider has none.
  if (!unavailableWhenOf(page.attributes).includes('serverDown')) {
    return {
      refused:
        `"${page.id}" is drawn only in a failed page's place (unavailableWhen: ${unavailableWhenOf(page.attributes).join(', ') || 'none'}), ` +
        'and has no copy to look at: add serverDown to its unavailableWhen to see it on its own.'
    };
  }

  return {
    path: UNAVAILABLE_COPY_PATH,
    pageId: page.id,
    signedInOnly: false,
    ctx: { unavailableCopy: 'serverDown' }
  };
};

/**
 * The address of the page asked for — its folders' slugs before its own, as a link to it resolves, its parameters
 * filled — or why there is none. A page the space does not have is refused, never drawn as its home, and a page whose
 * path takes a parameter not given is refused naming it, never opened at its pattern (the space's 404).
 */
const resolvePage = (schema: Schema, pageRef?: string, routeParams: Record<string, string> = {}): ResolvedPage => {
  const pages = getPageElements(schema);
  const page = pageRef ? findPageByRef(schema, pageRef) : (pages.find(p => p.attributes.default) ?? pages[0]);
  if (!page) {
    const nearest = pageRef
      ? closest(
          pageRef,
          pages.map(p => p.id)
        )
      : undefined;

    return {
      refused: pageRef
        ? `The space has no page "${pageRef}"${nearest ? ` — did you mean "${nearest}"?` : ''}`
        : 'The space has no page to draw'
    };
  }

  const standIn = standInOf(page);
  if (standIn) {
    return standIn;
  }

  const pattern = getPageFullPath(schema.flat, schema.pageFolders, page.id, true);
  const missing = getSlugParams(pattern).filter(name => !routeParams[name]);
  if (missing.length > 0) {
    return {
      refused: `"${page.id}" is at ${pattern}: give routeParams its ${missing.join(', ')} — { ${missing.map(name => `"${name}": "…"`).join(', ')} }`
    };
  }

  return {
    path: pattern.replace(ROUTE_PARAM, (_, colon?: string, braces?: string) =>
      encodeURIComponent(routeParams[colon ?? braces ?? ''] ?? '')
    ),
    pageId: page.id,
    signedInOnly: page.attributes.accessLevel === 'authenticated'
  };
};

const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every(entry => typeof entry === 'string');

const syntheticRequest = (pagePath: string, ctx: SSRContext = {}): SSRRequest => ({
  method: 'GET',
  path: pagePath,
  search: '',
  url: pagePath,
  hostname: 'localhost',
  protocol: 'https',
  headers: {},
  query: {},
  ctx
});

/** Build a preview of a page: apply any unsaved `operations` to a clone (never persisted), render the resulting
 *  draft to full HTML via the SSR pipeline, and stash the draft under a token so a browser can fetch the exact same
 *  render at `?__pt=<token>`. With no operations it previews persisted state.
 *
 *  The token is one-shot unless `mode: 'session'` asks for one somebody can iterate against — see `mode`.
 *
 *  Renders through the host page server's own singletons, which is why it takes them as arguments rather than
 *  building any: this runs as a stage INSIDE an SSR server, not in the MCP process that calls it over HTTP. */
export const createPreview = async (
  body: PreviewRequestBody,
  config: SSRPageServerConfig,
  renderFn: SSRTemplateFn,
  pluginManager: PluginManager
): Promise<PreviewResult> => {
  const read = readWorkingPlace({ environment: body.environment, branch: body.branch });
  if (!read.ok) {
    return { ok: false, error: 'bad-value', message: read.error };
  }

  const env = read.place;
  const revision = env.environment === 'main' ? 0 : (body.revision ?? 0);

  // Operations are applied to the document whole, as an edit reads it, and a test runner's session holds its tests and
  // every element they name; a render alone reads what a page needs.
  const edits = body.mode === 'tests' || (body.operations !== undefined && body.operations.length > 0);
  const documentOf = (edits ? config.adapters.space.editableDocument : undefined) ?? config.adapters.space.document;
  const offlineData = await documentOf(body.spaceId, env, revision);
  if (!offlineData) {
    return {
      ok: false,
      error: 'missing',
      message: `No offline data for space ${body.spaceId} (${placeKey(env)}${revision ? ` revision ${revision}` : ''}).`
    };
  }

  let draftOffline = offlineData;
  if (body.operations && body.operations.length > 0) {
    // The batch as plitzi_apply would save it — expanded, read, fixed, checked and applied by the one path every tool
    // takes — so the page shown is the page that would be saved.
    const batch = draftBatch(
      { schema: offlineData.schema, style: offlineData.style, connectors: [], actions: [] },
      env,
      body.operations
    );
    if (!batch.ok) {
      return {
        ok: false,
        error: 'bad-value',
        message: 'The operations were refused, as plitzi_apply would refuse them.',
        errors: batch.errors
      };
    }

    // The renderer draws `style.cache` and nothing else: compiled from the batch's style, as plitzi_apply compiles it
    // when it saves — a class the batch made was missing from the page otherwise, the stylesheet the one stored.
    draftOffline = {
      ...offlineData,
      schema: batch.draft.schema,
      style: { ...batch.draft.style, cache: generateCache(batch.draft.style) }
    };
  }

  if (body.routeParams !== undefined && !isStringRecord(body.routeParams)) {
    return { ok: false, error: 'bad-value', message: 'routeParams is an object of strings: { "spaceId": "42" }' };
  }

  const resolved = resolvePage(draftOffline.schema, body.pageRef, body.routeParams);
  if ('refused' in resolved) {
    return { ok: false, error: 'missing', message: resolved.refused };
  }

  const pagePath = resolved.path;
  // The render is the expensive half, and a caller heading for a screenshot never reads it — the browser renders
  // the same draft again from the token. So it is done only when asked for.
  // One whose status its data decides is rendered anyway: a 404 looks like any page in a picture.
  let html: string | undefined;
  let status: number | undefined;
  if (body.includeHtml !== false || statusFromData(draftOffline.schema, resolved.pageId)) {
    const built = await buildBody(
      syntheticRequest(pagePath, resolved.ctx),
      config,
      body.spaceId,
      // The render's environment — its code and data; the documents drawn are the place's, handed over whole.
      env.environment,
      revision,
      renderFn,
      pluginManager,
      undefined,
      draftOffline
    );
    html = built.body;
    status = built.result.status ?? (built.result.redirect === undefined ? 200 : 302);
  }

  const reusable = body.mode === 'session' || body.mode === 'tests';
  const inspected = body.mode === 'tests';
  const ttlMs = reusable ? (config.preview?.sessionTtlMs ?? 900_000) : (config.preview?.ttlMs ?? 60_000);

  let token: string | undefined;
  if (config.draftStore) {
    token = randomUUID();
    await config.draftStore.put(token, draftOffline, {
      ttlMs,
      reusable,
      spaceId: body.spaceId,
      ...(inspected ? { inspected } : {})
    });
  }

  return {
    ok: true,
    token,
    pagePath,
    html: body.includeHtml === false ? '' : (html ?? ''),
    ...(status === undefined ? {} : { status }),
    stateVersion: computeVersion(draftOffline),
    ...(token ? { expiresInMs: ttlMs } : {}),
    ...(resolved.signedInOnly ? { signedInOnly: true as const } : {})
  };
};
