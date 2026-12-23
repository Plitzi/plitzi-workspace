import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { gunzipSync } from 'node:zlib';

import { instructionsProblems } from '@plitzi/sdk-shared/instructions';

import type { Environment, SpaceRuntimeTooSmall } from '@plitzi/sdk-shared';
import type { SpaceActivityPage } from '@plitzi/sdk-shared/activity';
import type { CommentThread } from '@plitzi/sdk-shared/comments';
import type { DecisionNote } from '@plitzi/sdk-shared/handover';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';
import type { Sketch, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { SpaceExport, SpaceImport } from '@plitzi/sdk-shared/source';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * A platform for the tests to sign in to: the native OAuth endpoints, the account's session, a space and its CDNs —
 * on a real loopback port, so the CLI's requests travel as they do against the real one.
 *
 * `browser` stands in for the person at the grant screen: handed the `/authorize` address, it answers the loopback
 * callback with a code, having chosen `choose` when the client asked to choose a space.
 */

export interface FakeUpload {
  path: string;
  contentType: string;
  bytes: number;
}

export interface FakePlatform {
  api: string;
  /** Opens the grant screen and answers it, as the person would. */
  browser: (url: string) => void;
  /** What the person picks on the grant screen when asked to choose a space. */
  choose: string;
  /** Every scope an `/authorize` was asked with (`''` for none). */
  scopes: string[];
  /** Refresh tokens revoked. */
  revoked: string[];
  /** What each client registered as. */
  registrations: Record<string, unknown>[];
  uploads: FakeUpload[];
  /** Every source snapshot kept (`PUT /spaces/:id/sources`), read back as JSON. */
  sources: unknown[];
  cdns: {
    identifier: string;
    name: string;
    provider: string;
    buckets: { identifier: string; name: string; domain: string }[];
  }[];
  /** Access tokens the platform accepts; emptied to have it answer 401. */
  valid: Set<string>;
  /** Answers 401 to every access token, the ones it has just renewed included. */
  refuseAll: boolean;
  /** Refresh tokens it renews. */
  renewable: Set<string>;
  /** Seconds each access token lives. */
  expiresIn: number;
  /** Space 3's functions draft: saved whole, a new version each time; a file containing `BROKEN` does not build. */
  functions: { files: Record<string, string>; version: string };
  /** Space 3's storage is full: a push of the functions is refused, as the platform does (402, `storage`). */
  storageFull: boolean;
  /** Every task tried, with its params. */
  tried: { task: string; params: unknown }[];
  /** Space 3's data — its files' text by path — and which copy of it this is. */
  data: { files: Record<string, string>; version: string };
  /** What space 3 tells its agents, and which copy of it this is. */
  instructions: { files: Record<string, string>; version: string };
  /** Every file put on space 3's CDN under `assets/`, by its path there. */
  assets: Record<string, { contentType: string; bytes: number }>;
  /** Space 3's runtime: every push as it arrived, and its variables — a value the platform keeps and never shows. */
  /** `tooSmall`: what the runtime says it can never run at its size, when a test gives it some. */
  runtime: { pushed: FakeUpload[]; variables: Map<string, string>; tooSmall: SpaceRuntimeTooSmall | null };
  /**
   * Space 3 (Shop) as its export gives it: its pages as code, by path, and the packages its code asks for — the
   * draft's, and each published environment's by revision.
   */
  shop: {
    pages: Record<string, string>;
    dependencies: Record<string, string>;
    snapshots: Partial<Record<string, Record<number, { pages: Record<string, string>; description: string }>>>;
    /**
     * Which state its draft is in (`SpaceExport.draft`): a push takes it to the next one — and its pages changed on the
     * space take it on too, as an edit in the builder does (`pagesAtDraft`).
     */
    draft: string;
    /** The pages as they were when the draft took its name: pages that differ are a draft moved on. */
    pagesAtDraft?: string;
    /** Whether its draft holds work of its own: a project that never had it is refused without `force`. */
    worked: boolean;
    /** Every push it took, as it arrived. */
    imports: SpaceImport[];
  };
  /**
   * Space 3's activity: the pages it answers, one a request, in order — then nothing new, at the cursor asked from — and
   * the query each request asked with. A cursor `made-up` is refused, as the platform refuses one it did not give out.
   */
  activity: { pages: SpaceActivityPage[]; asked: string[] };
  /**
   * Space 3's comment threads, and each request it took: the list's query, or a write's method, path and body. A
   * thread it does not hold is a 404, as the platform's.
   */
  comments: { threads: CommentThread[]; asked: string[] };
  /** Space 3's sketches, each whole with its pages, and each request they took: its method and path. */
  sketches: { kept: { sketch: Sketch; pages: SketchPage[] }[]; asked: string[] };
  /**
   * Space 3's reviews and a snapshot's delivery notes, and each request they took: its method, path, query and body.
   * Asking one names its reviewers among `ana`; notes are kept for `production` r4 alone.
   */
  handover: { reviews: VersionReview[]; notes: string | undefined; decisions: DecisionNote[]; asked: string[] };
  close: () => Promise<void>;
}

const ENVIRONMENTS: readonly Environment[] = ['main', 'development', 'staging', 'production'];

const readBody = async (req: IncomingMessage): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }

  return Buffer.concat(chunks);
};

const json = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
};

type SentDraft = { files: Record<string, string>; base?: string; force?: boolean };

/** Whether a save is over another copy than the one there is, as the API holds it: naming none is naming an empty one. */
const movedOn = (sent: SentDraft, there: { files: Record<string, string>; version: string }): boolean =>
  sent.force !== true && (sent.base === undefined ? Object.keys(there.files).length > 0 : sent.base !== there.version);

export const fakePlatform = async (): Promise<FakePlatform> => {
  let issued = 0;
  const pending = new Map<string, { challenge: string; target: string }>();
  const grants = new Map<string, string>();

  const mint = (target: string) => {
    issued += 1;
    const access = `access-${issued}`;
    const refresh = `refresh-${issued}`;
    platform.valid.add(access);
    platform.renewable.add(refresh);
    grants.set(refresh, target);

    return {
      access_token: access,
      refresh_token: refresh,
      expires_in: platform.expiresIn,
      token_type: 'Bearer',
      target
    };
  };

  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', platform.api);
      const body = await readBody(req);
      const form = new URLSearchParams(body.toString());
      const signedIn =
        !platform.refuseAll && platform.valid.has((req.headers.authorization ?? '').replace('Bearer ', ''));

      if (url.pathname === '/.well-known/oauth-authorization-server') {
        json(res, 200, {
          issuer: platform.api,
          authorization_endpoint: `${platform.api}/authorize`,
          token_endpoint: `${platform.api}/token`,
          registration_endpoint: `${platform.api}/register`,
          revocation_endpoint: `${platform.api}/revoke`
        });
      } else if (url.pathname === '/register') {
        platform.registrations.push(JSON.parse(body.toString()) as Record<string, unknown>);
        json(res, 201, { client_id: `client-${issued + 1}` });
      } else if (url.pathname === '/token' && form.get('grant_type') === 'authorization_code') {
        const code = pending.get(form.get('code') ?? '');
        const verifier = createHash('sha256')
          .update(form.get('code_verifier') ?? '')
          .digest('base64url');
        if (code?.challenge !== verifier) {
          json(res, 400, { error: 'invalid_grant' });

          return;
        }

        json(res, 200, mint(code.target));
      } else if (url.pathname === '/token' && form.get('grant_type') === 'refresh_token') {
        const refresh = form.get('refresh_token') ?? '';
        if (!platform.renewable.has(refresh)) {
          json(res, 400, { error: 'invalid_grant', error_description: 'The refresh token is unknown or has expired.' });

          return;
        }

        platform.renewable.delete(refresh);
        json(res, 200, mint(grants.get(refresh) ?? 'account'));
      } else if (url.pathname === '/revoke') {
        platform.revoked.push(form.get('token') ?? '');
        json(res, 200, {});
      } else if (url.pathname === '/files/shop/assets/prices.json') {
        // A public CDN's file: no session asked for, as a bucket serving a space's files asks none.
        json(res, 200, { land: [] });
      } else if (!signedIn) {
        json(res, 401, { error: 'Not authenticated' });
      } else if (url.pathname === '/auth/session') {
        json(res, 200, { success: true, details: { email: 'ada@example.com', username: 'ada' } });
      } else if (url.pathname === '/account/domains/covering') {
        // `shop.example.com` is a verified domain of space 3; nothing else is anybody's.
        const host = url.searchParams.get('host') ?? '';
        if (host === 'shop.example.com' || host.endsWith('.shop.example.com')) {
          json(res, 200, { domain: 'shop.example.com', space: { id: 3, name: 'Shop' } });
        } else {
          json(res, 404, { error: `No space of yours has a verified domain that covers ${host}` });
        }
      } else if (url.pathname === '/spaces/3') {
        json(res, 200, { space: { id: 3, name: 'Shop', permanentUrl: 'shop' } });
      } else if (url.pathname === '/spaces/3/cdns') {
        json(res, 200, { cdns: platform.cdns });
      } else if (
        url.pathname.startsWith('/spaces/3/cdns/') &&
        !url.pathname.endsWith('/assets') &&
        req.method === 'POST'
      ) {
        platform.uploads.push({
          path: `${url.pathname}${url.search}`,
          contentType: req.headers['content-type'] ?? '',
          bytes: body.byteLength
        });
        json(res, 201, {
          resource: { path: 'https://cdn.example.com/shop/plugins/ab12_seat-picker/ab12_seat-picker.zip' },
          plugin: { root: 'seatPicker', version: '1.2.0' },
          installed: 'added'
        });
      } else if (url.pathname === '/spaces/3/functions' && req.method === 'GET') {
        json(res, 200, { ...platform.functions, manifest: { hosts: [], tasks: [], routes: [] } });
      } else if (url.pathname === '/spaces/3/functions' && req.method === 'PUT') {
        const sent = JSON.parse(body.toString()) as SentDraft;
        const broken = Object.entries(sent.files).find(([, text]) => text.includes('BROKEN'));
        if (movedOn(sent, platform.functions)) {
          json(res, 409, { ok: false, refusal: { status: 409, error: 'moved on', limit: 'version' } });
        } else if (platform.storageFull) {
          json(res, 402, {
            ok: false,
            refusal: { status: 402, error: 'The storage of this space is full', limit: 'storage' }
          });
        } else if (broken) {
          json(res, 422, { ok: false, problems: [{ file: broken[0], line: 2, message: 'Expected ";"' }] });
        } else {
          platform.functions = {
            files: sent.files,
            version: `v${String(Number(platform.functions.version.slice(1)) + 1)}`
          };
          json(res, 200, {
            ok: true,
            version: platform.functions.version,
            manifest: { hosts: [], tasks: [{ namespace: 'feed', action: 'read' }], routes: [] }
          });
        }
      } else if (url.pathname === '/spaces/3/instructions' && req.method === 'PUT') {
        const sent = JSON.parse(body.toString()) as SentDraft;
        const problems = instructionsProblems(sent.files);
        if (movedOn(sent, platform.instructions)) {
          json(res, 409, { ok: false, refusal: { status: 409, error: 'moved on', limit: 'version' } });
        } else if (problems.length > 0) {
          json(res, 422, { ok: false, problems });
        } else {
          const next = Number(platform.instructions.version.slice(1)) + 1;
          platform.instructions = { files: sent.files, version: `i${String(next)}` };
          json(res, 200, { ok: true, version: platform.instructions.version });
        }
      } else if (url.pathname === '/spaces/3/data' && req.method === 'PUT') {
        const sent = JSON.parse(body.toString()) as SentDraft;
        const broken = Object.entries(sent.files).find(([, text]) => {
          try {
            JSON.parse(text);

            return false;
          } catch {
            return true;
          }
        });
        if (movedOn(sent, platform.data)) {
          json(res, 409, { ok: false, refusal: { status: 409, error: 'moved on', limit: 'version' } });
        } else if (broken) {
          json(res, 422, { ok: false, problems: [{ file: broken[0], message: 'is not JSON' }] });
        } else {
          platform.data = { files: sent.files, version: `d${String(Number(platform.data.version.slice(1)) + 1)}` };
          json(res, 200, { ok: true, version: platform.data.version });
        }
      } else if (
        url.pathname.startsWith('/spaces/3/cdns/') &&
        url.pathname.endsWith('/assets') &&
        req.method === 'POST'
      ) {
        const at = url.searchParams.get('path') ?? '';
        platform.assets[at] = { contentType: req.headers['content-type'] ?? '', bytes: body.byteLength };
        json(res, 201, { resource: {}, url: `https://cdn.example.com/shop/assets/${at}` });
      } else if (url.pathname === '/spaces/3/import' && req.method === 'PUT') {
        const sent = JSON.parse(body.toString()) as SpaceImport;
        const { shop } = platform;
        if (!sent.force && sent.base !== null && sent.base !== shop.draft) {
          json(res, 409, { ok: false, refusal: { code: 'DRAFT_MOVED', error: 'The space’s draft changed' } });
        } else if (!sent.force && sent.base === null && shop.worked) {
          json(res, 409, { ok: false, refusal: { code: 'DRAFT_NOT_EMPTY', error: 'The space holds work' } });
        } else if (sent.actions?.some(({ document }) => !document || typeof document !== 'object')) {
          json(res, 422, { ok: false, problems: ['action "broken": the document must be an object'] });
        } else {
          shop.imports.push(sent);
          shop.worked = true;
          shop.draft = `draft-${String(shop.imports.length + 1)}`;
          shop.pagesAtDraft = JSON.stringify(shop.pages);
          json(res, 200, { ok: true, changed: true, draft: shop.draft });
        }
      } else if (url.pathname === '/spaces/shop/export' || url.pathname === '/spaces/3/export') {
        const exported = shopExport(url);
        json(res, exported.status, exported.body);
      } else if (url.pathname === '/spaces/locked/export') {
        json(res, 403, { error: 'Taking a space out as a project is for whoever may change it' });
      } else if (url.pathname === '/spaces/3/sources' && req.method === 'PUT') {
        const snapshot: unknown = JSON.parse(gunzipSync(body).toString('utf-8'));
        platform.sources.push(snapshot);
        json(res, 200, { ok: true, files: 2 });
      } else if (url.pathname === '/spaces/3/runtime' && req.method === 'PUT') {
        platform.runtime.pushed.push({
          path: url.pathname,
          contentType: req.headers['content-type'] ?? '',
          bytes: body.byteLength
        });
        json(res, 200, { ok: true, digest: 'd'.repeat(64), size: body.byteLength });
      } else if (url.pathname === '/spaces/3/runtime' && req.method === 'GET') {
        json(res, 200, {
          environments: [
            {
              environment: 'main',
              revision: 0,
              digest: 'd'.repeat(64),
              status: 'ready',
              endpoints: ['/mcp'],
              tasks: ['board.create'],
              tooSmall: platform.runtime.tooSmall
            }
          ],
          variables: [...platform.runtime.variables.keys()].sort()
        });
      } else if (url.pathname.startsWith('/spaces/3/runtime/variables/')) {
        const name = decodeURIComponent(url.pathname.slice('/spaces/3/runtime/variables/'.length));
        if (req.method === 'PUT') {
          platform.runtime.variables.set(name, (JSON.parse(body.toString()) as { value: string }).value);
        } else {
          platform.runtime.variables.delete(name);
        }

        res.writeHead(204).end();
      } else if (url.pathname === '/spaces/3/activity' && req.method === 'GET') {
        platform.activity.asked.push(url.search);
        const after = url.searchParams.get('after') ?? 'c0';
        if (after === 'made-up') {
          json(res, 400, {
            error: 'The cursor is not one this server gave out: read the activity again without `after` to get one.'
          });
        } else {
          json(
            res,
            200,
            platform.activity.pages.shift() ?? { activity: [], cursor: after, more: false, waitedMs: 0, skippedMine: 0 }
          );
        }
      } else if (
        url.pathname === '/spaces/3/reviews' ||
        url.pathname === '/spaces/3/decisions' ||
        url.pathname.startsWith('/spaces/3/deliveries')
      ) {
        const { handover } = platform;
        handover.asked.push(`${req.method ?? ''} ${url.pathname}${url.search} ${body.toString()}`);
        if (url.pathname === '/spaces/3/decisions' && req.method === 'GET') {
          json(res, 200, { decisions: handover.decisions });
        } else if (url.pathname === '/spaces/3/decisions') {
          const asked = JSON.parse(body.toString()) as { id?: string; title: string; body: string; pageId?: string };
          if (asked.body.trim() === '') {
            json(res, 409, { done: false, reason: 'The note is text of 1 to 5000 characters.' });
          } else {
            const note: DecisionNote = {
              id: asked.id ?? `d${String(handover.decisions.length + 1)}`,
              title: asked.title,
              body: asked.body,
              by: { userId: 1, name: 'ada' },
              client: 'Plitzi CLI',
              at: 1,
              ...(asked.pageId ? { about: { pageId: asked.pageId } } : {})
            };
            handover.decisions = [note, ...handover.decisions.filter(each => each.id !== note.id)];
            json(res, 200, { done: true, note });
          }
        } else if (url.pathname === '/spaces/3/reviews' && req.method === 'GET') {
          json(res, 200, { reviews: handover.reviews });
        } else if (url.pathname === '/spaces/3/reviews') {
          const asked = JSON.parse(body.toString()) as {
            environment?: string;
            branch?: string;
            reviewers?: string[];
            note?: string;
          };
          if (asked.reviewers?.some(name => name !== 'ana')) {
            json(res, 409, { done: false, reason: 'nobody may not approve this space — who may: ana' });
          } else {
            // As the platform answers it: a branch's review says its branch apart (`reviewRead`).
            const review: VersionReview = {
              id: `r${String(handover.reviews.length + 1)}`,
              environment: asked.environment ?? 'main',
              ...(asked.branch === undefined ? {} : { branch: asked.branch }),
              revision: 4,
              ...(asked.note ? { note: asked.note } : {}),
              requestedBy: { userId: 1, name: 'ada' },
              requestedAt: 1,
              reviewers: (asked.reviewers ?? []).map(name => ({ userId: 2, name })),
              verdicts: [],
              status: 'open',
              waitingFor: ['1 approval of the team']
            };
            handover.reviews.push(review);
            json(res, 200, { done: true, review });
          }
        } else if (url.pathname === '/spaces/3/deliveries') {
          json(res, 200, { deliveries: [] });
        } else if (req.method === 'PUT') {
          handover.notes = (JSON.parse(body.toString()) as { notes: string }).notes;
          json(res, 200, { done: true, notes: { notes: handover.notes, drafted: { by: 'ada', at: 1 } } });
        } else {
          json(
            res,
            200,
            handover.notes === undefined
              ? { notes: 'New pages: Menu.' }
              : { notes: handover.notes, drafted: { by: 'ada', at: 1 } }
          );
        }
      } else if (url.pathname === '/spaces/3/sketches' && req.method === 'GET') {
        platform.sketches.asked.push('GET list');
        json(res, 200, {
          sketches: platform.sketches.kept.map(({ sketch, pages }) => ({
            ...sketch,
            pages: pages.length,
            flows: 0,
            pictureBytes: 0
          })),
          usage: {
            sketches: platform.sketches.kept.length,
            pictureBytes: 0,
            allowance: { sketches: 10, pictureBytes: null }
          }
        });
      } else if (url.pathname.startsWith('/spaces/3/sketches/')) {
        const [sketchId = '', what] = url.pathname.slice('/spaces/3/sketches/'.length).split('/');
        platform.sketches.asked.push(`${req.method ?? ''} ${sketchId}${what ? ` ${what} ${body.toString()}` : ''}`);
        const kept = platform.sketches.kept.find(each => each.sketch.id === sketchId);
        if (!kept) {
          json(res, 404, { error: `The space has no sketch ${sketchId}`, reason: 'sketch-page-unknown' });
        } else if (req.method === 'DELETE') {
          platform.sketches.kept = platform.sketches.kept.filter(each => each !== kept);
          json(res, 200, { pages: kept.pages.length, pictures: 0 });
        } else if (what === 'operations') {
          json(res, 200, { sketch: kept.sketch, pages: [], deletedPages: [], answers: ['done'], problems: [] });
        } else {
          json(res, 200, { sketch: kept.sketch, pages: kept.pages, problems: {} });
        }
      } else if (url.pathname === '/spaces/3/comments' && req.method === 'GET') {
        platform.comments.asked.push(url.search);
        const statuses = url.searchParams.get('statuses')?.split(',');
        const mine = url.searchParams.get('mine') === 'true';
        json(res, 200, {
          viewerId: 1,
          threads: platform.comments.threads.filter(
            thread => (!statuses || statuses.includes(thread.status)) && (!mine || thread.assignee?.userId === 1)
          ),
          people: [
            { userId: 1, name: 'ada' },
            { userId: 2, name: 'Bruno' }
          ]
        });
      } else if (url.pathname.startsWith('/spaces/3/comments/')) {
        const [threadId = '', what] = url.pathname.slice('/spaces/3/comments/'.length).split('/');
        platform.comments.asked.push(`${req.method ?? ''} ${what} ${body.toString()}`);
        const thread = platform.comments.threads.find(each => each.id === threadId);
        if (!thread) {
          json(res, 404, { error: `There is no comment thread "${threadId}" in this space.`, reason: 'not-found' });
        } else {
          const sent = JSON.parse(body.toString()) as {
            body?: string;
            status?: CommentThread['status'];
            userId?: number | null;
          };
          if (sent.status) {
            thread.status = sent.status;
          }

          if (sent.userId !== undefined) {
            thread.assignee = sent.userId === null ? undefined : { userId: sent.userId, name: 'Bruno' };
          }

          if (sent.body) {
            thread.messages.push({ id: 'r', author: { userId: 1, name: 'ada' }, at: 2, body: sent.body });
          }

          json(res, 200, { thread });
        }
      } else if (url.pathname === '/spaces/3/functions/try' && req.method === 'POST') {
        const sent = JSON.parse(body.toString()) as { task: string; params: unknown };
        platform.tried.push(sent);
        json(res, 200, {
          status: 'completed',
          output: { value: { echoed: sent.params } },
          steps: [{ id: 'task', action: sent.task, startTime: 1, endTime: 5, logs: ['reading'] }]
        });
      } else {
        json(res, 404, { error: 'Not found' });
      }
    })();
  });

  await new Promise<void>(done => {
    server.listen(0, '127.0.0.1', () => done());
  });

  /** The draft's state as its pages are now: the one it took its name at, or one past it — an edit on the space. */
  const draftNow = (): string => {
    const pages = JSON.stringify(platform.shop.pages);
    platform.shop.pagesAtDraft ??= pages;

    return pages === platform.shop.pagesAtDraft
      ? platform.shop.draft
      : `${platform.shop.draft}~${createHash('sha256').update(pages).digest('hex').slice(0, 8)}`;
  };

  /** What `GET /spaces/:id/export` answers for Shop: the draft, a branch of it, or a published environment's snapshot. */
  const shopExport = (url: URL): { status: number; body: SpaceExport | { error: string } } => {
    const askedEnvironment = url.searchParams.get('environment') ?? 'main';
    // A branch of the draft, named apart, is a draft of its own: Shop's are the draft as it is.
    const branch = url.searchParams.get('branch') ?? undefined;
    const environment = ENVIRONMENTS.find(candidate => candidate === askedEnvironment);
    if (!environment || (branch !== undefined && environment !== 'main')) {
      return {
        status: 400,
        body: { error: `"${askedEnvironment}" is not an environment, or one a branch is made from` }
      };
    }

    const asked = url.searchParams.get('revision');
    const revisions = platform.shop.snapshots[environment] ?? {};
    const revision = asked ? Number(asked) : Math.max(0, ...Object.keys(revisions).map(Number));
    const snapshot = environment === 'main' ? undefined : revisions[revision];
    if (environment !== 'main' && !snapshot) {
      return { status: 404, body: { error: `${environment} has no snapshot to take out` } };
    }

    const pages = snapshot?.pages ?? platform.shop.pages;
    const version: SpaceExport['version'] = snapshot
      ? {
          environment,
          revision,
          snapshot: { description: snapshot.description, publishedAt: '2026-10-01T00:00:00.000Z' }
        }
      : { environment: 'main', ...(branch === undefined ? {} : { branch }), revision: 0, snapshot: null };

    return {
      status: 200,
      body: {
        format: 1,
        space: { id: 3, name: 'Shop', permanentUrl: 'shop' },
        version,
        draft: snapshot ? null : draftNow(),
        authoring: url.searchParams.get('source') === 'cloud' ? null : { exportName: 'shop', files: pages },
        actions: [],
        connectors: [],
        functions: platform.functions,
        data: platform.data,
        instructions: platform.instructions,
        source: { files: {}, dependencies: platform.shop.dependencies, runtime: null, plugins: [] },
        builtOnly: { plugins: [], runtime: null },
        assets: [{ url: `${platform.api}/files/shop/assets/prices.json`, path: 'assets/prices.json' }],
        variables: [],
        credentials: [],
        visitorRoles: [],
        tenants: [],
        report: { conflicts: [], rangeConflicts: [], corrections: [] }
      }
    };
  };

  const platform: FakePlatform = {
    // A listening server always has an address object; only a pipe's is a string.
    api: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    choose: 'space:3',
    scopes: [],
    revoked: [],
    registrations: [],
    uploads: [],
    sources: [],
    cdns: [
      {
        identifier: 'cdn-main',
        name: 'Main',
        provider: 'r2',
        buckets: [{ identifier: 'main-files', name: 'Files', domain: 'https://cdn.example.com' }]
      }
    ],
    valid: new Set(),
    refuseAll: false,
    renewable: new Set(),
    expiresIn: 3600,
    functions: { files: {}, version: 'v0' },
    storageFull: false,
    data: { files: {}, version: 'd0' },
    instructions: { files: {}, version: 'i0' },
    assets: {},
    tried: [],
    runtime: { pushed: [], variables: new Map(), tooSmall: null },
    activity: { pages: [], asked: [] },
    comments: { threads: [], asked: [] },
    sketches: { kept: [], asked: [] },
    handover: { reviews: [], notes: undefined, decisions: [], asked: [] },
    shop: {
      pages: { 'index.ts': 'export const shop = {};\n' },
      dependencies: {},
      snapshots: {},
      draft: 'draft-1',
      worked: true,
      imports: []
    },
    browser: url => {
      const asked = new URL(url).searchParams;
      const scope = asked.get('scope') ?? '';
      platform.scopes.push(scope);
      const code = `code-${platform.scopes.length}`;
      pending.set(code, {
        challenge: asked.get('code_challenge') ?? '',
        target: scope.split(' ').includes('space') ? platform.choose : 'account'
      });
      const callback = new URL(asked.get('redirect_uri') ?? '');
      callback.search = new URLSearchParams({ code, state: asked.get('state') ?? '' }).toString();
      void fetch(callback);
    },
    close: () =>
      new Promise<void>(done => {
        server.closeAllConnections();
        server.close(() => done());
      })
  };

  return platform;
};
