import { placeServed } from '@plitzi/sdk-kernel/deployment';
import { requestAuthority, requestOrigin } from '@plitzi/sdk-kernel/http';
import { SPACE_TOKEN_PARAM } from '@plitzi/sdk-kernel/identity';
import { PREVIEW_TOKEN_PARAM, readDraftToken } from '@plitzi/sdk-kernel/identity';
import { authorizesDebugging } from '@plitzi/sdk-kernel/identity';
import { privateOriginsOf } from '@plitzi/sdk-kernel/outbound';
import { debugCookieName } from '@plitzi/sdk-shared/devTools';
import { flagUserFromSSR, flagValues, resolveFlags } from '@plitzi/sdk-shared/flags';
import { requestFlagOverrides } from '@plitzi/sdk-shared/flags';
import { cookieFromHeader } from '@plitzi/sdk-shared/helpers';
import {
  maintenancePageOf,
  openedByIdAlone,
  pageAddress,
  pageTypeOf,
  unavailablePageFor
} from '@plitzi/sdk-shared/navigation';
import { pluginDeclarationOf, pluginTypesOf } from '@plitzi/sdk-shared/plugins';
import {
  awaitedServerElements,
  isServerDataOn,
  notFoundProvider,
  pageElementTypes,
  pageHeadTags,
  pageNotFound,
  pageServerContext,
  pageWithheldOf,
  postponableServerElements,
  RSC_POSTPONED,
  spaceIdentity,
  untitledPageTitle,
  withholdPages
} from '@plitzi/sdk-shared/schema';
import { fontsToHead, fontUrlResolver } from '@plitzi/sdk-shared/style';
import { brandOf, tenantCss, tenantFeaturesOf, tenantIdentity, tenantPlanOf } from '@plitzi/sdk-shared/tenants';
import { themeFromCookies } from '@plitzi/sdk-shared/theme/cookie';

import { cspTemplateParams } from './contentSecurityPolicy';
import { csrfHintFor } from './csrfHint';
import { loadPluginComponents } from './loadPluginComponents';
import { movedAddress } from './movedAddress';
import { pageEndpointsOf } from './pageEndpoints';
import { registerExternalPlugins } from './registerExternalPlugins';
import { reportMissingPlugins } from './reportMissingPlugins';
import { resolvePageSeo } from './resolvePageSeo';
import { publishSpaceDocument } from './spaceDocument';
import { providersUnavailable } from './unavailable';
import { googleFontsUrlOf } from '../../core/http/stages/googleFonts';
import { pageAssets, resolveSdkAssetsDir } from '../../core/sdkAssets';
import { requestVisitorFacts, spaceAudiences } from '../../helpers/audiences';
import { buildServerInfo, documentHeadOf } from '../../helpers/buildServerInfo';
import { DEFAULT_TTL_MS } from '../../helpers/cache';
import { spaceReadsTheClock } from '../../helpers/clock';
import { requestConsent } from '../../helpers/consentCookie';
import { pageSchemaOf, sentInParts } from '../../helpers/documentParts';
import { requestExperiments } from '../../helpers/experiments';
import { hydrationPayload, offlineDataWith, spaceDocument } from '../../helpers/hydrationPayload';
import { createOfflineDataLoader } from '../../helpers/offlineDataLoader';
import { requestPaintedStateWithDefaults } from '../../helpers/paintedCookie';
import { resolveDebugMode } from '../../helpers/resolveDebugMode';
import { requestRollout } from '../../helpers/rollout';
import { visitorScheme } from '../../helpers/visitorScheme';
import { iconGlyphsAt } from '../icons/glyphs';
import { iconFacesCss, spaceIconsOf } from '../icons/spaceIcons';
import { matchRscPage } from '../rsc/matchRscPage';

import type { ComponentProps } from './Component';
import type { RequestMetrics } from '../../helpers/metrics';
import type { PluginManager } from '../../plugins/manager';
import type { SSRPageServerConfig } from '../../types';
import type { SSRPlugin } from '../../types';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { SSRRequest, SSRTemplateProps } from '@plitzi/sdk-kernel/types';
import type {
  Environment,
  OfflineDataRaw,
  PluginDeclaration,
  PluginEntry,
  ServerTenant,
  SpaceMaintenance,
  SSRRenderResult,
  Style,
  Theme
} from '@plitzi/sdk-shared';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';
import type { PageWithheld } from '@plitzi/sdk-shared/schema';
import type { FC } from 'react';

/**
 * The theme a space declares a first visit starts in, when it declares one other than `system`.
 *
 * `Partial`, because a style document written before themes existed has no `theme` at all, and a published space
 * is rendered from whatever document it was published with.
 */
const declaredTheme = (style: Partial<Pick<Style, 'theme'>> | undefined): Theme | undefined => {
  const declared = style?.theme?.default;

  return declared && declared !== 'system' ? declared : undefined;
};

// A plugin's declaration is read off the component the process imported once, so it is made once per component.
const declarations = new WeakMap<FC, PluginDeclaration>();

const declarationOf = (component: FC): PluginDeclaration => {
  const known = declarations.get(component);
  if (known) {
    return known;
  }

  const declaration = pluginDeclarationOf(component);
  declarations.set(component, declaration);

  return declaration;
};

export type RenderPrep = {
  componentProps: ComponentProps;
  entries: PluginEntry[];
  templateParams: SSRTemplateProps & { offlineData: string };
  /**
   * False for a render that must not be served from a cache: it carries this request's own runs, a tester's flags, or
   * what a provider read with the visitor's own cookies.
   */
  cacheable: boolean;
  /**
   * Kept only this long, not the cache's TTL: a page drawn with what its server providers answered (`cache.dataTtlMs`).
   * Absent for a page kept the cache's whole TTL.
   */
  keepForMs?: number;
  /** A server provider of the page said its address shows nothing (`notFound`): sent with status 404. */
  notFound: boolean;
  /**
   * Sent with the page: what was drawn for this visitor just now and is kept in their cookies — the variants of the
   * space's A/B tests, their places in its gradual rollouts.
   */
  setCookies?: string[];
  /** The address is a 404 one of the space's redirects leads on from (`movedAddress`): answered with it, nothing drawn. */
  moved?: SSRRenderResult;
  /** The page asked for was withheld from this visitor (`access`): sent with 401 or 403, its refusal drawn. */
  refused?: PageWithheld;
  /**
   * The space is under maintenance for this visitor (`req.ctx.spaceMaintenance`): its maintenance page drawn at this
   * address with a 503 — or, where it has none (`maintenanceUnpaged`), the server's page sent in its place.
   */
  maintenance?: SpaceMaintenance;
  maintenanceUnpaged?: true;
  /** The space's unavailable page drawn in the place of the page asked (`providersUnavailable`), and why. */
  unavailable?: UnavailableFacts;
  /**
   * The space has an unavailable page drawn when it cannot be read (`platformDown`): the server keeps a copy of it now
   * and then (`UnavailableCopies.due`), and draws none for a space without.
   */
  keepsUnavailable?: true;
  /**
   * The page's server elements a kept shell may go without (`postponableServerElements`, `cache.postponeData`): the
   * shell is drawn with `shellProps` — each of them `RSC_POSTPONED` — and its hydration payload (`templateParams`) says
   * the same, while `componentProps` carry what they answered, which each visit draws their branches with (`resume`)
   * and sends beside the page (`answers`) for the browser to hydrate them. Absent when the page waits for none, or the
   * head or the status reads one.
   */
  postponed?: {
    ids: string[];
    shellProps: ComponentProps;
    /** What each visit resumes the shell with: the page's props, its providers drawn apart as in the shell. */
    resumeProps: ComponentProps;
    answers: Record<string, unknown>;
  };
};

/** What the browser is told of a maintenance: when, until when and what it says — never who began it. */
const publicMaintenance = ({ since, until, message }: SpaceMaintenance): Omit<SpaceMaintenance, 'by'> => ({
  since,
  ...(until === undefined ? {} : { until }),
  ...(message === undefined ? {} : { message })
});

export const prepareRender = async (
  req: SSRRequest,
  config: SSRPageServerConfig,
  spaceId: number,
  environment: Environment,
  revision: number,
  pluginManager: PluginManager,
  metrics?: RequestMetrics,
  offlineDataOverride?: OfflineDataRaw,
  /** What the engine this server was handed tells a page (`PageEngine.published`); none, it runs no actions. */
  published: PageEngine['published'] = {}
): Promise<RenderPrep> => {
  const m = <T,>(name: string, fn: () => T | Promise<T>): Promise<T> =>
    metrics ? metrics.measure(name, fn) : Promise.resolve(fn());

  // A draft override (an unsaved preview) never touches the adapters — a one-shot render of in-memory edits. The space
  // is otherwise the object the server holds by its version (`withHeldDocuments`): the same across renders, never
  // written to, so it is parsed, serialised and hashed once per version rather than per render.
  // Shared with the RSC read that runs alongside this one, so the space is fetched once however many of them ask.
  const loadOfflineData = createOfflineDataLoader(() =>
    offlineDataOverride !== undefined
      ? Promise.resolve<OfflineDataRaw | undefined>(offlineDataOverride)
      : m('schema', () => config.adapters.space.document(spaceId, placeServed(req.ctx.spaceDeployment), revision))
  );

  const rawOfflineData = await loadOfflineData();
  /**
   * The space as this visitor may be sent it: a page whose `access` they do not meet is emptied before anything reads
   * it — the render, the payload, the document the browser fetches — so its content never leaves this server for them.
   * The shared cache below keeps the whole space; only what is sent is cut.
   */
  // A journey's test account is the visitor its page is drawn for: what the page holds is theirs, what it reads a guest's.
  const { testAccount } = req.ctx;
  const visitor = testAccount ?? req.ctx.user;
  const withholding = rawOfflineData ? withholdPages(rawOfflineData.schema, visitor) : undefined;
  const offlineData =
    rawOfflineData && withholding ? offlineDataWith(rawOfflineData, withholding.schema) : rawOfflineData;

  // A visitor the space's maintenance holds is drawn its maintenance page, whatever the address: the page the server
  // reads for its head and its status is that one, as the one the browser shows (`maintenance`). Nothing of the space
  // runs meanwhile, its server elements' providers included: the page is given no RSC endpoint, so none is resolved
  // here nor asked by the browser after (the endpoint refuses them too, `createSpaceMaintenanceStage`).
  const held = req.ctx.spaceMaintenance;
  // The adapter is asked only when this page has somewhere to put the answer. A space is normally a mix — one page
  // backed by a CMS, the next one static — and resolving is what costs: the providers of THIS page's server
  // elements, each an API call or a connector read. A page holding none of them would pay them for a payload no
  // element ever reads, so it is not asked at all. `{ serverData: {} }` rather than nothing, because that is what
  // the read itself would have returned, and the client treats a missing payload as one still to fetch.
  const endpoints = pageEndpointsOf(req, config, published);
  const { rscPath } = endpoints;
  const schema = offlineData?.schema;
  // Which page this URL addresses is now needed whatever the RSC settings say — the document's own title and
  // description come from it — so the match runs first and the RSC gates below read its answer.
  // The tenant this page was asked for, in a space that serves many: its brand read against the space's contract,
  // which only the document holds — every field, the tenant's value or its default.
  const deployedTenant = req.ctx.spaceDeployment?.tenant;
  const maintenancePage = held && schema ? maintenancePageOf(schema) : undefined;
  /**
   * The copy of the space's unavailable page to keep (`UNAVAILABLE_COPY_PATH`, `unavailableCopy`), for the case its
   * keeper stands in for: its server gone (`serverDown`: the browser's worker, a proxy, a CDN) or its stores
   * (`platformDown`: the server itself). A page not drawn for that case, and the copy is a 404: nothing to keep.
   */
  const copyPage = req.ctx.unavailableCopy && schema ? unavailablePageFor(schema, req.ctx.unavailableCopy) : undefined;
  const pageMatch =
    maintenancePage !== undefined
      ? { pageId: maintenancePage, routeParams: {} }
      : req.ctx.unavailableCopy
        ? copyPage === undefined
          ? undefined
          : { pageId: copyPage, routeParams: {} }
        : schema !== undefined
          ? matchRscPage(schema, req.path, visitor, deployedTenant !== undefined)
          : undefined;
  const shownMaintenance = held && maintenancePage !== undefined ? held : undefined;
  const tenantContract = schema?.settings.tenants;
  const tenantPlan = tenantContract ? tenantPlanOf(tenantContract, deployedTenant?.plan) : undefined;
  const tenantFeatures = tenantContract ? tenantFeaturesOf(tenantContract, deployedTenant?.plan) : [];
  const serverTenant: ServerTenant | undefined = deployedTenant && {
    id: deployedTenant.id,
    slug: deployedTenant.slug,
    name: deployedTenant.name,
    brand: tenantContract ? brandOf(tenantContract, deployedTenant.brand, tenantFeatures) : {},
    ...(tenantPlan === undefined ? {} : { plan: tenantPlan }),
    features: tenantFeatures
  };
  const tenantBase = deployedTenant?.basePath ?? '';
  // What the page asks this host for goes under the tenant's path, so the request names the tenant as the page did.
  const underTenant = (path: string | undefined): string | undefined =>
    path !== undefined && tenantBase !== '' && path.startsWith('/') ? `${tenantBase}${path}` : path;
  // Only an address that would be a 404, or opened by a page's id: a page always wins over a redirect from its own. Never one looked at by name (the
  // 404 page's picture), nor while the space is held, whose addresses all show its maintenance.
  const redirects = held === undefined && req.ctx.unavailableCopy === undefined && req.ctx.draftLook !== true;
  const movedOn = () =>
    redirects ? movedAddress(req, schema, { underTenant: deployedTenant !== undefined, base: tenantBase }) : undefined;
  const unanswered =
    pageMatch === undefined ||
    pageTypeOf(schema?.flat[pageMatch.pageId]?.attributes) === 'notFound' ||
    (schema !== undefined && openedByIdAlone(schema, req.path, pageMatch.pageId, deployedTenant !== undefined));
  const movedUnasked = unanswered ? movedOn() : undefined;
  const refused = pageMatch ? pageWithheldOf(schema?.flat[pageMatch.pageId]?.attributes) : undefined;
  // Only the explicit `false` is treated as an opt-out here. Whether an ABSENT flag means on or off is the adapter's
  // to decide and the two shipped ones disagree — `resolveRscData` reads it as on, `connectorRscData` as off — so
  // this gate skips on the one answer both of them agree about.
  const rscEnabled =
    rscPath !== undefined && schema !== undefined && isServerDataOn(schema) && movedUnasked === undefined;
  // A `__pt` render exists to be looked at as a picture — a thumbnail, the agent's screenshot, the builder's
  // preview pane. Nobody is at that keyboard to dismiss the dev-tools badge, and it would be baked into the
  // capture, so debugging is off for it however the deployment and the cookie are set — and with it, a tester's
  // forced flags. See `debugRendered` below for who may authorize it.
  const isPreviewRender = Boolean(req.query[PREVIEW_TOKEN_PARAM]);
  const debugAuthorized = !isPreviewRender && authorizesDebugging(config, schema?.settings);
  /**
   * The variant of each of the space's A/B tests this visitor is shown: kept in their cookie, or drawn now and kept from
   * this response on — and over them, on a page allowed to debug, what a tester forced. The server draws only that
   * variant, and the page hydrates with the same — never a draw of its own.
   */
  const experiments = requestExperiments(req, rawOfflineData?.schema, {
    draws: !isPreviewRender && offlineDataOverride === undefined,
    debugAuthorized
  });
  const serverExperiments = Object.keys(experiments.assignments).length > 0 ? experiments.assignments : undefined;
  const forcedExperiments = experiments.forced;
  const drawnExperiments = experiments.drawn;
  /**
   * Where the visitor stands in the space's gradual rollouts: the places their cookie kept, or drawn now — kept from this
   * response on, and told to the server data read alongside (`ctx.rolloutBuckets`), which their cookie cannot tell yet.
   */
  const rollout = requestRollout(
    req,
    rawOfflineData?.schema.flags,
    !isPreviewRender && offlineDataOverride === undefined
  );
  req.ctx.rolloutBuckets = rollout.buckets;
  const serverRollout = Object.keys(rollout.buckets).length > 0 ? rollout.buckets : undefined;
  const setCookies = [experiments.setCookie, rollout.setCookie].filter(cookie => cookie !== undefined);
  /**
   * What the space's audiences read of the visitor — returning, language, device — from this request, handed to the
   * browser so it hydrates the variant drawn. A page they drew is kept only under those facts (`ctx.audienceKey`, set
   * when this server already held the space); asked before the space was held, it is kept for nobody.
   */
  const audiences = rawOfflineData ? spaceAudiences(rawOfflineData.schema) : { has: false, used: [] };
  const serverVisitor = audiences.has ? requestVisitorFacts(req) : undefined;
  const audienceUnkeyed = audiences.used.length > 0 && req.ctx.audienceKey === undefined;
  // The instant the page is drawn at, for a space that shows or says things by the time: the browser hydrates at it.
  const renderedAt = rawOfflineData && spaceReadsTheClock(rawOfflineData.schema) ? Date.now() : undefined;
  const flagOverrides = await requestFlagOverrides(
    config,
    { cookie: req.headers.cookie, authority: requestAuthority(req) },
    {
      spaceId: req.ctx.spaceDeployment?.spaceId ?? spaceId,
      environment: req.ctx.spaceDeployment?.environment ?? environment
    },
    debugAuthorized
  );
  // Resolved here only to know whether a server element of this page is switched on; the page itself resolves them
  // again as it renders, from the same layers.
  const pageFlags =
    schema !== undefined && pageMatch !== undefined
      ? flagValues(
          resolveFlags(
            schema.flags,
            {
              environment: req.ctx.spaceDeployment?.environment ?? environment,
              hostname: req.hostname,
              routeParams: pageMatch.routeParams,
              queryParams: req.query,
              user: flagUserFromSSR(req.ctx.user),
              rollout: rollout.buckets
            },
            flagOverrides
          )
        )
      : undefined;
  // What the page waits for: a deferred server element is asked by the browser once the page is up, and nothing the
  // server writes now — the head, the status — may read it.
  const serverElements =
    rscEnabled && pageMatch !== undefined ? awaitedServerElements(schema, pageMatch.pageId, pageFlags) : [];
  const hasTargets = serverElements.length > 0;
  // A page with its server providers' data, in any environment: kept for seconds, not for the cache's TTL (`keepForMs`).
  const dataTtl = config.cache?.dataTtlMs ?? DEFAULT_TTL_MS.data;
  // Timed around the adapter alone, and from after the schema is in hand. An RSC read opens by joining that read —
  // the whole point of sharing the loader — and those milliseconds are already billed to `schema`; timing from the
  // call would report one read under two names and make a page that resolved nothing look like it cost a pass.
  const rscData =
    hasTargets && config.adapters.space.rscData
      ? await m('rsc', () =>
          config.adapters.space.rscData?.({
            req,
            spaceId: req.ctx.spaceDeployment?.spaceId ?? spaceId,
            environment: req.ctx.spaceDeployment?.environment ?? environment,
            revision: req.ctx.spaceDeployment?.revision ?? revision,
            user: req.ctx.user,
            loadOfflineData,
            flagOverrides
          })
        )
      : rscPath
        ? { serverData: {} }
        : undefined;

  /**
   * A provider the page cannot go without (`essential`) failed, or answered too slowly: the space's unavailable page is
   * drawn in its place, at this address, where that page says so — sent with a 503 (`withUnavailable`), its head its
   * own, never kept. What the page reads of why is `unavailable`.
   */
  const unavailable = providersUnavailable(schema, rscData?.failed);
  const drawnPageId = unavailable?.pageId ?? pageMatch?.pageId;
  // What the page reads of why it is drawn: a provider's failure, or — the copy kept for when the space cannot be
  // served — that it is down.
  const shownUnavailable: UnavailableFacts | undefined =
    copyPage !== undefined ? { reason: 'down' } : unavailable?.facts;

  const origin = requestOrigin(req);
  const navigation = {
    routeParams: pageMatch?.routeParams ?? {},
    queryParams: req.query,
    ...(origin === '' ? {} : { origin })
  };
  // What the page's own templates read: its server providers have answered by now.
  const pageContext = pageServerContext(serverElements, rscData?.serverData ?? {}, navigation, serverTenant ?? {});
  // A title written as a template says the record the page shows.
  const pageSeo = resolvePageSeo(schema, drawnPageId, pageContext);
  // A provider — or the page itself, over a provider its layout shares — saying this address shows nothing: the page
  // goes out with status 404, rendered as written.
  const notFound =
    pageMatch !== undefined && unavailable === undefined && rscData?.serverData !== undefined
      ? notFoundProvider(serverElements, rscData.serverData, navigation) !== undefined ||
        pageNotFound(schema?.flat[pageMatch.pageId]?.attributes.notFound, pageContext)
      : false;
  // A record that moved is the same: `/blog/old-name`, which its page's provider no longer knows.
  const moved = movedUnasked ?? (notFound ? movedOn() : undefined);

  const server = buildServerInfo(
    req,
    config,
    {
      ...endpoints,
      rscData
    },
    serverTenant
  );

  const assets = pageAssets(config.assetVersion);
  const sdkDevToolsStylePath = assets.devToolsCssPath;
  const sdkIconsStylePath = assets.iconsCssPath;

  /**
   * Two facts, and they have to leave this server separately.
   *
   * `debugAuthorized` is the deployment's decision and is what the client bootstrap is handed, because on the
   * client that argument is what arms the shortcut and the "currently hidden" console hint. Collapsing the
   * cookie into it — which is what this used to send — made hiding the panel on an SSR page permanent: the page
   * came back authorizing nothing, so the shortcut was dead and nothing on screen or in the console said why.
   *
   * `debugRendered` is what this particular render draws, preference included. The client derives the same
   * product from the same cookie on its first pass, so the markup it hydrates matches.
   *
   * Who may authorize it: the server first, through `debugMode`. When it said nothing, a development server does, and
   * so does the space itself (`settings.debugMode`) — an owner inspecting their own published site. The space is read
   * from what this server loaded, never from the request, so a visitor has no say in it.
   */
  const debugRendered = resolveDebugMode(
    debugAuthorized,
    // Named for this origin, port included — the browser writes it under the same name. See `debugCookieName`.
    cookieFromHeader(req.headers.cookie, debugCookieName(requestAuthority(req)))
  );

  /**
   * The runs this render's server elements started, handed to a page that may debug them — and to no other.
   *
   * Same authorization as the panel itself: a page nobody authorized is told nothing about the flows behind it, not
   * even that they ran. A render carrying them is also one nobody else may be served from a cache: those runs are
   * this request's.
   */
  const actionRuns = debugAuthorized && req.ctx.actionRuns?.length ? req.ctx.actionRuns : undefined;
  // A run of agents this server previews, for the dev tools' Run tab: asked for only where there is one.
  const runStatus = debugAuthorized && req.ctx.runStatus === true;
  // A draft session a test runner plays: the state bridge alone, never the panel a capture would picture.
  const inspector = req.ctx.inspectedDraft === true;

  // What the metering adapter decided for this page (see SSRAdapters.pageView). `firstViewCounted` is forced on
  // whatever the adapter returned: this render was already counted server-side, so the browser reporting the
  // same view again would double it.
  const { degrade, badge: meteredBadge, quotaNear: meteredNear, analytics } = req.ctx.meter ?? {};
  const clientAnalytics = analytics ? { ...analytics, firstViewCounted: true } : undefined;
  // The fact that the ACCOUNT is over its quota: only the server can state it, so a space cannot turn the notice off.
  const overQuota = degrade ? true : undefined;
  // …and nearly over it, said calmly before it is: never both.
  const quotaNear = meteredNear && !degrade ? true : undefined;
  // The deployment's attribution, decided with the metering: a space cannot remove it from its own settings either.
  const badge = meteredBadge;

  /**
   * The visitor's theme, from the cookie the SDK writes it to.
   *
   * This is the whole reason it is a cookie and not web storage: read here, the class goes on `<html>` in the
   * document the server sends, so the page arrives already painted in the right theme — no blocking script in the
   * head, and no first paint in the other theme for the SDK to correct four hundred milliseconds later.
   *
   * It travels to the browser too. The class alone would settle what the page LOOKS like, but a space can bind to
   * `{{ theme.resolved }}` or gate a rule on the scheme, and a client that started at `system` while the server
   * rendered `dark` would hydrate different markup and throw away the tree.
   *
   * Absent — a first visit — the space's own default applies (`style.theme.default`), painted by the server like a
   * choice would be. A default of `system` stamps nothing and the stylesheet's media queries answer, which is exactly
   * right for a space that did not pick.
   */
  const theme = themeFromCookies(req.headers.cookie) ?? declaredTheme(offlineData?.style);
  /**
   * And what a `system` theme resolves to, as the browser will resolve it: the machine's scheme, from the client hint
   * (Chromium, once asked — `Accept-CH`) or the cookie the SDK keeps it in. Without it the server drew `light`, and a
   * picture whose address names the scheme was asked for in light and again in dark as the page hydrated.
   */
  const scheme = visitorScheme(req);

  /**
   * What the visitor decided of the site's cookies, from the cookie the `cookieConsent` element keeps it in: the page is
   * drawn with the banner only while nothing was decided, and with a video's player once its category is granted — and
   * hydrates with the same, so nothing is swapped. Part of the page's cache key (`buildHtmlCacheKey`).
   */
  const consent = requestConsent(req);

  /**
   * The kept state the first paint depends on, from the cookie the SDK writes the space's `settings.paintedState` to.
   *
   * The theme's reasoning, for the space's own state: web storage is the browser's alone, so what a visitor chose — the
   * tool a toolbar shows, their name in an avatar — would reach the page only after hydration, and be swapped in over
   * the defaults the server drew. Read here, the server draws with it, and the page starts from the same values: it
   * travels as the SDK's `state`, the starting `runtime.state`, in the render and in the payload alike, or the client
   * would hydrate other markup. Only the keys the space declares, only with `keepState` on, and of an entry another
   * account wrote than the one this request proved, only the browser's (`browserState`). A key it holds none of, for an
   * account the request proved, is the deployment's default (`paintedDefaults`) — the one its providers asked with.
   */
  const paintedState = (
    await requestPaintedStateWithDefaults(
      req,
      schema?.settings,
      {
        spaceId: req.ctx.spaceDeployment?.spaceId ?? spaceId,
        environment: req.ctx.spaceDeployment?.environment ?? environment,
        account: req.ctx.user?.id
      },
      config.paintedDefaults
    )
  ).state;

  /**
   * The two layers of the space's flags this server answers for. Its own (`config.flags`), asked per space when it
   * serves several; and the ones a tester forced from the dev tools, read from their cookie — only for a page allowed
   * to debug, or any visitor could switch on a feature still behind a flag. Both travel to the browser beside the
   * page, so it hydrates with the flags it was drawn with.
   */
  const { server: serverFlags, qa: forcedFlags } = flagOverrides;

  /**
   * The space travels beside the page rather than in it, fetched while the scripts are — see `spaceDocument`.
   *
   * Not for a draft, which no other process could produce when the fetch reaches it, and not for a deployment's own
   * template, which was written for the space inline; a page with no script needs no space at all.
   */
  /**
   * A page that named its space with a token in its address (`?access-token=`, how a host serving many spaces is asked
   * for one) has its document asked for the same way: fetched bare, the host's own space answered it — another space's
   * document, hydrated over this one's page.
   */
  const spaceToken = req.query[SPACE_TOKEN_PARAM];
  /**
   * The compiled stylesheet as a file the page's head links, rather than in the page (`styleSheetOf`) — except where no
   * other request could answer for that file: a draft's unsaved styles, and a space named by a token, whose file would
   * be asked for by the host and answered with the host's own space; and under a deployment's own template, which does
   * not know to link it.
   */
  const linkStyle = offlineDataOverride === undefined && !spaceToken && config.templateFn === undefined;
  /**
   * The space in parts (`documentParts`): this page's own elements and its layouts', the rest named and fetched as a
   * link to it is followed. Only where the document travels beside the page under the host's own name — whole for a
   * draft, a space named by a token (`linkStyle`), a deployment's own template, and a URL that is no page.
   */
  const inParts =
    linkStyle &&
    config.ssrOnly !== true &&
    pageMatch !== undefined &&
    // The unavailable page drawn in the place of the page asked: the space whole, whichever the browser draws next.
    unavailable === undefined &&
    offlineData !== undefined &&
    sentInParts(offlineData.schema);
  const sentData = inParts
    ? offlineDataWith(offlineData, pageSchemaOf(offlineData.schema, withholding?.withheld ?? [], pageMatch.pageId))
    : offlineData;
  // Rendered from the document the page is sent, so the server draws the `<link>` the browser hydrates.
  const document = sentData !== undefined ? spaceDocument(sentData, { linkStyle }) : undefined;
  // The glyphs the space names, as faces of their own — asked for by the host, like the stylesheet, so only where it
  // is linked; elsewhere the page draws its icons from the whole font.
  const sdkDir = linkStyle && rawOfflineData ? resolveSdkAssetsDir() : undefined;
  const spaceIcons = sdkDir && rawOfflineData ? spaceIconsOf(rawOfflineData, iconGlyphsAt(sdkDir)) : undefined;
  const csrfHint = await csrfHintFor(config, {
    spaceId: req.ctx.spaceDeployment?.spaceId ?? spaceId,
    environment: req.ctx.spaceDeployment?.environment ?? environment
  });
  const publishedDocument =
    document !== undefined &&
    offlineDataOverride === undefined &&
    config.templateFn === undefined &&
    config.ssrOnly !== true
      ? publishSpaceDocument(
          spaceId,
          environment,
          document,
          withholding?.kept ?? [],
          inParts ? pageMatch.pageId : undefined
        )
      : undefined;
  // Under the tenant's path: what the document holds is this visitor's, and what they hold is the tenant's to say.
  const spaceDocumentPath = underTenant(
    publishedDocument && spaceToken
      ? `${publishedDocument}${publishedDocument.includes('?') ? '&' : '?'}${SPACE_TOKEN_PARAM}=${encodeURIComponent(spaceToken)}`
      : publishedDocument
  );

  /**
   * Whether the page may be served to anybody else — `cacheable` below, but for its providers' data: not a render that
   * carries this request's runs, a tester's flags or variants, what a provider read with the visitor's cookies, or the
   * cookies drawn for this visitor.
   */
  const keepable =
    actionRuns === undefined &&
    forcedFlags === undefined &&
    req.ctx.readAsVisitor !== true &&
    setCookies.length === 0 &&
    !audienceUnkeyed &&
    forcedExperiments === undefined &&
    held === undefined &&
    // The unavailable page in the page's place is this visit's alone: never kept, nor kept as a shell.
    unavailable === undefined;
  /**
   * What a kept shell of this page goes without: every server element it waits for, or none — drawn on each visit with
   * what it answers then, the rest of the page kept its whole TTL. Never one the head or the status reads.
   */
  const postponedIds =
    keepable &&
    config.cache?.postponeData !== false &&
    // A page streamed is drawn as it goes out: there is no whole shell to keep (`buildBody` alone postpones).
    config.streaming !== true &&
    offlineDataOverride === undefined &&
    rscData &&
    pageMatch !== undefined
      ? postponableServerElements(schema?.flat[pageMatch.pageId], serverElements)
      : [];
  const shellServer: typeof server =
    postponedIds.length > 0 && rscData && server.ssr
      ? {
          ...server,
          ssr: {
            ...server.ssr,
            rscData: {
              ...rscData,
              serverData: {
                ...rscData.serverData,
                ...Object.fromEntries(postponedIds.map(id => [id, { [RSC_POSTPONED]: true }]))
              }
            }
          }
        }
      : server;

  /** The page server's word, for the shell and its resume, of what it draws apart: never in the browser's payload. */
  const drawnApart = (props: typeof server): typeof server =>
    props.ssr?.rscData
      ? { ...props, ssr: { ...props.ssr, rscData: { ...props.ssr.rscData, drawnApart: postponedIds } } }
      : props;

  const offlineDataStr = hydrationPayload(
    offlineData,
    {
      offlineMode: true,
      environment,
      renderMode: 'raw',
      // The shell's, where it goes without its server elements: the page brings their answers beside it.
      server: shellServer,
      sdkDevToolsStylePath,
      sdkIconsStylePath,
      ...(theme ? { theme } : {}),
      ...(scheme ? { scheme } : {}),
      ...(paintedState ? { state: paintedState } : {}),
      ...(clientAnalytics ? { analytics: clientAnalytics } : {}),
      ...(overQuota ? { overQuota } : {}),
      ...(shownMaintenance ? { maintenance: publicMaintenance(shownMaintenance) } : {}),
      ...(shownUnavailable ? { unavailable: shownUnavailable } : {}),
      // Its maintenance page — or its unavailable page, drawn when its server cannot be reached — kept for when this
      // server cannot be reached: where the space has one (`offline.ts`).
      ...(schema && (maintenancePageOf(schema) !== undefined || unavailablePageFor(schema, 'serverDown') !== undefined)
        ? { offlineFallback: true }
        : {}),
      ...(quotaNear ? { quotaNear } : {}),
      ...(badge ? { badge } : {}),
      ...(actionRuns ? { actionRuns } : {}),
      ...(runStatus ? { runStatus } : {}),
      ...(inspector ? { inspector } : {}),
      ...(serverFlags ? { serverFlags } : {}),
      ...(forcedFlags ? { forcedFlags } : {}),
      ...(serverExperiments ? { serverExperiments } : {}),
      ...(forcedExperiments ? { forcedExperiments } : {}),
      ...(drawnExperiments ? { drawnExperiments } : {}),
      ...(serverRollout ? { serverRollout } : {}),
      ...(serverVisitor ? { serverVisitor } : {}),
      ...(consent ? { consent } : {}),
      ...(testAccount ? { testAccount } : {}),
      ...(renderedAt === undefined ? {} : { renderedAt })
    },
    { apart: spaceDocumentPath !== undefined, linkStyle }
  );

  const pluginNames = req.ctx.spaceDeployment?.pluginNames ?? [];
  const pluginSources = req.ctx.spaceDeployment?.pluginSources;

  const pluginBaseNames = new Set(pluginNames.map(n => n.replace(/@[^@]*$/, '')));
  const dynamicNames: string[] = [];
  if (pluginSources) {
    for (const [pluginName, pluginSource] of Object.entries(pluginSources)) {
      const key = pluginManager.ensure(pluginName, pluginSource);
      if (!pluginBaseNames.has(pluginName)) {
        dynamicNames.push(key);
      }
    }
  }

  const autoLoad = config.plugins?.autoLoad !== false;
  const externalNames = autoLoad
    ? await m('extPlugins', () =>
        registerExternalPlugins(
          pluginManager,
          offlineData,
          { privateOrigins: privateOriginsOf(config.outbound?.privateOrigins) },
          pluginBaseNames
        )
      )
    : [];

  const allPluginNames = [...pluginNames, ...dynamicNames, ...externalNames];
  const entries = allPluginNames.length > 0 ? await pluginManager.getEntries(allPluginNames) : [];

  const pluginComponents = await m('plugins', () => loadPluginComponents(entries, pluginManager.getComponents()));
  reportMissingPlugins(
    spaceId,
    schema,
    new Set([...Object.keys(pluginComponents), ...entries.map(entry => entry.keyName)])
  );

  const templateEntries = entries.length > 0 ? entries : req.ctx.spaceDeployment?.templateProps?.plugins;
  // `pluginComponents` is the exact set this render had a component for, so it is the only honest answer to
  // "was this plugin in the HTML" — it accounts for the ones served from a CDN and for the ones whose import
  // failed, without either of them having to declare it.
  /**
   * The plugins this page draws none of: the browser is sent what they declare, and loads one when a page that draws
   * it is opened. Their code is what the first paint waited on — a page of the website downloaded the builder's.
   *
   * Only one the server holds the component of can wait, since its declaration is read from it; a page matched to
   * nothing, which cannot say what it draws, waits for none.
   */
  const pageTypes =
    schema !== undefined && drawnPageId !== undefined ? pageElementTypes(schema, drawnPageId) : undefined;
  const deferredOf = (entry: PluginEntry): PluginDeclaration | undefined => {
    const plugin = pageTypes && entry.js ? (pluginComponents[entry.keyName] as SSRPlugin | undefined) : undefined;
    if (!plugin) {
      return undefined;
    }

    const declaration = declarationOf(plugin.component);

    return pluginTypesOf(entry.keyName, declaration).some(type => pageTypes?.has(type)) ? undefined : declaration;
  };
  const templatePlugins = templateEntries?.map(entry => {
    const deferred = deferredOf(entry);

    return { ...entry, ssr: entry.keyName in pluginComponents, ...(deferred ? { deferred } : {}) };
  });
  // React's development build — its warnings and readable errors — for the page that draws the dev tools, which is what
  // the visitor chose (shift+F12) within what the deployment allows: the production build otherwise, authorized or not.
  // A page already running keeps its React; the choice shows on the next load.
  const vendorJs = debugRendered ? assets.devVendorJsPath : assets.vendorJsPath;

  // What a link preview reads of the page — its words as the deployment and the page say them, its picture, its own
  // address — and the space's icon and language: written into the head, which a preview reads without running the page.
  const headDefaults = documentHeadOf(req, config);
  const identity = tenantIdentity(spaceIdentity(schema?.settings), tenantContract, serverTenant);
  const drawnPage = drawnPageId === undefined ? undefined : schema?.flat[drawnPageId];
  const title = pageSeo.title ?? untitledPageTitle(drawnPage?.attributes, identity.siteName, headDefaults.title);
  const description = pageSeo.description ?? headDefaults.description;
  // The page's own address, whichever of its addresses was asked: what a search engine keeps it under.
  const address =
    schema !== undefined && drawnPageId !== undefined ? pageAddress(schema, drawnPageId, req.path) : req.path;
  const head = pageHeadTags(
    {
      title,
      ...(description ? { description } : {}),
      ...(pageSeo.robots ? { robots: pageSeo.robots } : {}),
      ...(pageSeo.image ? { image: pageSeo.image } : {}),
      ...(pageSeo.imageAlt ? { imageAlt: pageSeo.imageAlt } : {}),
      ...(pageSeo.type ? { type: pageSeo.type } : {})
    },
    identity,
    origin === '' ? '' : `${origin}${tenantBase}${address === '/' && tenantBase !== '' ? '' : address}`,
    // The picture the deployment makes of the space, for a page and a space that name none — where it makes one.
    headDefaults.shareImage
  );
  const tenantStyle = serverTenant && tenantContract ? tenantCss(tenantContract, serverTenant.brand) : '';

  const componentProps: ComponentProps = {
    plugins: Object.keys(pluginComponents).length > 0 ? pluginComponents : undefined,
    offlineData: document?.data,
    server,
    environment: req.ctx.spaceDeployment?.environment ?? environment,
    debugMode: debugRendered,
    sdkDevToolsStylePath,
    sdkIconsStylePath,
    overQuota,
    ...(shownMaintenance ? { maintenance: publicMaintenance(shownMaintenance) } : {}),
    ...(shownUnavailable ? { unavailable: shownUnavailable } : {}),
    quotaNear,
    badge,
    theme,
    ...(scheme ? { scheme } : {}),
    ...(paintedState ? { state: paintedState } : {}),
    ...(serverFlags ? { serverFlags } : {}),
    ...(forcedFlags ? { forcedFlags } : {}),
    ...(serverExperiments ? { serverExperiments } : {}),
    ...(forcedExperiments ? { forcedExperiments } : {}),
    ...(drawnExperiments ? { drawnExperiments } : {}),
    ...(serverRollout ? { serverRollout } : {}),
    ...(serverVisitor ? { serverVisitor } : {}),
    ...(consent ? { consent } : {}),
    ...(testAccount ? { testAccount } : {}),
    ...(renderedAt === undefined ? {} : { renderedAt })
  };

  return {
    componentProps,
    entries,
    templateParams: {
      // One per render, written on the template's own scripts and named by the page's Content-Security-Policy (`cspMode`).
      ...cspTemplateParams(config.security, req.ctx.spaceDeployment),
      title,
      jsPath: assets.jsPath,
      cssPath: assets.cssPath,
      iconsCssPath: sdkIconsStylePath,
      ...(spaceIcons ? { iconFaces: iconFacesCss(spaceIcons) } : {}),
      // The tenant's tokens over the space's, after its stylesheet: one stylesheet for every tenant, a few lines each.
      ...(tenantStyle === '' ? {} : { tenantCss: tenantStyle }),
      // The path a tenant named by its path is under: what the page asks its host for goes under it (`underTenantBase`).
      ...(tenantBase === '' ? {} : { tenantBase }),
      ...(csrfHint ? { csrfHint } : {}),
      spaceDocumentPath,
      styleSheetPath: document?.data.style.cacheHref,
      react: vendorJs,
      reactJsx: vendorJs,
      reactDom: vendorJs,
      reactDomClient: vendorJs,
      reactCompilerRuntime: vendorJs,
      /**
       * The class this document wears, straight onto `<html>` — see `theme` above.
       *
       * `system` and "never chose" both write nothing, and the silence is the mechanism: the stylesheet's
       * `prefers-color-scheme` queries are guarded on the absence of these classes, so stamping one would freeze the
       * page against the machine it is running on.
       */
      themeClass: theme && theme !== 'system' ? theme : undefined,
      /**
       * The space's own families, requested by the document itself.
       *
       * Ahead of the deployment's `templateProps` because a deployment cannot know them: they are a fact about the
       * space's style document, and a page whose text is laid out in a face the browser has not been asked for is
       * a page that renders in a fallback and then reflows.
       */
      fonts: fontsToHead(
        offlineData?.style.fonts ?? [],
        fontUrlResolver(config.fonts?.baseUrl),
        googleFontsUrlOf(config)
      ),
      ...req.ctx.spaceDeployment?.templateProps,
      // Applied last on purpose: the page speaks for itself. A deployment's `templateProps` is a space-wide
      // default and stays in charge of pages that declare nothing, which is what makes this safe to turn on for
      // deployments that already set a title of their own.
      ...pageSeo,
      head,
      plugins: templatePlugins,
      // The authorization, not what was drawn: see `debugAuthorized` above.
      debugMode: debugAuthorized,
      ssrOnly: config.ssrOnly === true,
      ...(inspector ? { testFrame: true } : {}),
      // The page listens for what changes under it (`updatePages`, `reloadPages`): only when asked for — a draft for its
      // own changes alone, by the token it was resolved from.
      livePages: config.livePages === true,
      // A plugin swapped where it is drawn when the server builds it again, which only a server developing does.
      hotPlugins: config.livePages === true && config.devMode === true,
      ...(config.livePages === true && offlineDataOverride !== undefined ? { liveDraft: readDraftToken(req) } : {}),
      offlineData: offlineDataStr
    },
    // Neither a render carrying this request's runs nor one drawn with a tester's forced flags is anybody else's page;
    // one read with the visitor's cookies is not even theirs a minute later; nor one drawing a visitor's variants, which
    // the next visitor with no cookie must be drawn for themselves, nor one showing the variants a tester forced.
    // A page drawn with what its server providers answered is kept only for seconds (`keepForMs`): the space under it
    // is kept the cache's TTL, its data changes with no edit — and `0` keeps none of them.
    cacheable: keepable && !(hasTargets && dataTtl <= 0 && postponedIds.length === 0),
    ...(hasTargets && dataTtl > 0 && postponedIds.length === 0 ? { keepForMs: dataTtl } : {}),
    notFound,
    ...(moved ? { moved } : {}),
    ...(shownMaintenance ? { maintenance: shownMaintenance } : {}),
    ...(held && maintenancePage === undefined ? { maintenanceUnpaged: true as const } : {}),
    ...(unavailable ? { unavailable: unavailable.facts } : {}),
    ...(schema && unavailablePageFor(schema, 'platformDown') !== undefined ? { keepsUnavailable: true as const } : {}),
    ...(setCookies.length > 0 ? { setCookies } : {}),
    ...(refused ? { refused } : {}),
    ...(postponedIds.length > 0
      ? {
          postponed: {
            ids: postponedIds,
            shellProps: { ...componentProps, server: drawnApart(shellServer) },
            resumeProps: { ...componentProps, server: drawnApart(server) },
            // Only what answered: one left out (its `when` said no) is absent here, as it is from a page drawn whole.
            answers: Object.fromEntries(
              postponedIds
                .filter(id => rscData?.serverData !== undefined && id in rscData.serverData)
                .map(id => [id, rscData?.serverData?.[id]])
            )
          }
        }
      : {})
  };
};
