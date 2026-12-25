import {
  getSlugParams,
  isAbsoluteUrl,
  isRedirectList,
  NOT_FOUND_ROUTE,
  PAGE_TYPE_ATTRIBUTE,
  UNAVAILABLE_WHEN_ATTRIBUTE
} from '@plitzi/sdk-shared/navigation';
import { NOT_FOUND_WHEN_REFUSED, pageAccessOf } from '@plitzi/sdk-shared/schema';
import { PAGE_TENANTS } from '@plitzi/sdk-shared/tenants';

import { groupBindings, withVisibility } from '../bindings';
import { AuthoringError } from '../codes';
import { flagGateOf } from '../flags';
import { authorFlows } from '../flows';
import { pathForSlug, selectorFor } from '../handles';
import { assertPageNav, folderPrefixes, routeOf } from '../nav';
import { didYouMean } from '../suggest';
import { assertFlowShapes, assertQuiet } from './checks';
import { addElement, insert, nextId } from './elements';
import { seoAttributes } from './seo';
import { baseSelectorFor } from './styles';
import { componentWhere, layoutAttributes, placeOf, undeclaredFolder } from './values';

import type { SpaceAuthor } from './author';
import type { PageHandle } from '../handles';
import type { ComponentSpec, LayoutRef, LayoutSpec, PageFolderSpec, PageSpec } from '../types';
import type { Element, PageFolder, SpaceComponent, SpaceRedirect } from '@plitzi/sdk-shared';
import type { PageType } from '@plitzi/sdk-shared/navigation';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
/**
 * Where a page's ids are derived from — its slug, unless another page already claimed it.
 *
 * Two pages SHARING one slug is a supported shape and the only way to put a sign-in and the page behind it on
 * one path: they differ by `accessLevel`, and the router picks. Derived from the slug alone they also shared
 * every id in their subtrees, and the second page's elements were refused one by one. Only the later page is
 * disambiguated, so no space that has no duplicate moves an id.
 */
/**
 * The folders, and the route prefix each one contributes.
 *
 * Resolved once, before any page is written, for the reason every other declaration is: a page names a folder by
 * id, and a name that answers to nothing has to be refused where it was written rather than becoming a page that
 * quietly answers at the wrong URL. Nesting is walked with a seen-set — a folder declared as its own ancestor is
 * a cycle, and the honest answer to it is a throw and not an infinite loop.
 */
export const buildPageFolders = (author: SpaceAuthor): PageFolder[] => {
  const declared = author.spec.pageFolders ?? [];
  const byId = new Map(declared.map(folder => [folder.id, folder]));

  for (const folder of declared) {
    if (folder.parent !== undefined && !byId.has(folder.parent)) {
      throw new AuthoringError(
        'folder-undeclared',
        `Page folder "${folder.id}" sits in "${folder.parent}", which this space does not declare${undeclaredFolder(folder.parent, byId.keys())}`
      );
    }
  }

  for (const folder of declared) {
    const seen = new Set<string>([folder.id]);
    let parent = folder.parent;
    while (parent !== undefined) {
      if (seen.has(parent)) {
        throw new AuthoringError('folder-cycle', `Page folder "${folder.id}" is inside itself, through "${parent}"`);
      }

      seen.add(parent);
      parent = byId.get(parent)?.parent;
    }
  }

  for (const folder of declared) {
    assertFolderTenant(author, folder, byId);
  }

  for (const [id, prefix] of folderPrefixes(declared)) {
    author.folderPrefixes.set(id, prefix);
  }

  return declared.map(folder => ({
    id: folder.id,
    name: folder.name ?? folder.id,
    slug: folder.slug ?? folder.id,
    ...(folder.parent === undefined ? {} : { parentId: folder.parent }),
    ...(folder.tenant === undefined ? {} : { tenant: folder.tenant })
  }));
};

/** Whom a folder's pages are served to: its own word, or the nearest folder around it that says one. */
const folderAudience = (
  id: string | undefined,
  byId: ReadonlyMap<string, PageFolderSpec>
): { tenant: PageTenant; folder: string } | undefined => {
  const seen = new Set<string>();
  for (let current = id === undefined ? undefined : byId.get(id); current && !seen.has(current.id);) {
    seen.add(current.id);
    if (current.tenant !== undefined) {
      return { tenant: current.tenant, folder: current.id };
    }

    current = current.parent === undefined ? undefined : byId.get(current.parent);
  }

  return undefined;
};

/**
 * A folder that says whom its pages are served to: in a space that serves tenants, one of the two words, and never
 * the other site's inside a folder of one site — a tenant's folder holds only tenants' pages.
 */
const assertFolderTenant = (
  author: SpaceAuthor,
  folder: PageFolderSpec,
  byId: ReadonlyMap<string, PageFolderSpec>
): void => {
  if (folder.tenant === undefined) {
    return;
  }

  const where = `Page folder "${folder.id}"`;
  if (!PAGE_TENANTS.includes(folder.tenant)) {
    throw new AuthoringError(
      'tenants',
      `${where} says \`tenant: ${JSON.stringify(folder.tenant)}\`; it is 'required' (a tenant's site) or 'none' (the space's own), or left out for its pages to say.`
    );
  }

  if (author.spec.settings?.tenants === undefined) {
    throw new AuthoringError(
      'tenants',
      `${where} says \`tenant: '${folder.tenant}'\`, but this space serves no tenants (\`settings.tenants\`): declare them, or leave \`tenant\` out.`
    );
  }

  const around = folderAudience(folder.parent, byId);
  if (around !== undefined && around.tenant !== folder.tenant) {
    throw new AuthoringError(
      'tenants',
      `${where} says \`tenant: '${folder.tenant}'\` inside "${around.folder}", whose pages are served ${around.tenant === 'required' ? 'under a tenant' : "at the space's own address"}: a folder of one site holds only that site's. Move it out, or leave \`tenant\` out.`
    );
  }
};

/** Whom a page is served to: its folder's word when a folder says one, else its own — nothing for both. */
export const pageAudience = (
  page: Pick<PageSpec, 'folder' | 'tenant'>,
  folders: readonly PageFolderSpec[]
): PageTenant | undefined =>
  folderAudience(page.folder, new Map(folders.map(folder => [folder.id, folder])))?.tenant ?? page.tenant;

/** Where a page ANSWERS: its folder's chain of slugs, then its own. What a test navigates to. */
/**
 * Where a visitor a page is not for is sent, written the way the router reads it: a page's id, or an address off
 * this space.
 *
 * An author reaches for the page's id, its slug, its path or `''` for the home page, and all of them are resolved
 * here — the router takes an empty value for "no redirect", so `unauthorizedRedirect: ''`, meaning "the sign-in,
 * which is the home page", used to be dropped without a word: a visitor signing out of a members page was left on
 * "Access Denied", with the flow that would have navigated away unmounted under it.
 */
export const writeRedirect = (author: SpaceAuthor, page: PageSpec, id: string): void => {
  if (page.whenRefused === 'notFound') {
    writeNotFoundWhenRefused(author, page, id);

    return;
  }

  if (page.unauthorizedRedirect === undefined) {
    return;
  }

  const element = author.flatMap.flat[id];
  author.flatMap.updateElement({
    ...element,
    attributes: {
      ...element.attributes,
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: redirectTarget(author, page.unauthorizedRedirect, `Page "${page.name}"`)
    }
  });
};

/**
 * A page that answers as if it did not exist to whoever it is not for. Refused for a page that is for everybody — nobody
 * is refused it — and beside a redirect: a visitor is either sent on or answered not found, never both.
 */
const writeNotFoundWhenRefused = (author: SpaceAuthor, page: PageSpec, id: string): void => {
  const where = `Page "${page.name}"`;
  if (page.unauthorizedRedirect !== undefined) {
    throw new AuthoringError(
      'when-refused-conflict',
      `${where} says both \`whenRefused: 'notFound'\` and \`unauthorizedRedirect\`: a visitor it is not for is either sent on or answered as if it did not exist. Keep one.`
    );
  }

  if (page.accessLevel !== 'authenticated' && page.access === undefined) {
    throw new AuthoringError(
      'when-refused-conflict',
      `${where} says \`whenRefused: 'notFound'\`, but it is for everybody — nobody is refused it. Give it \`access: { permissions: [...] }\` or \`accessLevel: 'authenticated'\`, or leave \`whenRefused\` out.`
    );
  }

  const element = author.flatMap.flat[id];
  author.flatMap.updateElement({
    ...element,
    attributes: { ...element.attributes, unauthorizedBehaviour: NOT_FOUND_WHEN_REFUSED }
  });
};

/**
 * Which site of a space that serves tenants a page or a layout is of. Refused where the space serves none — a
 * tenant's page there would never be served, and a product's is every page — in any other word, and against its
 * folder's: a folder that says one says it for everything in it.
 */
const tenantAttribute = (
  author: SpaceAuthor,
  where: string,
  spec: { tenant?: PageTenant; folder?: string }
): { tenant?: PageTenant } => {
  if (spec.tenant === undefined) {
    return {};
  }

  if (!PAGE_TENANTS.includes(spec.tenant)) {
    throw new AuthoringError(
      'tenants',
      `${where} says \`tenant: ${JSON.stringify(spec.tenant)}\`; it is 'required' (only under a tenant) or 'none' (only at the space's own address), or left out for both.`
    );
  }

  if (author.spec.settings?.tenants === undefined) {
    throw new AuthoringError(
      'tenants',
      `${where} says \`tenant: '${spec.tenant}'\`, but this space serves no tenants (\`settings.tenants\`): declare them, or leave \`tenant\` out.`
    );
  }

  const folders = author.spec.pageFolders ?? [];
  const around = folderAudience(spec.folder, new Map(folders.map(folder => [folder.id, folder])));
  if (around !== undefined && around.tenant !== spec.tenant) {
    throw new AuthoringError(
      'tenants',
      `${where} says \`tenant: '${spec.tenant}'\` in folder "${around.folder}", whose pages are served ${around.tenant === 'required' ? 'under a tenant' : "at the space's own address"}: its folder says it for every page in it. Leave \`tenant\` out, or move it.`
    );
  }

  return { tenant: spec.tenant };
};

/** The page a redirect or a setting names — by its id, or its slug (`''` is the home page) — and every name it could have. */
const pageNamed = (author: SpaceAuthor, target: string): { page: PageHandle | undefined; names: string[] } => {
  const pages = Object.values(author.handles);
  const path = pathForSlug(target.replace(/^\/+|\/+$/gu, ''));

  return {
    page: pages.find(candidate => candidate.id === target) ?? pages.find(candidate => candidate.path === path),
    names: pages.flatMap(candidate => [candidate.id, candidate.path])
  };
};

const redirectTarget = (author: SpaceAuthor, target: string, where: string): string => {
  // Somewhere else — a whole URL, or one a template fills at run time (`{{authUrl}}/`) — is kept as written.
  if (/^[a-z][a-z0-9+.-]*:\/\//iu.test(target) || target.includes('{{')) {
    return target;
  }

  const { page, names } = pageNamed(author, target);
  if (!page) {
    throw new AuthoringError(
      'redirect-target-unknown',
      `${where} sends a visitor it is not for to "${target}", which is no page of this space${didYouMean(target, names)}. Write a page's id or slug (\`''\` is the home page), or a full URL for somewhere else.${
        target.includes('?') ? ' The address the visitor asked for travels on its own, as `?redirect=`.' : ''
      }`
    );
  }

  return page.id;
};

/**
 * The space's redirects as its document keeps them: a page by its id, so the redirect follows it wherever it moves.
 * Refused when one is no redirect, or names neither a page, an address of the site nor a URL — what else is wrong with
 * them is `lintSpace`'s to say. Read once every page is written.
 */
export const redirectsOfSpace = (author: SpaceAuthor): SpaceRedirect[] => {
  // Written without the types, it may be anything.
  const written: unknown = author.spec.redirects ?? [];
  if (!Array.isArray(written)) {
    throw new AuthoringError(
      'redirect-invalid',
      "`redirects` is a list: `redirects: [{ from: '/pricing', to: 'plans' }]`."
    );
  }

  return written.map((redirect: unknown, index) => {
    if (!isRedirectList([redirect])) {
      throw new AuthoringError(
        'redirect-invalid',
        `redirects[${String(index)}] is ${JSON.stringify(redirect)}: write \`{ from: '/old', to: 'page' }\`, and \`status: 301\` when the page moved for good (left out, 302).`
      );
    }

    const [{ from, to, status }] = [redirect].flat() as [SpaceRedirect]; // What `isRedirectList` has just read it as.

    return { from, to: movedToOf(author, to, from), ...(status === undefined ? {} : { status }) };
  });
};

/** Where a redirect goes, as the document keeps it: the page's id where a page was named, by its id, slug or address. */
const movedToOf = (author: SpaceAuthor, to: string, from: string): string => {
  if (isAbsoluteUrl(to)) {
    return to;
  }

  const [target = '', section] = to.split('#', 2);
  const { page, names } = pageNamed(author, target);
  if (page) {
    return section ? `${page.id}#${section}` : page.id;
  }

  if (to.startsWith('/')) {
    return to;
  }

  throw new AuthoringError(
    'redirect-invalid',
    `The redirect from "${from}" goes to "${to}", which is no page of this space${didYouMean(target, names)}. Write a page's id or slug, an address of the site (\`/files/menu.pdf\`) or a full URL.`
  );
};

/**
 * The page a page withheld from its visitor draws instead of the platform's refusal (`settings.withheldPage`), by its
 * id — written by its id or its slug. Refused when it names no page, or one with an `access` of its own: it would be
 * withheld from the very visitor it is drawn for. Read once every page is written.
 */
export const withheldPageId = (author: SpaceAuthor): string | undefined => {
  const target = author.spec.settings?.withheldPage;
  if (target === undefined) {
    return undefined;
  }

  const { page, names } = pageNamed(author, target);
  if (!page) {
    throw new AuthoringError(
      'withheld-page-invalid',
      `settings.withheldPage is "${target}", which is no page of this space${didYouMean(target, names)}. Write a page's id or slug.`
    );
  }

  if (pageAccessOf(author.flatMap.flat[page.id].attributes)) {
    throw new AuthoringError(
      'withheld-page-invalid',
      `settings.withheldPage is "${target}", a page with an access of its own: it would be withheld from the visitor it is drawn for. Name a page every visitor may see.`
    );
  }

  return page.id;
};

const routeFor = (author: SpaceAuthor, page: PageSpec): string => {
  return routeOf(page, author.folderPrefixes);
};

/** What a page spec is: its `type`, `'page'` when it says none. */
export const pageSpecType = (page: PageSpec): PageType => page.type ?? 'page';

/** A page's own slug — a page of another type has none. */
const ownSlug = (page: PageSpec): string | undefined => (pageSpecType(page) === 'page' ? page.slug : undefined);

const pathFor = (author: SpaceAuthor, page: PageSpec, index: number): string => {
  const base = `${author.spec.permanentUrl}/${pageSpecType(page) === 'page' ? page.slug || 'home' : page.type}`;
  const path = author.pagePaths.has(base) ? `${base}#${index}` : base;
  author.pagePaths.add(path);

  return path;
};

/**
 * Which page is the space's home when none says `isDefault`: the one at `''`, else the first page with an address of
 * its own (`type` 'page'). Its 404 page, listed first, became the home — every unknown address then answered a bare
 * "Not Found", and author said nothing.
 */
export const homeIndexOf = (pages: readonly PageSpec[]): number => {
  const said = pages.findIndex(page => page.isDefault === true);
  if (said !== -1) {
    return said;
  }

  const root = pages.findIndex(page => ownSlug(page) === '');

  return root !== -1 ? root : pages.findIndex(page => pageSpecType(page) === 'page');
};

/**
 * The homes of a space: one, or — in a space whose pages are for its sites apart (`tenant`, `pageAudience`) — one for
 * each site: the page that says `isDefault`, else the one at `''`. The product's home and a tenant's are both `/`,
 * each drawn at its own address. With no site home found, the one {@link homeIndexOf} picks.
 */
export const homeIndexesOf = (
  pages: readonly PageSpec[],
  folders: readonly PageFolderSpec[] = []
): ReadonlySet<number> => {
  const sites = new Map<string, number[]>();
  pages.forEach((page, index) => {
    const site = pageAudience(page, folders) ?? 'both';
    sites.set(site, [...(sites.get(site) ?? []), index]);
  });
  if (sites.size <= 1) {
    return new Set([homeIndexOf(pages)]);
  }

  const homes = new Set<number>();
  for (const indexes of sites.values()) {
    const home =
      indexes.find(index => pages[index].isDefault === true) ?? indexes.find(index => ownSlug(pages[index]) === '');
    if (home !== undefined) {
      homes.add(home);
    }
  }

  return homes.size > 0 ? homes : new Set([homeIndexOf(pages)]);
};

/**
 * One page for the addresses nothing answers in each scope — the space's, and each folder's, for each site of a space
 * that serves tenants: two of `type: 'notFound'` in the same place would leave the router to pick one of them, and an
 * address to land on whichever it picked. A folder's answers its own addresses, the space's the rest.
 */
export const assertOneNotFoundPerScope = (
  pages: readonly PageSpec[],
  folders: readonly PageFolderSpec[] = []
): void => {
  const byScope = new Map<string, string[]>();
  pages
    .filter(page => pageSpecType(page) === 'notFound')
    .forEach(page => {
      const scope = `${page.folder ?? ''}|${pageAudience(page, folders) ?? ''}`;
      byScope.set(scope, [...(byScope.get(scope) ?? []), page.name]);
    });
  const twice = [...byScope.entries()].find(([, names]) => names.length > 1);
  if (twice) {
    const [scope, names] = twice;
    const folder = scope.split('|')[0];
    throw new AuthoringError(
      'not-found-twice',
      `Pages ${names.map(name => `"${name}"`).join(' and ')} each answer every address nothing else does ${folder ? `in the folder "${folder}"` : 'in the space'} (\`type: 'notFound'\`): keep one — make the other a page of its own (no \`type\`, a slug), or move it to the folder whose addresses it answers`
    );
  }
};

export const addPage = (author: SpaceAuthor, page: PageSpec, index: number, homes: ReadonlySet<number>): string => {
  const type = pageSpecType(page);
  const path = pathFor(author, page, index);
  const id = page.id ?? nextId(author, 'page');
  assertFlowShapes(page.flows, `Page "${page.name}"`);
  assertPageNav(page);
  if (page.folder !== undefined && !author.folderPrefixes.has(page.folder)) {
    throw new AuthoringError(
      'folder-undeclared',
      `Page "${page.name}" is in folder "${page.folder}", which this space does not declare${undeclaredFolder(page.folder, author.folderPrefixes.keys(), page)}`
    );
  }

  if (page.quiet !== undefined) {
    assertQuiet(page.quiet, `Page "${page.name}"`);
  }

  const element: Element = {
    id,
    attributes: {
      ...(type === 'page' ? { slug: page.slug ?? '' } : { [PAGE_TYPE_ATTRIBUTE]: type }),
      ...(type === 'unavailable' && page.unavailableWhen !== undefined
        ? { [UNAVAILABLE_WHEN_ATTRIBUTE]: [...page.unavailableWhen] }
        : {}),
      default: type === 'page' && (page.isDefault ?? homes.has(index)),
      name: page.name,
      ...(page.folder === undefined ? {} : { folder: page.folder }),
      ...layoutAttributes(page.layout),
      ...(page.accessLevel ? { accessLevel: page.accessLevel } : {}),
      ...(page.access ? { access: { permissions: [...page.access.permissions] } } : {}),
      ...tenantAttribute(author, `Page "${page.name}"`, page),
      seoEnabled: Boolean(
        page.seoTitle ?? page.seoDescription ?? page.robots ?? page.structuredData ?? page.seoImage ?? page.seoType
      ),
      ...(page.seoTitle ? { seoPageTitle: page.seoTitle } : {}),
      ...(page.seoDescription ? { seoPageDescription: page.seoDescription } : {}),
      ...seoAttributes(`Page "${page.name}"`, page),
      ...(page.notFound ? { notFound: page.notFound } : {}),
      ...(page.documentScroll ? { documentScroll: page.documentScroll } : {})
    },
    definition: {
      label: 'Page',
      type: 'page',
      rootId: id,
      items: [],
      styleSelectors: {
        base: baseSelectorFor(author, path, id, {
          type: 'page',
          css: page.css,
          class: page.class,
          selector: page.selector
        })
      },
      ...(page.flows ? { interactions: authorFlows(page.flows, id, author.options.vocabulary) } : {}),
      ...(page.flag === undefined ? {} : { flag: flagGateOf(page.flag, `Page "${page.name}"`) }),
      ...(page.quiet === undefined ? {} : { quiet: [...page.quiet] })
    }
  };

  // `custom` is the one drop position that inserts without a parent, which is what a page is.
  insert(author, element, '', 'custom', path);

  author.handles[id] = {
    id,
    type: 'page',
    pageId: id,
    selector: selectorFor(id),
    named: page.id !== undefined,
    pageType: type,
    slug: ownSlug(page) ?? '',
    path:
      type === 'maintenance' || type === 'unavailable'
        ? ''
        : routeFor(author, type === 'notFound' ? { ...page, slug: NOT_FOUND_ROUTE } : page),
    ...(page.accessLevel ? { accessLevel: page.accessLevel } : {}),
    ...(page.access ? { access: { permissions: [...page.access.permissions] } } : {}),
    params: getSlugParams(ownSlug(page) ?? ''),
    ...(page.layout ? { layout: page.layout.id } : {}),
    elements: {}
  };

  page.body.forEach((child, childIndex) =>
    addElement(author, child, `${path}/${childIndex}`, placeOf(child, `Page "${page.name}"`, childIndex), id, id)
  );

  return id;
};

/**
 * A component: its tree written into a `flat` of its own, rooted at its root element, and its declaration held to
 * that tree — every slot one of its elements.
 */
export const addComponent = (author: SpaceAuthor, component: ComponentSpec): SpaceComponent => {
  const where = componentWhere(component);
  const tree = author.componentTrees.get(component.id);
  if (!tree) {
    throw new Error(`${where} was not collected before it was written`);
  }

  const rootId = addElement(
    author,
    component.root,
    `${author.spec.permanentUrl}/component:${component.id}`,
    placeOf(component.root, `Component "${component.id}"`),
    '',
    '',
    'shown',
    tree
  );
  const ids = Object.keys(tree.map.flat);
  for (const slot of component.slots ?? []) {
    if (!ids.includes(slot)) {
      throw new AuthoringError(
        'slot-unknown',
        `${where} declares the slot "${slot}", which is not an element of its tree${didYouMean(slot, ids) || '.'} A slot is an element inside the component — usually an empty container — that an instance fills.`
      );
    }
  }

  return {
    id: component.id,
    ...(component.label ? { label: component.label } : {}),
    ...(component.folder ? { folder: component.folder } : {}),
    ...(component.props ? { props: component.props } : {}),
    ...(component.slots ? { slots: component.slots } : {}),
    rootId,
    flat: tree.map.flat
  };
};

/**
 * A shell pages render inside: a root of its own, written like a page but listed as none.
 *
 * It is inserted with no parent, the way a page is, and its elements carry it as their `rootId` — which is what
 * the validator and the builder read to tell a shell's elements from a page's. It is never in `schema.pages`:
 * it has no route, and a visitor only ever reaches it through a page that names it.
 */
export const addLayout = (author: SpaceAuthor, layout: LayoutSpec): void => {
  const path = `${author.spec.permanentUrl}/layout:${layout.id}`;
  const where = `Layout "${layout.id}"`;
  assertFlowShapes(layout.flows, where);
  if (layout.folder && !author.folderPrefixes.has(layout.folder)) {
    throw new AuthoringError(
      'folder-undeclared',
      `${where} is filed in folder "${layout.folder}", which this space does not declare${undeclaredFolder(layout.folder, author.folderPrefixes.keys(), layout)}`
    );
  }

  const bindings = withVisibility({ bind: layout.bind });
  const sourceIndex = author.options.sourceTypes ? author.sources : undefined;
  const element: Element = {
    id: layout.id,
    attributes: {
      // The one attribute the element declares a default for, merged the way a factory merges it.
      subType: 'div',
      ...layout.attributes,
      ...(layout.folder ? { folder: layout.folder } : {}),
      ...tenantAttribute(author, where, layout),
      ...layoutAttributes(layout.layout)
    },
    definition: {
      label: layout.label ?? 'Layout Container',
      type: 'layoutContainer',
      rootId: layout.id,
      items: [],
      styleSelectors: { base: baseSelectorFor(author, path, layout.id, { type: 'layoutContainer', ...layout }) },
      initialState: { visibility: true },
      ...(bindings?.length ? { bindings: groupBindings(path, bindings, sourceIndex, where) } : {}),
      ...(layout.flows ? { interactions: authorFlows(layout.flows, layout.id, author.options.vocabulary) } : {})
    }
  };

  insert(author, element, '', 'custom', path);
  author.layoutHandles[layout.id] = {
    id: layout.id,
    type: 'layoutContainer',
    pageId: layout.id,
    selector: selectorFor(layout.id),
    named: true,
    ...(layout.layout ? { layout: layout.layout.id } : {}),
    elements: {}
  };
  layout.body.forEach((child, index) =>
    addElement(author, child, `${path}/${index}`, placeOf(child, `Layout "${layout.id}"`, index), layout.id, layout.id)
  );
};

/**
 * A page's shell has to be a layout, and its slot an element inside THAT layout.
 *
 * Both are plain strings in the document and the runtime asks nothing of them: a slot that is not inside the
 * shell renders the shell with the page nowhere in it, and every check below this one considers that valid.
 */
export const assertLayoutRef = (author: SpaceAuthor, layout: LayoutRef | undefined, where: string): void => {
  if (!layout) {
    return;
  }

  const declared = (author.spec.layouts ?? []).map(candidate => candidate.id);
  if (!declared.includes(layout.id)) {
    throw new AuthoringError(
      'layout-undeclared',
      `${where} renders inside the layout "${layout.id}", which this space does not declare${didYouMean(layout.id, declared)}`
    );
  }

  const slot = author.flatMap.flat[layout.slot] as Element | undefined;
  if (!slot || slot.definition.rootId !== layout.id || slot.id === layout.id) {
    throw new AuthoringError(
      'layout-slot-unknown',
      `${where} puts its body in "${layout.slot}", which is not an element inside the layout "${layout.id}". The slot is where the body goes, so it has to be part of the shell.`
    );
  }
};
