import { didYouMean } from './suggest';

import type { PageType } from '@plitzi/sdk-shared/navigation';

/**
 * How a test names what an author wrote.
 *
 * An end-to-end suite has to address a rendered element, and everything it could address one by used to be wrong in
 * the same way: a CSS class is a styling decision that changes when the design does, a text match breaks when the copy
 * is edited, and the `nth-child` chain a recorder produces is invalidated by inserting a section above. What does not
 * move is the element's id — since it is also its NAME, chosen by whoever authored it, and unique across the document.
 *
 * So authoring returns the ids it assigned, and the renderer publishes them as `data-plitzi-el`. A spec written
 * against `handles.element('hero-cta')` cannot drift from the space: the id it names either exists at author time or
 * the build fails, which is exactly one build earlier than the suite would have failed silently.
 */

export interface ElementHandle {
  /** The one name this element answers to: its key in the document, and what `data-plitzi-el` carries. */
  id: string;
  type: string;
  /**
   * The root it lives on, by id: its page — or, for an element of a layout shell, that layout, since it renders on
   * every page that names the layout rather than on one of them.
   */
  pageId: string;
  /** A CSS selector matching exactly this element in a rendered page. */
  selector: string;
  /**
   * Whether the AUTHOR wrote this id, as opposed to authoring deriving `<type>-<n>` for it.
   *
   * The distinction is what makes a generic assertion possible: a named element is one somebody decided mattered
   * enough to point at, so "everything this space names is on screen" is a contract worth holding it to, while the
   * derived ones are positional and change the moment a section is inserted above them.
   */
  named: boolean;
  /**
   * Whether this element is on screen only under a condition — a `visible` of its own or on anything above it.
   *
   * A menu that opens on a tap and a confirmation that appears after a submit are named so a flow can reach them,
   * and they are correctly NOT on a page somebody has only just opened. A suite asserting "everything named is
   * visible" skips these, or it forces the author to leave unnamed exactly what a flow needs to point at.
   *
   * Also an element whose every child is conditional: with none of them shown it shows nothing either — a list of
   * flyouts at rest, a `display: contents` wrapper of panels.
   *
   * Present only when true: almost nothing on a page is conditional, and the handles are serialized.
   */
  conditional?: true;
  /**
   * For an element an element that chooses its children (`choosesChildren`) may draw — one of those children, or what
   * is inside one under no condition of its own: that child, by id. It is `conditional`, since a bare visit owes none
   * of it; once the child is drawn, it and everything it holds are owed like the rest of the page.
   */
  shownWith?: string;
  /**
   * Whether this element sits inside a list's row, so it renders once per row — several times, or not at all while the
   * list is empty. Its selector matches every copy: address one with the driver's `.first()` / `.nth()`.
   *
   * Present only when true, like `conditional`.
   */
  repeated?: true;
  /**
   * Whether this element renders no element of its own — a provider with no tag (`apiContainer` with no `subType`).
   * Its children render; it has no box to be visible, so an assertion that it is on screen can only fail.
   *
   * Present only when true.
   */
  boxless?: true;
}

export interface PageHandle extends ElementHandle {
  /** What the page is (`PageSpec.type`): a page, the 404 page or the maintenance page. */
  pageType: PageType;
  /** Its own slug; `''` for a page of another type, which has none. */
  slug: string;
  /**
   * The route a test navigates to, leading slash included — `/` for the home page; the router's `*` under its folder for
   * a 404 page (any address there nothing else answers); `''` for the maintenance page, at no address of its own.
   */
  path: string;
  /** Who the page is for, as declared. An `authenticated` page answers a visitor with no session with a 403 or a redirect. */
  accessLevel?: 'public' | 'authenticated';
  /**
   * The permissions a visitor must hold to see it, as declared: the server withholds it from anybody else — a visit with
   * no session included — so a test that opens it signs in as somebody who holds them.
   */
  access?: { permissions: string[] };
  /** The route params its slug declares (`post/{{slug}}` → `['slug']`). A path with any is not a URL until they are filled. */
  params: string[];
  /** The layout this page renders inside, by id — whose elements are on screen here too. */
  layout?: string;
  /** Everything on this page, by id. */
  elements: Record<string, ElementHandle>;
}

/** A layout shell: what pages render inside, so its elements are on screen wherever a page names it. */
export interface LayoutHandle extends ElementHandle {
  /** Everything in the shell, by id — the header and the navigation a test reaches for on any page. */
  elements: Record<string, ElementHandle>;
  /** The layout this shell itself renders inside, for a shell within a shell. */
  layout?: string;
}

export interface SpaceHandles {
  /** The pages, by id. */
  pages: Record<string, PageHandle>;
  /** The layout shells, by id. */
  layouts: Record<string, LayoutHandle>;
  /** Every element of every page and every layout, by id — ids are unique across the whole document. */
  elements: Record<string, ElementHandle>;
  /**
   * One element, by id, or a throw naming what does exist.
   *
   * A throw rather than `undefined`, because the caller is a test: handed nothing, it would build a selector matching
   * nothing and report a missing element on screen, which is a true statement about the wrong thing.
   */
  element(id: string): ElementHandle;
  /** One page, by id or by slug. Throws the same way, for the same reason. */
  page(idOrSlug: string): PageHandle;
}

/**
 * Ids are validated at author time and cannot contain a quote, so this is a formality — but the selector is
 * concatenated into a string a browser parses, and a formality that is written down cannot be forgotten later when
 * the id rules change.
 */
const escapeId = (value: string): string => value.replace(/["\\]/g, '\\$&');

/** The CSS selector an element is found by on a rendered page: its `data-plitzi-el`, as tests and page commands read it. */
export const selectorFor = (id: string): string => `[data-plitzi-el="${escapeId(id)}"]`;

/**
 * A component's instance, which has no node of its own: the component's root is drawn where it is placed and carries
 * the instance's name beside the component's (`data-plitzi-instance`, see `RootElement`).
 */
export const instanceSelectorFor = (id: string): string => `[data-plitzi-instance="${escapeId(id)}"]`;

/** The route for a slug: authoring stores it bare, and everything that navigates wants it absolute. */
export const pathForSlug = (slug: string): string => (slug ? `/${slug}` : '/');

/** The handles of a space's pages and layouts — each one's path and element selectors — that tests and agents address it by. */
export const buildHandles = (
  pages: Record<string, PageHandle>,
  layouts: Record<string, LayoutHandle> = {}
): SpaceHandles => {
  const elements: Record<string, ElementHandle> = {};
  for (const root of [...Object.values(pages), ...Object.values(layouts)]) {
    elements[root.id] = root;
    Object.assign(elements, root.elements);
  }

  // Only a page has a slug of its own to be found by: a 404 or maintenance page is found by its id.
  const bySlug = new Map(
    Object.values(pages)
      .filter(page => page.pageType === 'page')
      .map(page => [page.slug, page])
  );

  return {
    pages,
    layouts,
    elements,
    element(id) {
      // `hasOwn` rather than a falsy check on the lookup: an index signature types every read as a hit, so the
      // question "is this key here at all" is the only one a record can be asked honestly.
      if (!Object.hasOwn(elements, id)) {
        throw new Error(`No element "${id}" in this space${didYouMean(id, Object.keys(elements))}`);
      }

      return elements[id];
    },
    page(idOrSlug) {
      const handle = Object.hasOwn(pages, idOrSlug) ? pages[idOrSlug] : bySlug.get(idOrSlug);
      if (!handle) {
        throw new Error(
          `No page "${idOrSlug}" in this space${didYouMean(idOrSlug, [...Object.keys(pages), ...bySlug.keys()])}`
        );
      }

      return handle;
    }
  };
};

/**
 * The shape this borrows from a browser driver, declared structurally so the package still installs nothing.
 *
 * Playwright's `Page`, Puppeteer's, and a hand-rolled query helper all satisfy it, and the locator that comes back is
 * whichever type that driver returns — so `expect(el('hero-cta'))` keeps its own matchers.
 */
export interface LocatorSource<L> {
  locator(selector: string): L;
}

/**
 * A driver's locator for an authored element, by name.
 *
 * ```ts
 * const el = locate(page, handles);
 * await expect(el('hero-cta')).toBeVisible();
 * ```
 */
export const locate =
  <L>(source: LocatorSource<L>, handles: SpaceHandles) =>
  (id: string): L =>
    source.locator(handles.element(id).selector);
