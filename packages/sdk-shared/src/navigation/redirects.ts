import { matchPath } from './matchPath';
import { pageTypeOf } from './pageTypes';
import { getPageFullPath, getSlugParams, isAbsoluteUrl, routePattern } from './routes';
import { pageAudienceOf, pageServedFor } from '../tenants/pageTenant';

import type { PageTenant } from '../tenants/pageTenant';
import type { Element, RedirectStatus, Schema, SpaceRedirect } from '../types';

/** What of a space its redirects are read against: the pages they name, and the list itself. */
export type RedirectingSpace = Pick<Schema, 'flat' | 'pages' | 'pageFolders'> & {
  settings?: Pick<Schema['settings'], 'redirects'>;
};

/** How a redirect may answer: moved for now, or for good. */
export const REDIRECT_STATUSES = [302, 301] as const satisfies readonly RedirectStatus[];

/** What a redirect that says nothing answers: one a browser asks again, so its owner may take it back. */
export const DEFAULT_REDIRECT_STATUS: RedirectStatus = 302;

/** How many a space keeps: the list travels with every page of it. */
export const REDIRECTS_LIMIT = 500;

/** The longest address kept, as browsers and proxies carry one. */
const LONGEST_ADDRESS = 2048;

/** A redirect one goes on to after this many is one nobody meant. */
const HOPS_LIMIT = 10;

export const isRedirectStatus = (value: unknown): value is RedirectStatus =>
  REDIRECT_STATUSES.some(status => status === value);

export const redirectStatusOf = ({ status }: Pick<SpaceRedirect, 'status'>): RedirectStatus =>
  status ?? DEFAULT_REDIRECT_STATUS;

const isSpaceRedirect = (value: unknown): value is SpaceRedirect => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const status: unknown = Reflect.get(value, 'status');

  return (
    typeof Reflect.get(value, 'from') === 'string' &&
    typeof Reflect.get(value, 'to') === 'string' &&
    (status === undefined || status === null || isRedirectStatus(status))
  );
};

/** Whether a setting is a list of redirects, whatever each says: what a document is held to as it is saved. */
export const isRedirectList = (value: unknown): value is SpaceRedirect[] =>
  Array.isArray(value) && value.every(isSpaceRedirect);

const NONE: readonly SpaceRedirect[] = [];

/** The space's redirects; none where the setting is not a list of them. */
export const redirectsOf = (space: { settings?: Pick<Schema['settings'], 'redirects'> }): readonly SpaceRedirect[] => {
  const listed: unknown = space.settings?.redirects;

  return isRedirectList(listed) ? listed : NONE;
};

/** A list as the space keeps it: none is the setting left out. */
export const redirectsSetting = (redirects: SpaceRedirect[]): SpaceRedirect[] | undefined =>
  redirects.length > 0 ? redirects : undefined;

/** An address as two are told apart: by the route it is, whatever its case or its last slash. */
const sameAddress = (address: string): string =>
  routePattern(address)
    .replace(/(.)\/+$/, '$1')
    .toLowerCase();

/** The parameters an address takes, the rest of a subtree (`/old/*`) as `*`. */
const paramsOf = (address: string): string[] => [
  ...getSlugParams(address).filter(name => name !== '*'),
  ...(address.endsWith('*') || address.includes('{{*}}') ? ['*'] : [])
];

/** A page's address, of those a visitor opens by one: none for a 404 page, a maintenance page or one switched off. */
const addressOf = (space: RedirectingSpace, pageId: string): string | undefined => {
  const page = Object.hasOwn(space.flat, pageId) ? (space.flat[pageId] as Element | undefined) : undefined;

  return page &&
    space.pages.includes(pageId) &&
    page.attributes.enabled !== false &&
    pageTypeOf(page.attributes) === 'page'
    ? getPageFullPath(space.flat, space.pageFolders, pageId, true)
    : undefined;
};

/** Every page's address, by its id. */
export const pageAddresses = (space: RedirectingSpace): Record<string, string> =>
  Object.fromEntries(
    space.pages.flatMap(id => {
      const address = addressOf(space, id);

      return address === undefined ? [] : [[id, address]];
    })
  );

/** Where a redirect goes: another site, an address of this one, or a page of it by its id — and a place in it. */
type Destination =
  | { kind: 'external'; url: string }
  | { kind: 'path'; path: string }
  | { kind: 'page'; pageId: string; fragment: string };

const destinationOf = (to: string): Destination => {
  if (isAbsoluteUrl(to)) {
    return { kind: 'external', url: to };
  }

  if (to.startsWith('/')) {
    return { kind: 'path', path: to };
  }

  const at = to.indexOf('#');

  return at === -1
    ? { kind: 'page', pageId: to, fragment: '' }
    : { kind: 'page', pageId: to.slice(0, at), fragment: to.slice(at) };
};

/** The page a redirect goes to, by its id; nothing for one that goes to an address. */
export const redirectPageOf = ({ to }: Pick<SpaceRedirect, 'to'>): string | undefined => {
  const destination = destinationOf(to);

  return destination.kind === 'page' ? destination.pageId : undefined;
};

/** A redirect's list as a page of the space takes another id: what named it names it still. */
export const redirectsRenamed = (
  redirects: readonly SpaceRedirect[],
  from: string,
  to: string
): SpaceRedirect[] | undefined =>
  redirects.some(redirect => redirectPageOf(redirect) === from)
    ? redirects.map(redirect =>
        redirectPageOf(redirect) === from ? { ...redirect, to: `${to}${redirect.to.slice(from.length)}` } : redirect
      )
    : undefined;

/**
 * What a redirect is best kept as going to: a page's own address is that page, so the redirect follows it when it moves
 * again. Anything else as it was written.
 */
export const redirectTarget = (space: RedirectingSpace, to: string): string => {
  if (!to.startsWith('/')) {
    return to;
  }

  const [path = to, fragment] = to.split('#', 2);
  const page = Object.entries(pageAddresses(space)).find(([, address]) => sameAddress(address) === sameAddress(path));

  return page ? `${page[0]}${fragment ? `#${fragment}` : ''}` : to;
};

/**
 * Whom a redirect answers, in a space that serves tenants: the site of the page it goes to. The product and a tenant may
 * each have had a `/plans`.
 */
const siteOf = (space: RedirectingSpace, redirect: SpaceRedirect): PageTenant | undefined => {
  const pageId = redirectPageOf(redirect);

  return pageId !== undefined && Object.hasOwn(space.flat, pageId)
    ? pageAudienceOf(space.flat[pageId].attributes, space.pageFolders)
    : undefined;
};

const sharesSite = (a: PageTenant | undefined, b: PageTenant | undefined): boolean =>
  a === undefined || b === undefined || a === b;

/** An address with its parameters written in, or nothing when it takes one the address asked for did not have. */
const filled = (address: string, params: Readonly<Record<string, string | undefined>>): string | undefined => {
  const missing: string[] = [];
  const written = routePattern(address)
    .replace(/\/:([\w-]+|\*)(\?)?/g, (_match, name: string, optional: string | undefined) => {
      const value = params[name];
      if (!value) {
        if (!optional && name !== '*') {
          missing.push(name);
        }

        return '';
      }

      return `/${value}`;
    })
    .replace(/\*$/, () => params['*'] ?? '');

  return missing.length > 0 ? undefined : written;
};

/** A text with the parameters it names written in: what follows an address, and another site's. */
const withParams = (text: string, params: Readonly<Record<string, string | undefined>>): string =>
  text.replace(/{{([\w*-]+)}}/g, (_match, name: string) => params[name] ?? '');

/** The parameters a text names, as `withParams` writes them. */
const namedIn = (text: string): string[] => [...text.matchAll(/{{([\w*-]+)}}/g)].map(([, name]) => name);

/** What an address was matched with, a slash inside one parameter still inside it: `a%2Fb` is one part, not two. */
const asAsked = (params: Readonly<Record<string, string | undefined>>): Record<string, string | undefined> =>
  Object.fromEntries(
    Object.entries(params).map(([name, value]) => [name, name === '*' ? value : value?.replaceAll('/', '%2F')])
  );

/** An address of this site, never of another: `//other.example` is another site's, and `/\` reads as it. */
const onThisSite = (address: string): string => address.replace(/^[/\\]+/, '/');

/** `location` with the query the visitor came with, over which its own wins. */
const withSearch = (location: string, search: string): string => {
  if (search === '' || search === '?') {
    return location;
  }

  const [address, ...section] = location.split(/(?=#)/);
  const end = section.join('');
  const at = address.indexOf('?');
  if (at === -1) {
    return `${address}${search}${end}`;
  }

  const query = new URLSearchParams(address.slice(at));
  const written = new Set(query.keys());
  for (const [name, value] of new URLSearchParams(search)) {
    if (!written.has(name)) {
      query.append(name, value);
    }
  }

  return `${address.slice(0, at)}?${query.toString()}${end}`;
};

/** Where an address goes on to. `external`: another site, which no router of this one can open. */
export type RedirectAnswer = { location: string; status: RedirectStatus; external: boolean };

const externalProblem = (url: string): string | undefined => {
  const host = /^https?:\/\/([^/?#]*)/i.exec(url)?.[1] ?? '';
  if (host.includes('{{')) {
    return `"${url}" takes its site from the address asked for, so anybody could send your visitors anywhere: write the site whole.`;
  }

  return host !== '' && !host.includes('@') && URL.canParse(url)
    ? undefined
    : `"${url}" is no address of another site.`;
};

/** Where one redirect sends the address it was matched with; nothing when it goes nowhere on this site. */
const locationOf = (
  space: RedirectingSpace,
  { to }: SpaceRedirect,
  params: Readonly<Record<string, string | undefined>>,
  underTenant: boolean
): string | undefined => {
  const destination = destinationOf(to);
  if (destination.kind === 'external') {
    return externalProblem(destination.url) === undefined ? withParams(destination.url, params) : undefined;
  }

  if (destination.kind === 'path') {
    const [address = '', ...rest] = destination.path.split(/(?=[?#])/);
    const written = filled(address, params);

    return written === undefined ? undefined : `${onThisSite(written)}${withParams(rest.join(''), params)}`;
  }

  const address = addressOf(space, destination.pageId);
  if (
    address === undefined ||
    !pageServedFor(space.flat[destination.pageId].attributes, underTenant, space.pageFolders)
  ) {
    return undefined;
  }

  const written = filled(address, params);

  return written === undefined ? undefined : `${onThisSite(written === '' ? '/' : written)}${destination.fragment}`;
};

/** The redirects in the order they are tried: an address written whole before one that takes parameters. */
const orders = new WeakMap<readonly SpaceRedirect[], SpaceRedirect[]>();

const inOrder = (redirects: readonly SpaceRedirect[]): SpaceRedirect[] => {
  const known = orders.get(redirects);
  if (known) {
    return known;
  }

  const weight = ({ from }: SpaceRedirect): number => (from.endsWith('*') ? 2 : paramsOf(from).length > 0 ? 1 : 0);
  const made = [...redirects].sort((a, b) => weight(a) - weight(b));
  orders.set(redirects, made);

  return made;
};

const hopAt = (
  space: RedirectingSpace,
  path: string,
  underTenant: boolean
): { location: string; status: RedirectStatus } | undefined => {
  for (const redirect of inOrder(redirectsOf(space))) {
    const match = matchPath({ path: routePattern(redirect.from), end: true }, path);
    const location = match ? locationOf(space, redirect, asAsked(match.params), underTenant) : undefined;
    if (location !== undefined) {
      return { location, status: redirectStatusOf(redirect) };
    }
  }

  return undefined;
};

/** Whether an address of this site is a page's own, whoever may see it. */
const isPageAddress = (space: RedirectingSpace, path: string, underTenant: boolean): boolean =>
  Object.entries(pageAddresses(space)).some(
    ([id, address]) =>
      matchPath({ path: routePattern(address), end: true }, path) !== null &&
      pageServedFor(space.flat[id].attributes, underTenant, space.pageFolders)
  );

/** Whether a page answers an address of this site: at its own, or at its id. */
const pageAnswers = (space: RedirectingSpace, path: string, underTenant: boolean): boolean =>
  isPageAddress(space, path, underTenant) ||
  space.pages.some(
    id =>
      path === `/${id}` &&
      addressOf(space, id) !== undefined &&
      pageServedFor(space.flat[id].attributes, underTenant, space.pageFolders)
  );

/**
 * Whether an address opened its page only by naming its id. Every page answers at `/<its id>` beside its own address,
 * and a page is often named after the first one it had: moved, it kept answering there, and the redirect from it was
 * never used. So a redirect is asked for first here. A page with no address of its own has only its id for one.
 */
export const openedByIdAlone = (
  space: RedirectingSpace,
  path: string,
  pageId: string | undefined,
  underTenant: boolean
): boolean => {
  if (!pageId || !Object.hasOwn(space.flat, pageId) || sameAddress(path) !== sameAddress(`/${pageId}`)) {
    return false;
  }

  const { slug, default: isHome } = space.flat[pageId].attributes;

  return (typeof slug === 'string' || isHome === true) && !isPageAddress(space, path, underTenant);
};

/**
 * Where an address no page answers goes on to, by the space's redirects (`settings.redirects`) — asked only of one that
 * would be a 404, or that opened a page by its id alone (`openedByIdAlone`): a page always wins over a redirect from its
 * own address. One that leads to another is followed here, so
 * the visitor is sent once; one that comes round leads nowhere, and the address stays the 404 it is.
 */
export const redirectFor = (
  space: RedirectingSpace,
  path: string,
  { search = '', underTenant = false }: { search?: string; underTenant?: boolean } = {}
): RedirectAnswer | undefined => {
  const seen = new Set([sameAddress(path)]);
  let at = path;
  let status: RedirectStatus = 301;
  for (let hops = 0; hops < HOPS_LIMIT; hops += 1) {
    const hop = hopAt(space, at, underTenant);
    if (!hop) {
      return undefined;
    }

    // Moved for good only when every step of the way is.
    status = hop.status === 301 ? status : hop.status;
    if (isAbsoluteUrl(hop.location)) {
      return { location: withSearch(hop.location, search), status, external: true };
    }

    const next = hop.location.split(/[?#]/, 1)[0] || '/';
    if (seen.has(sameAddress(next))) {
      return undefined;
    }

    if (isPageAddress(space, next, underTenant) || !hopAt(space, next, underTenant)) {
      return { location: withSearch(hop.location, search), status, external: false };
    }

    seen.add(sameAddress(next));
    at = next;
  }

  return undefined;
};

/**
 * Where a link written to an address of this site goes on to, on the site of whoever follows it — the space's own or a
 * tenant's; nothing where a page answers there itself, nor where nothing does.
 */
export const movedAddress = (space: RedirectingSpace, path: string): RedirectAnswer | undefined =>
  [false, true].some(underTenant => isPageAddress(space, path, underTenant))
    ? undefined
    : (redirectFor(space, path) ?? redirectFor(space, path, { underTenant: true }));

/** What stops a redirect from doing what it says: written wrong, going nowhere, round in a circle — or never reached. */
export type RedirectProblemCode =
  'redirect-invalid' | 'redirect-target-missing' | 'redirect-circle' | 'redirect-shadowed';

/** One redirect's problem, by its place in the list; none for the list's own. */
export type RedirectProblem = { code: RedirectProblemCode; index?: number; message: string };

/** The addresses the server keeps for itself, answered before any page. */
const PLATFORM_ADDRESS = /^\/(?:_|api(?:\/|$)|\.well-known(?:\/|$))/i;

const fromProblem = (from: string): string | undefined => {
  if (!from.startsWith('/') || from.startsWith('//')) {
    return `"${from}" is no address of this site: write it as visitors asked for it, from the slash on — "/old-page".`;
  }

  if (/[?#\s\\]/.test(from)) {
    return `"${from}" has more than an address: leave out what follows "?" or "#", and any space. What a visitor's address carries after "?" is kept on its own.`;
  }

  if (from.length > LONGEST_ADDRESS) {
    return `An address of ${String(from.length)} characters is longer than a browser carries (${String(LONGEST_ADDRESS)}).`;
  }

  if (/\*(?!$)/.test(from) || /[{}]/.test(routePattern(from))) {
    return `"${from}" is written as no route is: a parameter is a whole part of it, "/blog/{{slug}}", and "*" ends it, "/old/*".`;
  }

  return PLATFORM_ADDRESS.test(from)
    ? `"${from}" is an address the server answers itself, before any page.`
    : undefined;
};

/** Whether nothing of the space answers an address: no page, no other redirect — and it names no file, nor one of the server's. */
const leadsNowhere = (space: RedirectingSpace, address: string): boolean => {
  const path = routePattern(address)
    .replace(/:[\w-]+\??/g, 'x')
    .replace(/\*$/, 'x');

  return (
    !/\.\w+$/.test(path) &&
    !PLATFORM_ADDRESS.test(path) &&
    ![false, true].some(underTenant => pageAnswers(space, path, underTenant) || hopAt(space, path, underTenant))
  );
};

const targetProblem = (
  space: RedirectingSpace,
  redirect: SpaceRedirect
): Pick<RedirectProblem, 'code' | 'message'> | undefined => {
  const destination = destinationOf(redirect.to);
  const given = new Set(paramsOf(redirect.from));
  let address = '';
  let after = '';
  if (destination.kind === 'external') {
    const problem = externalProblem(destination.url);
    if (problem) {
      return { code: 'redirect-invalid', message: problem };
    }

    address = destination.url;
  } else if (destination.kind === 'path') {
    if (/[\s\\]/.test(destination.path) || destination.path.startsWith('//')) {
      return { code: 'redirect-invalid', message: `"${destination.path}" is no address of this site.` };
    }

    [address] = destination.path.split(/[?#]/, 1);
    after = destination.path.slice(address.length);
  } else {
    const own = addressOf(space, destination.pageId);
    if (own === undefined) {
      return {
        code: 'redirect-target-missing',
        message: `"${redirect.from}" goes to "${destination.pageId}", which is no page a visitor can open: it was deleted or switched off. Choose another, or remove the redirect.`
      };
    }

    address = own;
  }

  const wanted = destination.kind === 'external' ? namedIn(address) : [...paramsOf(address), ...namedIn(after)];
  const missing = wanted.filter(name => !given.has(name));

  if (missing.length === 0) {
    return destination.kind === 'path' && leadsNowhere(space, address)
      ? {
          code: 'redirect-target-missing',
          message: `"${redirect.from}" goes to "${address}", which no page answers. Send it to a page, or remove the redirect.`
        }
      : undefined;
  }

  return {
    code: 'redirect-invalid',
    message: `"${redirect.from}" goes to "${address}", which takes ${missing.map(name => `"${name}"`).join(', ')}: put the same in the old address, or go to a page that takes none.`
  };
};

/** The page that answers a redirect's own address, by its id — one written whole, or by the very same route. */
const shadowOf = (space: RedirectingSpace, redirect: SpaceRedirect): string | undefined =>
  Object.entries(pageAddresses(space)).find(
    ([id, address]) =>
      sameAddress(address) === sameAddress(redirect.from) &&
      sharesSite(pageAudienceOf(space.flat[id].attributes, space.pageFolders), siteOf(space, redirect))
  )?.[0];

/** Every redirect of a space that does not do what it says, and why. */
export const redirectProblems = (space: RedirectingSpace): RedirectProblem[] => {
  const redirects = redirectsOf(space);
  const problems: RedirectProblem[] =
    redirects.length > REDIRECTS_LIMIT
      ? [
          {
            code: 'redirect-invalid',
            message: `The space has ${String(redirects.length)} redirects, and keeps up to ${String(REDIRECTS_LIMIT)}: one from "/old/*" stands for every address under it.`
          }
        ]
      : [];

  redirects.forEach((redirect, index) => {
    const invalid = fromProblem(redirect.from);
    if (invalid) {
      problems.push({ code: 'redirect-invalid', index, message: invalid });

      return;
    }

    const again = redirects.findIndex(
      other =>
        sameAddress(other.from) === sameAddress(redirect.from) &&
        sharesSite(siteOf(space, other), siteOf(space, redirect))
    );
    if (again < index) {
      problems.push({
        code: 'redirect-invalid',
        index,
        message: `"${redirect.from}" is redirected twice: only the first answers. Remove one.`
      });

      return;
    }

    const target = targetProblem(space, redirect);
    if (target) {
      problems.push({ ...target, index });

      return;
    }

    const shadow = shadowOf(space, redirect);
    if (shadow !== undefined) {
      problems.push({
        code: 'redirect-shadowed',
        index,
        message: `"${redirect.from}" is the address of the page "${shadow}", which answers it: the redirect is never used. Remove it, or move the page.`
      });

      return;
    }

    if (goesRound(space, redirect)) {
      problems.push({
        code: 'redirect-circle',
        index,
        message: `"${redirect.from}" comes back to itself through other redirects, so its visitors get a 404. Send it to a page.`
      });
    }
  });

  return problems;
};

/** Whether what a redirect leads to leads back to it. */
const goesRound = (space: RedirectingSpace, redirect: SpaceRedirect): boolean => {
  const seen = new Set<string>();
  for (let next: SpaceRedirect | undefined = redirect; next;) {
    const destination = destinationOf(next.to);
    if (seen.has(sameAddress(next.from))) {
      return true;
    }

    seen.add(sameAddress(next.from));
    if (destination.kind !== 'path') {
      return false;
    }

    const address = sameAddress(destination.path.split(/[?#]/, 1)[0] ?? '');
    next = shadowsNothing(space, address)
      ? redirectsOf(space).find(other => sameAddress(other.from) === address)
      : undefined;
  }

  return false;
};

const shadowsNothing = (space: RedirectingSpace, address: string): boolean =>
  !Object.values(pageAddresses(space)).some(own => sameAddress(own) === address);

/**
 * The redirects that bring visitors to each page, by its id: those that answer, so one a page covers, or that goes
 * nowhere, brings nobody.
 */
export const redirectsByPage = (space: RedirectingSpace): ReadonlyMap<string, SpaceRedirect[]> => {
  const unused = new Set(redirectProblems(space).map(({ index }) => index));
  const byPage = new Map<string, SpaceRedirect[]>();
  redirectsOf(space).forEach((redirect, index) => {
    const pageId = unused.has(index) ? undefined : redirectPageOf({ to: redirectTarget(space, redirect.to) });
    if (pageId !== undefined) {
      byPage.set(pageId, [...(byPage.get(pageId) ?? []), redirect]);
    }
  });

  return byPage;
};

/** The redirects with one more, in the place of the one from that address when there was one. */
export const withRedirect = (
  space: RedirectingSpace,
  redirect: SpaceRedirect
): { redirects: SpaceRedirect[]; replaced?: SpaceRedirect } => {
  const redirects = redirectsOf(space);
  const site = siteOf(space, redirect);
  const at = redirects.findIndex(
    other => sameAddress(other.from) === sameAddress(redirect.from) && sharesSite(siteOf(space, other), site)
  );

  return at === -1
    ? { redirects: [...redirects, redirect] }
    : { redirects: redirects.with(at, redirect), replaced: redirects[at] };
};

/** The redirects without those from an address, and those. */
export const withoutRedirect = (
  space: RedirectingSpace,
  from: string
): { redirects: SpaceRedirect[]; removed: SpaceRedirect[] } => {
  const leads = (redirect: SpaceRedirect): boolean => sameAddress(redirect.from) === sameAddress(from);
  const redirects = redirectsOf(space);

  return { redirects: redirects.filter(one => !leads(one)), removed: redirects.filter(leads) };
};

/** What moving pages did to the redirects: the list as it is now, and what changed of it. */
export type KeptAddresses = {
  redirects: SpaceRedirect[];
  /** A page's old address, now leading to it. */
  added: SpaceRedirect[];
  /** One no longer needed: its page is back at that address. */
  dropped: SpaceRedirect[];
  /** Old addresses nothing leads from, and why. */
  lost: { from: string; pageId: string; why: string }[];
};

/**
 * The redirects of a space whose pages have just moved: each old address (`was`, `pageAddresses` before) leads to the
 * page that was there, so a link kept anywhere still opens it. A page back at an address it had left takes its redirect
 * away. `how` is what is wanted of each page: its status, or `false` for none.
 *
 * An address is live as soon as it is saved — a space's own address serves its draft — so this is asked at every move,
 * whether the page was ever published or not.
 */
export const keepAddresses = (
  was: Readonly<Record<string, string>>,
  space: RedirectingSpace,
  how: (pageId: string) => RedirectStatus | false = () => DEFAULT_REDIRECT_STATUS
): KeptAddresses => {
  const now = pageAddresses(space);
  const kept: KeptAddresses = { redirects: [...redirectsOf(space)], added: [], dropped: [], lost: [] };
  for (const [pageId, from] of Object.entries(was)) {
    const address = Object.hasOwn(now, pageId) ? now[pageId] : undefined;
    if (address === undefined || sameAddress(address) === sameAddress(from)) {
      continue;
    }

    const back = kept.redirects.filter(
      redirect => redirectPageOf(redirect) === pageId && sameAddress(redirect.from) === sameAddress(address)
    );
    kept.dropped.push(...back);
    kept.redirects = kept.redirects.filter(redirect => !back.includes(redirect));

    const status = how(pageId);
    // The home's address is always a home's; a subtree's (`update/*`) is no address a link was kept to.
    if (status === false || sameAddress(from) === '/' || from.endsWith('*')) {
      continue;
    }

    const redirect: SpaceRedirect = {
      from,
      to: pageId,
      ...(status === DEFAULT_REDIRECT_STATUS ? {} : { status })
    };
    if (shadowOf(space, redirect) !== undefined) {
      continue;
    }

    const missing = getSlugParams(address).filter(name => !getSlugParams(from).includes(name));
    if (missing.length > 0) {
      kept.lost.push({
        from,
        pageId,
        why: `the new address takes "${missing.join('", "')}", which the old one had not`
      });

      continue;
    }

    const { redirects, replaced } = withRedirect({ ...space, settings: { redirects: kept.redirects } }, redirect);
    if (!replaced && redirects.length > REDIRECTS_LIMIT) {
      kept.lost.push({ from, pageId, why: `the space already has ${String(REDIRECTS_LIMIT)} redirects` });

      continue;
    }

    kept.redirects = redirects;
    kept.added.push(redirect);
  }

  return kept;
};

/** A redirect as a host that serves files applies it: parameters as `:slug`, a subtree's rest as `*` and `:splat`. */
export type RedirectRule = { from: string; to: string; status: RedirectStatus };

/**
 * The redirects as rules for a host that serves files, which knows none of the pages. One a page answers is left out:
 * not every host puts the page first.
 */
export const redirectRules = (space: RedirectingSpace): RedirectRule[] => {
  const unused = new Set(redirectProblems(space).map(({ index }) => index));

  return redirectsOf(space).flatMap((redirect, index) => {
    if (unused.has(index)) {
      return [];
    }

    const params = Object.fromEntries(
      paramsOf(redirect.from).map(name => [name, name === '*' ? ':splat' : `:${name}`])
    );
    const to = locationOf(space, redirect, params, false);

    return to === undefined ? [] : [{ from: routePattern(redirect.from), to, status: redirectStatusOf(redirect) }];
  });
};

/**
 * Rules as a `_redirects` file, which Netlify and Cloudflare Pages read beside a site deployed to them: one a line,
 * `/old /new 302`. Empty for none.
 */
export const redirectsFile = (rules: readonly RedirectRule[]): string =>
  rules.map(({ from, to, status }) => `${from} ${to} ${String(status)}\n`).join('');
