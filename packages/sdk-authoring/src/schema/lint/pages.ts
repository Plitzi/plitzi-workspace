import { DOCUMENT_SCROLLS, isDocumentScroll } from '@plitzi/sdk-elements/elements/declarations';
import { FUNCTION_ROUTES_PREFIX, isFunctionRoutePath } from '@plitzi/sdk-shared/actions';
import { getSourceName } from '@plitzi/sdk-shared/dataSource/helpers';
import { hasTemplateSyntax, inspectTemplate } from '@plitzi/sdk-shared/helpers/twigWrapper';
import {
  isPageType,
  matchPath,
  movedAddress,
  PAGE_TYPE_ATTRIBUTE,
  PAGE_TYPES,
  pageTypeOf
} from '@plitzi/sdk-shared/navigation';
import { collectServerElements, isDeferred } from '@plitzi/sdk-shared/schema';
import { pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import { ACCESS_LEVELS } from '../guard';
import { didYouMean } from '../suggest';
import { textOf } from './context';
import { checkQueryAnswerReads } from './queryAnswer';
import { PAGE_TYPE_NAMES } from '../space/pageTypeNames';

import type { LintContext } from './context';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/**
 * Where a link in `page` mode, or a `navigate` to a page, goes: a page named by its id, or a path read as the path it
 * is. A full URL there — `https:`, `mailto:`, `tel:` — renders as a path inside the space and a click navigates to it
 * in-app, so it is refused; a bare name that is no page's id is a typo.
 */
export const checkPageTarget = (
  ctx: LintContext,
  target: string,
  where: string,
  field: 'mode' | 'urlType',
  id: string,
  { bound = false }: { bound?: boolean } = {}
): void => {
  if (target.startsWith('/') && !hasTemplateSyntax(target)) {
    if (!bound) {
      checkPagePath(ctx, target, where, field, id);
    }

    return;
  }

  if (target === '' || target.startsWith('#') || hasTemplateSyntax(target)) {
    return;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    ctx.error(
      'page-target-url',
      `${where} is "${target}", a full URL, in page mode — it would render as a path inside the space. Write \`${field}: 'external'\` for it.`,
      id
    );

    return;
  }

  // A document with no pages — a template, dropped into a space later — has nothing to hold a page id against.
  if (ctx.pageTargets.size > 0 && !ctx.pageTargets.has(target)) {
    ctx.error(
      'page-target-unknown',
      `${where} names the page "${target}", and no page has that id${didYouMean(target, ctx.pageTargets) || '.'} A page is named by its \`id\`; a path is written with its leading slash ('/about').`,
      id
    );
  }
};

/** The path a page answers at: its folders' slugs, then its own — none for a 404 or maintenance page. */
const pagePath = (ctx: LintContext, pageId: string): string | undefined => {
  const page = ctx.element(pageId);
  if (!page || pageTypeOf(page.attributes) !== 'page') {
    return undefined;
  }

  const { slug, folder } = page.attributes;

  return `/${[typeof folder === 'string' && folder ? folderPath(ctx, folder) : '', textOf(slug)].filter(Boolean).join('/')}`;
};

/**
 * A path in page mode that no page answers — a page not written yet, or a typo — is followed in-app to the 404 page.
 * Not checked: what is not a page's to answer — a file (`/logo.png`, `/data/x.json`), the platform's own (`/_…`), the
 * space's functions (`/fn/…`) — nor anything when a page answers every path but the 404's. One a redirect takes on to
 * where its page is opens that page: it is suggested (`link-to-moved-address`), never warned of.
 */
const checkPagePath = (
  ctx: LintContext,
  target: string,
  where: string,
  field: 'mode' | 'urlType',
  id: string
): void => {
  const [pathname = '/'] = target.split(/[?#]/);
  const last = pathname.split('/').at(-1) ?? '';
  if (pathname.startsWith('/_') || isFunctionRoutePath(pathname) || /\.[a-z0-9]+$/i.test(last)) {
    return;
  }

  const routes = [...ctx.pageIds].flatMap(pageId => pagePath(ctx, pageId) ?? []).filter(path => path !== '/*');
  if (
    routes.length === 0 ||
    routes.some(route => matchPath(route, pathname)) ||
    movedAddress(ctx.schema, pathname) !== undefined
  ) {
    return;
  }

  ctx.warn(
    'page-path-unknown',
    `${where} is "${target}", and no page answers at ${pathname}: a click lands on the 404 page${didYouMean(pathname, new Set(routes)) || '.'} Link to a path a page answers, or write \`${field}: 'external'\` for one the server answers itself.`,
    id
  );
};

/** The route prefix a folder contributes, through its parents. */
const folderPath = (ctx: LintContext, folderId: string): string => {
  const byId = new Map(ctx.schema.pageFolders.map(folder => [folder.id, folder]));
  const parts: string[] = [];
  const seen = new Set<string>();
  for (let folder = byId.get(folderId); folder && !seen.has(folder.id); folder = byId.get(folder.parentId ?? '')) {
    seen.add(folder.id);
    parts.unshift(folder.slug);
  }

  return parts.join('/');
};

/** A page's own templates, by the attribute the document holds and the field of the page that writes it. */
const PAGE_TEMPLATES = [
  ['seoPageTitle', 'seoTitle'],
  ['seoPageDescription', 'seoDescription'],
  ['seoImage', 'seoImage'],
  ['seoImageAlt', 'seoImageAlt'],
  ['notFound', 'notFound']
] as const;

/** Every text a JSON-LD value holds, however deep: each may be a template the server evaluates as the title. */
const textsIn = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : Array.isArray(value)
      ? value.flatMap(textsIn)
      : typeof value === 'object' && value !== null
        ? Object.values(value).flatMap(textsIn)
        : [];

/** One expression, whole: what a `notFound` is, and anything else is never `true`. */
const ONE_EXPRESSION = /^\s*\{\{[\s\S]*\}\}\s*$/;

/**
 * A page's title, description, `notFound` and the texts of its JSON-LD written as templates are evaluated by the server as it answers — the head,
 * the status — and the title again in the browser over the same answers: they read only what is there by then, the
 * server providers of the page and of its layouts by their source names (`apiContainer_capsule`), and `navigation`.
 * Anything else is not there yet: the head would carry the deployment's own title, and the address would answer 200.
 */
const checkPageTemplates = (ctx: LintContext, pageId: string, where: string): void => {
  const page = ctx.element(pageId);
  const serverElements = collectServerElements({ flat: ctx.flat }, pageId);
  const sourceOf = (element: (typeof serverElements)[number]) => getSourceName(element.definition.type, element.id);
  const providers = serverElements.filter(element => !isDeferred(element)).map(sourceOf);
  // Resolved on the server, after the page went out: named apart, since `defer` is what to drop.
  const deferred = new Set(serverElements.filter(isDeferred).map(sourceOf));
  // `tenant` is the tenant the page was asked for, which the server knows before it writes the head.
  const readable = new Set(['navigation', 'tenant', ...providers]);
  const templates: { attribute: string; field: string; template: unknown }[] = [
    ...PAGE_TEMPLATES.map(([attribute, field]) => ({ attribute, field, template: page?.attributes[attribute] })),
    ...textsIn(page?.attributes.seoStructuredData).map(text => ({
      attribute: 'seoStructuredData',
      field: 'structuredData',
      template: text
    }))
  ];
  for (const { attribute, field, template } of templates) {
    if (attribute === 'notFound' && typeof template === 'string' && template !== '' && !ONE_EXPRESSION.test(template)) {
      ctx.error(
        'not-found-not-a-template',
        `${where} has \`notFound: ${JSON.stringify(template)}\`, which is never \`true\`: it is one expression over the page's server providers, \`'{{ not apiContainer_post.found }}'\`.`,
        pageId
      );
      continue;
    }

    if (typeof template !== 'string' || !hasTemplateSyntax(template)) {
      continue;
    }

    checkQueryAnswerReads(ctx, template, `${where}: \`${field}\``, pageId);
    const { issues, freeNames } = inspectTemplate(template);
    const unreadable = freeNames.filter(name => !readable.has(name));
    if (issues.length === 0 && unreadable.length === 0) {
      continue;
    }

    const late = unreadable.filter(name => deferred.has(name));
    const why =
      issues.length > 0
        ? `cannot be read as written — ${issues.join('; ')}`
        : late.length > 0
          ? `reads ${late.map(name => `\`${name}\``).join(', ')}, deferred (\`defer: true\`): the server writes the page's head and status before ${late.length > 1 ? 'they answer' : 'it answers'} — drop \`defer\` from ${late.length > 1 ? 'them' : 'it'}`
          : `reads ${unreadable.map(name => `\`${name}\``).join(', ')}, which is not there when the server answers`;
    const can =
      providers.length > 0
        ? providers.map(name => `\`${name}\``).join(', ')
        : 'none: no provider on it runs on the server';
    ctx.error(
      'page-template',
      `${where}: \`${field}\` ${why}. A page's own templates are evaluated by the server before the page reaches the browser, from its server providers — ${can} — \`navigation\` and \`tenant\`. Read the record from a provider with \`runtime: 'server'\` on the page (or its layout), or write words of its own.`,
      pageId
    );
  }
};

/** A page `access`'s permissions as written — whatever they hold — or nothing when it has no list. */
const permissionsOf = (access: unknown): unknown[] | undefined =>
  typeof access === 'object' && access !== null && 'permissions' in access && Array.isArray(access.permissions)
    ? access.permissions
    : undefined;

/**
 * Pages: who each is for, and that no two answer the same visitors at one address — the router takes one and the
 * other can never be reached. Two pages on one path is a supported shape only when they differ by `accessLevel`: a
 * sign-in page and the page behind it.
 */
/** Where a site's name is said in a message: the words a builder reads in its Pages panel. */
const siteWords = (tenant: PageTenant | undefined): string =>
  tenant === 'required' ? "a tenant's site" : tenant === 'none' ? "the space's own site" : 'both sites';

/**
 * A page — or a layout — renders in a layout of its own site, or of both: a tenant's page in the space's own frame, or
 * a page both share in a frame only one site has, wears the other site's shell at its address.
 */
const checkLayoutSite = (ctx: LintContext, rootId: string, where: string): void => {
  const root = ctx.element(rootId);
  const layoutId = root?.attributes.layout;
  const layout = typeof layoutId === 'string' && layoutId ? ctx.element(layoutId) : undefined;
  if (!root || !layout) {
    return;
  }

  const shell = pageAudienceOf(layout.attributes, ctx.schema.pageFolders);
  const own = pageAudienceOf(root.attributes, ctx.schema.pageFolders);
  if (shell !== undefined && shell !== own) {
    ctx.error(
      'page-layout-other-site',
      `${where} is of ${siteWords(own)}, and renders in layout "${layout.id}", which is of ${siteWords(shell)}: at its address it would wear the other site's shell. Give it a layout of ${siteWords(own)}, or one both share.`,
      rootId
    );
  }
};

/**
 * What a page says it is (`pageType`), held to the types there are: a 404 or maintenance page is never the home, and a
 * page at `*` is one at every address of its place with status 200 — the 404 page is a type now, never a slug.
 */
const checkPageType = (ctx: LintContext, pageId: string, where: string): void => {
  const attributes = ctx.element(pageId)?.attributes ?? {};
  const said = attributes[PAGE_TYPE_ATTRIBUTE];
  if (said !== undefined && said !== '' && !isPageType(said)) {
    ctx.error(
      'page-type',
      `${where}: \`pageType\` is ${JSON.stringify(said)}, which no page is${(typeof said === 'string' && didYouMean(said, PAGE_TYPES)) || '.'} It is one of ${PAGE_TYPES.map(each => `'${each}'`).join(', ')} — or left out, for a page.`,
      pageId
    );

    return;
  }

  const type = pageTypeOf(attributes);
  if (type !== 'page' && attributes.default === true) {
    ctx.error(
      'page-type-address',
      `${where} is the ${PAGE_TYPE_NAMES[type]} and is marked the home, which visitors land on at /: a page of this type has no address of its own. Make another page the home.`,
      pageId
    );
  }

  if (type === 'page' && attributes.slug === '*') {
    ctx.warn(
      'page-slug-catch-all',
      `${where} is at \`*\`: every address nothing else answers in its place is drawn it with status 200. If it is the page of unknown addresses, make it the 404 page — \`pageType: 'notFound'\` — and it is sent with 404.`,
      pageId
    );
  }
};

export const lintPages = (ctx: LintContext): void => {
  for (const layoutId of ctx.layoutIds) {
    checkLayoutSite(ctx, layoutId, ctx.describe(layoutId));
  }

  const routes = new Map<string, string>();
  const maintenancePages: { pageId: string; where: string }[] = [];
  const unavailablePages: { pageId: string; where: string }[] = [];
  for (const pageId of ctx.pageIds) {
    const page = ctx.element(pageId);
    if (!page) {
      continue;
    }

    const where = ctx.describe(pageId);
    checkPageType(ctx, pageId, where);
    if (pageTypeOf(page.attributes) === 'maintenance') {
      maintenancePages.push({ pageId, where });
    }

    if (pageTypeOf(page.attributes) === 'unavailable') {
      unavailablePages.push({ pageId, where });
    }

    checkPageTemplates(ctx, pageId, where);
    checkLayoutSite(ctx, pageId, where);
    const { accessLevel, documentScroll } = page.attributes;
    if (accessLevel !== undefined && accessLevel !== '' && !ACCESS_LEVELS.includes(accessLevel as 'public')) {
      ctx.error(
        'page-access-level',
        `${where}: \`accessLevel\` is ${JSON.stringify(accessLevel)}. It is one of ${ACCESS_LEVELS.map(level => `'${level}'`).join(', ')}.`,
        pageId
      );
    }

    // Kept by the server, which reads only a list of names: anything else would be a page anybody may see, silently.
    const { access } = page.attributes;
    const listed = permissionsOf(access);
    if (
      access !== undefined &&
      access !== '' &&
      (!listed || listed.length === 0 || listed.some(name => typeof name !== 'string' || !name))
    ) {
      ctx.error(
        'page-access',
        `${where}: \`access\` is ${JSON.stringify(access)}. It is \`{ permissions: ['…'] }\`, every one a permission name and at least one — or left out, for a page anybody may see.`,
        pageId
      );
    }

    if (accessLevel === 'public' && listed && listed.length > 0) {
      ctx.error(
        'page-access',
        `${where}: \`accessLevel\` 'public' is only for visitors who are not signed in, and \`access\` asks for permissions only a signed-in one holds, so nobody can open it. Leave \`accessLevel\` out.`,
        pageId
      );
    }

    if (documentScroll !== undefined && documentScroll !== '' && !isDocumentScroll(documentScroll)) {
      ctx.error(
        'attribute-value',
        `${where}: \`documentScroll\` is ${JSON.stringify(documentScroll)}${(typeof documentScroll === 'string' && didYouMean(documentScroll, DOCUMENT_SCROLLS)) || '.'} It is one of ${DOCUMENT_SCROLLS.map(value => `'${value}'`).join(', ')} — or left out, for a page that scrolls as any does.`,
        pageId
      );
    }

    // Every page answers at its own slug — the default one at `/` as well, which the structural validator watches. A 404
    // or maintenance page has no address of its own to take.
    const path = pagePath(ctx, pageId);
    if (path === undefined) {
      continue;
    }

    if (isFunctionRoutePath(path)) {
      ctx.error(
        'page-route-reserved',
        `${where} answers at ${path}, under ${FUNCTION_ROUTES_PREFIX} — which is where the space's functions answer, never a page. Give it another slug (or its folder another one).`,
        pageId
      );
    }

    // The same address in a space's two sites — its own and its tenants' (`tenant`) — is two addresses: each draws
    // its own page, and a page of one site wins over one both share.
    const site = pageAudienceOf(page.attributes, ctx.schema.pageFolders) ?? 'both';
    const key = `${path} ${typeof accessLevel === 'string' && accessLevel ? accessLevel : 'everyone'} ${site}`;
    const earlier = routes.get(key);
    if (earlier !== undefined) {
      ctx.error(
        'page-route-taken',
        `${where} answers at ${path} for the same visitors as ${earlier}, so one of them can never be reached. Give it another slug — or, for a sign-in page and the page behind it, \`accessLevel\` 'public' on one and 'authenticated' on the other; in a space that serves tenants, \`tenant\` 'none' on the space's own and 'required' on a tenant's.`,
        pageId
      );
    } else {
      routes.set(key, where);
    }
  }

  // Said on each page marked after the first, so whoever wrote it — a builder's page, an agent's op — is told.
  const [first, ...more] = maintenancePages;
  for (const { pageId, where } of more) {
    ctx.error(
      'maintenance-page-twice',
      `${where} is the maintenance page (\`pageType: 'maintenance'\`), and so is ${first.where}: the server would draw whichever it found first. Keep one; make the other a page.`,
      pageId
    );
  }

  const [firstUnavailable, ...moreUnavailable] = unavailablePages;
  for (const { pageId, where } of moreUnavailable) {
    ctx.error(
      'unavailable-page-twice',
      `${where} is the unavailable page (\`pageType: 'unavailable'\`), and so is ${firstUnavailable.where}: the server would draw whichever it found first. Keep one; make the other a page.`,
      pageId
    );
  }
};
