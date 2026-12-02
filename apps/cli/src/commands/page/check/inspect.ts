import {
  dataIssues,
  failedFlowText,
  inspectDocument,
  inspectPage,
  openPage,
  readDevTools
} from '@plitzi/sdk-authoring';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { DEFAULT_DEFER_AFTER_MS, withheldPageOf } from '@plitzi/sdk-shared/schema';

import { landingProblem, saySignedIn, signInWhereSent } from './account';
import { awaitHydration } from '../hydration';
import { busyOf } from './busy';
import { oneColourCanvases } from './canvases';
import { clickEffects, selectorOf } from './click';
import { flushEdgesInPage, missedExpectations, sightSaid, textsInPage, wrappedLabelsInPage } from './expect';
import { listRows } from './lists';
import { notAuthoredReport } from './notAuthored';
import { splitRefusals } from './refusals';
import { serverFailedIssues } from './serverFailures';
import {
  contentBound,
  isNotFoundPage,
  markedIn,
  meantPage,
  noPageMessage,
  notShown,
  pageFor,
  serverProviderOf
} from './space';
import { namedOf, unheldNames } from './stateNames';
import { statusIssuesOf } from './status';
import { elementStyles } from './styles';
import { faintTexts, textGrounds } from './themes';
import { LONG_TASKS, projectSettling } from '../../../browser';
import { playedOn } from '../shot/steps';
import { prepareVisit, spaceFailureOn } from '../visit';
import { RUNNING_WAIT_MS, readOnceFlowsEnd } from './running';

import type { Account } from './account';
import type { VisitView } from '../visit';
import type { ConsoleLine } from './refusals';
import type { Authored } from './space';
import type { CheckAsk, CheckIssue, CheckReport, ClickAsk, Expectation } from './types';
import type { Browser, BrowserPage } from '../../../browser';
import type { Schema } from '@plitzi/sdk-shared';

/** Under it a page is a phone's or a tablet's: laid out for a finger, with no pointer to hover with. */
const HOVER_WIDTH = 1024;

/**
 * What the page has once hydrated and the server's HTML did not: inside a server provider, an issue per provider — its
 * answer was meant to be in the page as it arrived; anywhere else, what the browser renders on its own, said apart.
 */
const lateElements = (
  schema: Schema | undefined,
  served: Set<string>,
  hydrated: string[],
  width: number
): { issues: CheckIssue[]; browserOnly: string[] } => {
  const late = [...new Set(hydrated)].filter(id => !served.has(id));
  const byProvider = new Map<string, string[]>();
  const browserOnly: string[] = [];
  for (const id of late) {
    const provider = schema ? serverProviderOf(schema, id) : undefined;
    if (provider) {
      byProvider.set(provider, [...(byProvider.get(provider) ?? []), id]);
    } else {
      browserOnly.push(id);
    }
  }

  const issues = [...byProvider].map(([provider, ids]): CheckIssue => ({
    code: 'not-server-rendered',
    message: `apiContainer "${provider}" is resolved on the server, and ${String(ids.length)} of what it holds was not in the HTML the server sent (${ids.slice(0, 6).join(', ')}${ids.length > 6 ? ', …' : ''}) — it arrived after the page, so the first paint and a crawler miss it. One slower than the page waits for (the server's \`rsc.deferAfterMs\`, ${String(DEFAULT_DEFER_AFTER_MS)} ms by default) is sent after it on purpose: \`defer: false\` on it makes the page wait`,
    elementId: provider,
    width
  }));

  return { issues, browserOnly };
};

/**
 * A submit the browser stopped, as findings of the page: the form speaks in a bubble no style reaches, in the browser's
 * language, before the space's own words — a run's lines could not hold "the browser holds nothing back" while a
 * check passed. Each field as the page noted it, `<id> — <what the bubble said>`.
 */
export const heldBackIssues = (fields: readonly string[], width: number): CheckIssue[] =>
  fields.map(field => ({
    code: 'form-held-back',
    message: `the browser held the form back: ${field} — its own bubble, before any flow of the submit ran: noValidate: true on the form, and the field says its requiredMessage`,
    elementId: field.split(' — ')[0],
    width
  }));

/**
 * Goes to `path` the way a visitor does: a click on a link of the page that goes there — `href` the path itself, or the
 * page's own address for it — and the space's client navigation. What it could not do, said; nothing when it went.
 */
const followLink = async (page: BrowserPage, origin: string, path: string): Promise<string | undefined> => {
  const selector = `a[href="${path}"], a[href="${origin}${path}"]`;
  const links = page.locator(selector);
  if ((await links.first().count()) === 0) {
    return `--then ${path}: no link on the page goes there — a visitor could not get to it from here (check it on its own)`;
  }

  // The one a visitor sees at this width: the nav's own, hidden at 390 behind the burger, timed out where the footer's
  // link was on screen (a run's t-retro-pages).
  const link = links.filter({ visible: true }).first();
  if ((await link.count()) === 0) {
    return `--then ${path}: every link that goes there is hidden at this width — a visitor here opens a menu first (check it on its own, or click it open with --click)`;
  }

  await link.click({ timeout: 3000 });
  let arrived = false;
  for (let waited = 0; waited < 10_000 && !arrived; waited += 200) {
    arrived = (await page.evaluate(() => window.location.pathname, undefined)) === path;
    if (!arrived) {
      await page.waitForTimeout(200);
    }
  }

  if (!arrived) {
    return `--then ${path}: the link was clicked, and the page stayed at ${new URL(page.url()).pathname}`;
  }

  // Let what the next page reads arrive, as a load would: providers, then a paint.
  await page.waitForTimeout(800);

  return undefined;
};

/**
 * An image the probe calls never loaded that the browser was answered for (2xx): it loaded and draws no size of its own
 * — an SVG with a viewBox and no width or height, a flag — which the browser reports as 0 wide (every
 * country flag of the schedules, failing each check of the home).
 */
export const answeredImage = (issue: { code: string; message: string }, answered: ReadonlySet<string>): boolean => {
  if (issue.code !== 'image-not-loaded') {
    return false;
  }

  const address = /https?:\/\/\S+/.exec(issue.message)?.[0];

  return address !== undefined && answered.has(address);
};

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
};

/**
 * How a browser says a host let a request go — timed out, reset, closed, answered nothing: a busy host's, not a wrong
 * address's (a name that does not resolve, a 404) — which stays the page's to fix.
 */
export const HOST_TROUBLE =
  /ERR_(TIMED_OUT|CONNECTION_(RESET|CLOSED|TIMED_OUT)|EMPTY_RESPONSE|HTTP2_\w+|QUIC_\w+|NETWORK_CHANGED)/;

/**
 * The address an image issue names, when it is one the browser was told to ask again later (429) — or, for the images
 * of one other host said together ("64 images from cdn… did not load"), that host, when it held any of them back: the
 * finding names no address, and a run's checks failed on a third party's busy CDN, then passed on a rerun.
 */
export const throttledImage = (
  issue: { code: string; message: string },
  throttled: ReadonlySet<string>
): string | undefined => {
  if (issue.code !== 'image-not-loaded') {
    return undefined;
  }

  const address = /https?:\/\/\S+/.exec(issue.message)?.[0];
  if (address !== undefined) {
    return throttled.has(address) ? address : undefined;
  }

  const host = /^\d+ images from (\S+) did not load/.exec(issue.message)?.[1];

  return host !== undefined && [...throttled].some(url => hostOf(url) === host) ? host : undefined;
};

/** React's word for a page whose server markup the browser drew otherwise: its message, or its minified number. */
const HYDRATION = /hydrat|Minified React error #(418|423|425)/i;

/**
 * Run in the page: each element whose words the server's HTML (`served`) drew otherwise than the page does now — the
 * innermost, as a parent differs because its child does. Self-contained: it is sent to the browser as it is.
 */
export const drawnOtherwise = (served: string): string[] => {
  const words = (node: Element): string => node.textContent.replace(/\s+/g, ' ').trim();
  const before = new Map(
    Array.from(new DOMParser().parseFromString(served, 'text/html').querySelectorAll('[data-plitzi-el]'), node => [
      node.getAttribute('data-plitzi-el') ?? '',
      words(node)
    ])
  );
  const differs = (node: Element): boolean => {
    const there = before.get(node.getAttribute('data-plitzi-el') ?? '');

    return there !== undefined && there !== words(node);
  };

  return Array.from(document.querySelectorAll('[data-plitzi-el]')).flatMap(node =>
    differs(node) && !Array.from(node.querySelectorAll('[data-plitzi-el]')).some(differs)
      ? [
          `${node.getAttribute('data-plitzi-el') ?? ''} ("${(before.get(node.getAttribute('data-plitzi-el') ?? '') ?? '').slice(0, 40)}" from the server → "${words(node).slice(0, 40)}" in the browser)`
        ]
      : []
  );
};

/**
 * The HTML the server sends for `address`, asked as the page is — its cookies: a signed-in page's read as a guest's
 * missed every provider only an account sees (a run's scout read six of them "not in the HTML the server sent").
 */
export const serverHtml = async (page: Pick<BrowserPage, 'request'>, address: string): Promise<string> =>
  (await page.request.get(address)).text();

/**
 * A hydration error, said with the elements whose text the server and the browser drew differently — React names none
 * in a build ("Hydration failed" for the hero's time, found by reading the diff). The server's HTML is
 * asked again as the page is (its cookies), and each named element's text set beside the page's now.
 */
const namedHydration = async (page: BrowserPage, address: string, errors: readonly string[]): Promise<string[]> => {
  if (!errors.some(error => HYDRATION.test(error))) {
    return [...errors];
  }

  const html = await serverHtml(page, address).catch(() => undefined);
  const differ = html === undefined ? [] : await page.evaluate(drawnOtherwise, html).catch(() => []);

  return errors.map(error =>
    HYDRATION.test(error) && differ.length > 0
      ? `${error} — drawn otherwise by the server and the browser: ${differ.slice(0, 5).join('; ')}${differ.length > 5 ? `; ${String(differ.length - 5)} more` : ''}. A text the browser computes (a visitor's time, its zone) is drawn after hydration, never on the server`
      : error
  );
};

/** What the page open in `page` is checked for, as it stands: what `checkAt` asks of its first page and `--then` of each next. */
const inspectHere = async (
  page: BrowserPage,
  {
    origin,
    pathname,
    width,
    authored,
    asked,
    ssr,
    click,
    expect,
    sentWith,
    consoleErrors,
    failedRequests: requested,
    refusedFetches,
    answered,
    throttled,
    signedInAs
  }: {
    /** The account it was read signed in as (`--as`), whose refusal a 401 or a 403 says. */
    signedInAs?: string;
    origin: string;
    pathname: string;
    width: number;
    authored: Authored | undefined;
    asked: CheckAsk;
    ssr: boolean;
    click: ClickAsk | undefined;
    expect: readonly Expectation[];
    /** What the document was sent with — none for a page reached by a click, which no document was sent for. */
    sentWith: number | undefined;
    /** The page's console errors so far — read once the page is looked at, so what came while it was is in them. */
    consoleErrors: () => ConsoleLine[];
    failedRequests: string[];
    /** Of them, the page's own requests (`fetch`, `xhr`) answered 4xx: a refusal its flow may read and say. */
    refusedFetches: ReadonlySet<string>;
    /** The images the browser was answered with, by address: one of them that draws no size is loaded, not failed. */
    answered: ReadonlySet<string>;
    /**
     * What a host held back — answered 429 (ask again later), or dropped while it answered the page's other requests:
     * its limit met by the checks asking at once (the original's CDN, under a run's checks), said apart and
     * never the page's failure. Read once the page is looked at.
     */
    throttled: () => ReadonlySet<string>;
  }
): Promise<CheckReport> => {
  const notAuthored = await spaceFailureOn(page);
  if (notAuthored !== undefined) {
    return notAuthoredReport(pathname, width, notAuthored);
  }

  const handles = authored?.handles;
  const pageId = authored ? pageFor(authored, pathname) : undefined;
  // A page withheld from this visitor was sent without its own elements: only its layout's are owed, and the page the
  // space draws in its place — a 403 read as eleven elements "not on the page".
  const instead = authored ? withheldPageOf(authored.schema) : undefined;
  const withheld =
    handles && pageId && handles.page(pageId).access !== undefined && (sentWith === 401 || sentWith === 403)
      ? { withheld: instead === undefined ? {} : { instead } }
      : {};
  const report =
    handles && pageId ? await inspectPage(page, handles, { page: pageId, ...withheld }) : await inspectDocument(page);
  // The sources always: what the bindings read is held against them. Printed only when asked.
  const devTools = await readOnceFlowsEnd(page, asked.state ? RUNNING_WAIT_MS : 0);
  // A phone has no pointer: a hover is looked at where one is, never failed where the element is laid out for a finger.
  const clicked =
    click === undefined
      ? undefined
      : click.hover && width < HOVER_WIDTH && click.element !== undefined
        ? {
            element: click.element,
            hovered: true as const,
            skipped: `not at ${String(width)} px — a phone has no pointer to hover with; the wider widths say it`,
            changes: [],
            failed: []
          }
        : await clickEffects(page, authored, click);
  // What is said of the element and the state is the page as the visitor left it: after the fill and the click, when
  // there were any — the page's own checks still read it as it loaded.
  const shown = clicked === undefined ? devTools : await readDevTools(page, { state: true });
  const { missed, met } = await missedExpectations(
    page,
    authored,
    expect.filter(each => each.path === undefined || each.path === pathname),
    width
  );
  // A label its data writes — a name in "Ban <name>" — is as long as the data: one line for it would run out of its
  // row, so it is left to wrap (a run's ban key was told `nowrap` for the very wrapping its task asked).
  const wrapped: CheckIssue[] = (await page.evaluate(wrappedLabelsInPage, 'a[data-plitzi-el], button[data-plitzi-el]'))
    .filter(each => !contentBound(authored?.schema, each.id))
    .map(each => ({
      code: 'label-wraps',
      message: `${each.id}'s label "${each.label}" breaks onto ${String(each.lines)} lines at ${String(width)} px: it is squeezed — give its row room, or let the row wrap as a whole and keep the label on one line (white-space: nowrap). A link or button of three words or fewer is read as a label — a link alone across its column is a title, left to wrap — and its text's lines are counted where they are drawn`,
      elementId: each.id,
      label: each.label,
      width
    }));
  const flush: CheckIssue[] = (await page.evaluate(flushEdgesInPage, undefined)).map(each => ({
    code: 'flush-edge',
    message: `${each.id} sits on ${each.section}'s bottom edge at ${String(width)} px, its section keeping no space below it (padding-bottom 0): it touches whatever follows. Give the section its padding below — the space a reference's sections keep top and bottom — rather than a margin on the one element`,
    elementId: each.id,
    width
  }));
  // Words that barely read on their ground, in the scheme the page was read in: a picture's ground is not judged.
  const faint: CheckIssue[] = faintTexts(await page.evaluate(textGrounds, undefined)).map(each => ({ ...each, width }));
  // Each element asked for, one read each: what it reads and holds, and how its classes meet on it.
  const elements: NonNullable<CheckReport['elements']> = {};
  for (const id of asked.elements) {
    elements[id] = {
      read: (await readDevTools(page, { state: false, element: id })).element ?? null,
      styles: await elementStyles(page, authored, id)
    };
  }

  const sights: Record<string, string> = {};
  for (const id of asked.sight ?? []) {
    sights[id] = await sightSaid(page, selectorOf(authored, id));
  }

  const data =
    authored && pageId && devTools.sources
      ? dataIssues(authored.schema, pageId, devTools.sources, { hidden: await notShown(page, authored) })
      : undefined;
  const lists = authored && data ? await listRows(page, authored, data.lists) : {};
  const served = ssr ? markedIn(await serverHtml(page, `${origin}${pathname}`)) : undefined;
  const late = served
    ? lateElements(
        authored?.schema,
        served,
        await page.evaluate(
          (selector: string) =>
            Array.from(document.querySelectorAll(selector), element => element.getAttribute('data-plitzi-el') ?? ''),
          '[data-plitzi-el]'
        ),
        width
      )
    : undefined;
  const noPage: CheckIssue[] =
    handles && !pageId ? [{ code: 'no-page', message: `no page of the space answers at ${pathname}`, width }] : [];
  const failedFlows = devTools.flows
    .filter(flow => flow.status === 'failed')
    .map((flow): CheckIssue => ({
      code: 'flow-failed',
      message: failedFlowText(flow),
      ...(flow.on === undefined ? {} : { elementId: flow.on }),
      width
    }));
  const serverFailed = serverFailedIssues(devTools.serverFailures, devTools.sources, width);
  const heldBackForm = heldBackIssues(clicked?.heldBack ?? [], width);
  // What a visitor reads cut short, by the element whose own text is cut: a title shown as "ROOFTOP SESSIO…" was said
  // by no check the run ran.
  const drawnTexts = (await page.evaluate(textsInPage, { selector: '[data-plitzi-el]', within: false })).drawn;
  const cut = [...new Set(drawnTexts.filter(each => each.cut && each.id !== '').map(each => each.id))];
  // What runs past its box, by element, the farthest of its copies.
  const spilled = Object.entries(
    drawnTexts.reduce<Record<string, number>>(
      (all, each) =>
        each.spills === undefined || each.id === ''
          ? all
          : { ...all, [each.id]: Math.max(all[each.id] ?? 0, each.spills) },
      {}
    )
  ).map(([id, px]) => `${id} by ${String(px)} px`);
  const painted = await oneColourCanvases(page);
  const busy = busyOf(await page.evaluate((key: string) => Reflect.get(window, key) as unknown, LONG_TASKS));
  const notFoundPage = handles && pageId ? isNotFoundPage(handles.pages[pageId]) : false;
  const statusIssues: CheckIssue[] = statusIssuesOf({
    pathname,
    width,
    sentWith,
    ...(asked.status === undefined ? {} : { asked: asked.status }),
    notFoundPage,
    ...(signedInAs === undefined ? {} : { signedInAs }),
    meant: handles ? meantPage(handles, pathname) : ''
  });
  const heldBack = throttled();
  const limited = report.issues.flatMap(issue => throttledImage(issue, heldBack) ?? []);
  const issues: CheckIssue[] = [
    ...noPage,
    ...statusIssues,
    ...report.issues
      .filter(issue => !answeredImage(issue, answered) && throttledImage(issue, heldBack) === undefined)
      .map((issue): CheckIssue => ({ ...issue, width })),
    ...(data?.issues ?? []).map((issue): CheckIssue => ({ ...issue, width })),
    ...(late?.issues ?? []),
    ...failedFlows,
    ...serverFailed,
    ...heldBackForm,
    ...missed,
    ...wrapped,
    ...flush,
    ...faint,
    ...(asked.state && asked.stateOf && devTools.available
      ? unheldNames(isRecord(shown.state) ? shown.state : undefined, shown.sources, asked.stateOf, width)
      : [])
  ];

  // What a document embedded in the page said (a video player's frame, by the origin of an iframe there) is that
  // document's, not the space's: said apart, never the page's failure (YouTube's player, a permissions
  // policy line now and then).
  const embeds = new Set(
    await page.evaluate(
      (selector: string) =>
        Array.from(document.querySelectorAll(selector), frame => {
          try {
            return new URL(frame.getAttribute('src') ?? '', location.href).origin;
          } catch {
            return '';
          }
        }),
      'iframe[src]'
    )
  );
  const originOf = (url: string | undefined): string | undefined => {
    try {
      return url ? new URL(url).origin : undefined;
    } catch {
      return undefined;
    }
  };
  const { failedRequests, handled, lines } = splitRefusals({
    requested,
    refusedFetches,
    flowFailed: failedFlows.length > 0 || (clicked?.failed.length ?? 0) > 0,
    lines: consoleErrors(),
    origin
  });
  const embedded = (line: ConsoleLine): boolean => {
    const from = originOf(line.from);

    return from !== undefined && from !== new URL(origin).origin && embeds.has(from);
  };
  const errors = await namedHydration(
    page,
    `${origin}${pathname}`,
    lines.filter(line => !embedded(line)).map(line => line.text)
  );
  const fromEmbeds = lines.filter(embedded).map(line => `${originOf(line.from) ?? ''}: ${line.text}`);

  return {
    path: pathname,
    ...(signedInAs === undefined ? {} : { signedInAs }),
    width,
    // A click that could not be made, or whose flow failed, is the page not doing what it is for.
    ok:
      issues.length === 0 &&
      errors.length === 0 &&
      failedRequests.length === 0 &&
      !clicked?.problem &&
      (clicked?.failed.length ?? 0) === 0,
    checked: report.checked,
    problems: issues.map(issue => issue.message),
    issues,
    hiddenAtWidth: report.hiddenAtWidth,
    empty: report.empty,
    ...(cut.length > 0 ? { cut } : {}),
    ...(spilled.length > 0 ? { spilled } : {}),
    ...(painted.length > 0 ? { oneColour: painted } : {}),
    ...(busy ? { busy } : {}),
    outOfUse: report.outOfUse,
    consoleErrors: errors,
    failedRequests,
    ...(handled.length > 0 ? { handledRefusals: handled } : {}),
    devTools: devTools.available,
    lists,
    ...(limited.length > 0 ? { throttled: limited } : {}),
    ...(fromEmbeds.length > 0 ? { fromEmbeds } : {}),
    ...(met.length > 0 ? { expected: met } : {}),
    ...(late ? { browserOnly: late.browserOnly } : {}),
    ...(data && data.shownFailures.length > 0
      ? {
          shownFailures: data.shownFailures.map(each => `${each.provider} — ${each.failure} — shown by ${each.by}`)
        }
      : {}),
    ...(!asked.state || shown.state === undefined
      ? {}
      : { state: asked.stateOf && isRecord(shown.state) ? namedOf(shown.state, asked.stateOf) : shown.state }),
    ...(asked.state && shown.running.length > 0 ? { running: shown.running } : {}),
    ...(!asked.state || shown.sources === undefined
      ? {}
      : { sources: asked.stateOf ? namedOf(shown.sources, asked.stateOf) : shown.sources }),
    ...(asked.elements.length > 0 ? { elements } : {}),
    ...(Object.keys(sights).length > 0 ? { sights } : {}),
    ...(clicked === undefined ? {} : { clicked }),
    ...(sentWith === 404 ? { notFound: true as const } : {})
  };
};

/**
 * The expectations one page of a check is held to: those that name it, and — on the page the visitor ends on — those
 * that name none. A scout's `page check /rooms --then /r/night-drive --expect room-player~Listen` failed on /rooms,
 * which has no player: what the steps lead to is where an unnamed expectation is meant.
 */
export const heldOn = (expect: readonly Expectation[], path: string, last: boolean): Expectation[] =>
  expect.filter(each => (each.path === undefined ? last : each.path === path));

/**
 * One page checked at one width: opened, followed by its own links (`--then`), inspected whole, and reported.
 */
export const checkAt = async (
  browser: Browser,
  origin: string,
  pathname: string,
  width: number,
  /** The visitor (`visit.ts`): its theme, zone, presence, browser — and others' pictures stood in for, a look's. */
  view: Pick<VisitView, 'scheme' | 'presence' | 'timezone' | 'conditions' | 'standIns' | 'height'>,
  authored: Authored | undefined,
  asked: CheckAsk,
  ssr: boolean,
  account: Account | undefined,
  /** The project's, signed in as when the page sends a guest away and no account was asked. */
  projectAccount: Account | undefined,
  click?: ClickAsk,
  expect: readonly Expectation[] = [],
  then: readonly string[] = []
): Promise<CheckReport[]> => {
  // Made ready as a visitor's — signed in first as `account` — and opened below, once the page is listened to.
  const { page, problem: notSignedIn } = await prepareVisit(browser, origin, { width, ...view }, account);

  /** A report of a page that could not be looked at — nothing answered, no sign-in, sent elsewhere. */
  const unchecked = (issue: CheckIssue): CheckReport => ({
    path: pathname,
    width,
    ok: false,
    checked: 0,
    problems: [issue.message],
    issues: [issue],
    hiddenAtWidth: [],
    empty: [],
    outOfUse: [],
    consoleErrors: [],
    failedRequests: [],
    devTools: false,
    lists: {}
  });
  if (notSignedIn !== undefined) {
    return [unchecked({ code: 'not-signed-in', message: notSignedIn.replace(/^--as /, ''), width })];
  }

  const said: { text: string; from?: string }[] = [];
  const failedRequests: string[] = [];
  const refusedFetches = new Set<string>();
  const imagesAnswered = new Set<string>();
  const throttled = new Set<string>();
  // An image a host dropped (no answer at all) while it answered the page's other requests is that host holding back,
  // as a 429 is; a host that answered nothing is down, or the address wrong — the page's to fix. But a host that let the
  // connection go, or never answered (`HOST_TROUBLE`, or still pending), is busy whatever else it answered: a CDN
  // rate-limiting every request failed dev-1's checks three times in shop-polish, and a rerun passed.
  const answeredHosts = new Set<string>();
  const dropped = new Set<string>();
  const busy = new Set<string>();
  // …and so is one it still has not answered when the page is looked at, a host that answered the rest stalling it:
  // neither a 429 nor a drop, and read as the page's own image that never loaded (a run's CDN, under a finish).
  const pending = new Set<string>();
  const elsewhere = (url: string, type: string): boolean => type === 'image' && !url.startsWith(origin);
  page.on('request', request => {
    if (elsewhere(request.url(), request.resourceType())) {
      pending.add(request.url());
    }
  });
  page.on('requestfailed', request => {
    pending.delete(request.url());
    if (elsewhere(request.url(), request.resourceType())) {
      (HOST_TROUBLE.test(request.failure()?.errorText ?? '') ? busy : dropped).add(request.url());
    }
  });
  const heldBack = (): ReadonlySet<string> =>
    new Set([...throttled, ...busy, ...pending, ...[...dropped].filter(url => answeredHosts.has(hostOf(url)))]);
  page.on('pageerror', error => said.push({ text: error.message }));
  const address = `${origin}${pathname}`;
  page.on('console', message => {
    // The browser's own line for the page's status — a 404 the page is sent with on purpose — is said apart, below.
    if (message.type() === 'error' && message.location().url !== address) {
      said.push({ text: message.text(), from: message.location().url });
    }
  });
  // The browser's line for a resource its host held back is that host's limit, said with the images it held; for one
  // `--block` failed, what was asked — the page's own answer to it (an error it throws, a line it logs) is still said.
  const blocked = (url: string): boolean => view.conditions?.block?.some(text => url.includes(text)) === true;
  const consoleErrors = (from = 0): ConsoleLine[] => {
    const held = heldBack();

    return said.slice(from).filter(each => each.from === undefined || (!held.has(each.from) && !blocked(each.from)));
  };
  // Not looked at, with what the page said and asked for up to then.
  const uncheckedHere = (issue: CheckIssue): CheckReport[] => [
    { ...unchecked(issue), consoleErrors: consoleErrors().map(each => each.text), failedRequests }
  ];
  let sentWith: number | undefined;
  page.on('response', response => {
    pending.delete(response.url());
    // The page itself, answered with the status it is sent with: said apart from what it asked for once it loaded.
    if (sentWith === undefined && response.url() === address) {
      sentWith = response.status();

      return;
    }

    if (response.status() < 300 && (response.headers()['content-type'] ?? '').startsWith('image/')) {
      imagesAnswered.add(response.url());
    }

    if (response.status() === 429 || response.status() === 503) {
      throttled.add(response.url());
    } else if (response.status() < 400) {
      answeredHosts.add(hostOf(response.url()));
    }

    if (response.status() >= 400 && response.url().startsWith(origin)) {
      const said = `${String(response.status())} ${response.url().slice(origin.length)}`;
      failedRequests.push(said);
      if (response.status() < 500 && ['fetch', 'xhr'].includes(response.request().resourceType())) {
        refusedFetches.add(said);
      }
    }
  });

  // A path no page of the space answers is said as that, before the browser opens it: whatever the server does with
  // it — a redirect home, a not-found — would otherwise be read as something the page did.
  if (authored && !pageFor(authored, pathname)) {
    return uncheckedHere({ code: 'no-page', message: noPageMessage(authored.handles, pathname), width });
  }

  // Settled, not `networkidle`: a page with a live channel keeps its stream open, and never idles.
  const answered = await openPage(page, `${origin}${pathname}`, projectSettling(page));
  if (!answered) {
    return uncheckedHere({ code: 'no-answer', message: `nothing answers at ${origin}${pathname}`, width });
  }

  // A page that sent the browser elsewhere — a page for signed-in visitors, to the sign-in — is not the page asked for:
  // every element of it would read as missing.
  const meant = asked.redirectsTo;
  const signed =
    account || meant !== undefined ? undefined : await signInWhereSent(page, origin, pathname, projectAccount);
  if (signed && 'problem' in signed) {
    return uncheckedHere({ code: 'not-signed-in', message: signed.problem, width });
  }

  if (signed) {
    saySignedIn(pathname, signed);
  }

  const readAs = account ?? (signed ? projectAccount : undefined);
  const landing = landingProblem(page.url(), pathname, meant, readAs);
  if (landing !== undefined) {
    return uncheckedHere({ code: 'redirected', message: landing, width });
  }

  const late = await awaitHydration(page);
  if (late !== undefined) {
    return uncheckedHere({ code: 'not-hydrated', message: late, width });
  }

  // The visitor's own steps, before the page is read: what they make is what is checked.
  const notPlayed = asked.steps ? await playedOn(page, asked.steps) : undefined;
  if (notPlayed) {
    return uncheckedHere({ code: 'steps-failed', message: `--steps: ${notPlayed.problem}`, width });
  }

  const reports = [
    await inspectHere(page, {
      origin,
      // Where it was meant to land is the page read: its elements, its expectations.
      pathname: meant ?? pathname,
      width,
      authored,
      asked,
      ssr,
      click,
      expect: heldOn(expect, meant ?? pathname, then.length === 0),
      sentWith,
      consoleErrors: () => consoleErrors(),
      failedRequests,
      refusedFetches,
      answered: imagesAnswered,
      throttled: heldBack,
      ...(readAs ? { signedInAs: readAs.username } : {})
    })
  ];
  // On as a visitor goes on: a click on the page's own link to each next path, no reload — what the space keeps while
  // somebody browses (a filter's choice, a session's state) is what the next page is checked with.
  for (const [index, next] of then.entries()) {
    const errorsBefore = said.length;
    const failedBefore = failedRequests.length;
    const went = await followLink(page, origin, next);
    reports.push(
      went === undefined
        ? await inspectHere(page, {
            origin,
            pathname: next,
            width,
            authored,
            asked,
            ssr: false,
            click: undefined,
            expect: heldOn(expect, next, index === then.length - 1),
            sentWith: undefined,
            consoleErrors: () => consoleErrors(errorsBefore),
            failedRequests: failedRequests.slice(failedBefore),
            refusedFetches,
            answered: imagesAnswered,
            throttled: heldBack,
            ...(readAs ? { signedInAs: readAs.username } : {})
          })
        : unchecked({ code: 'no-page', message: went, width })
    );
    if (went !== undefined) {
      break;
    }
  }

  return reports;
};
