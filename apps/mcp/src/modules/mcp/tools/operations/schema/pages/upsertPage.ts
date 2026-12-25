import { z } from 'zod';

import { DOCUMENT_SCROLLS, flagGateOf } from '@plitzi/sdk-authoring';
import {
  attributesAsType,
  PAGE_TYPES,
  pageTypeOf,
  UNAVAILABLE_SCENARIOS,
  UNAVAILABLE_WHEN_ATTRIBUTE
} from '@plitzi/sdk-shared/navigation';
import { PAGE_TENANTS } from '@plitzi/sdk-shared/tenants';

import {
  empty,
  fail,
  findFolderByRef,
  findLayoutByRef,
  findPageByRef,
  indexAddPage,
  resolveRef
} from '../../../../helpers';
import { elementFlag, keptAddress, styleRefs } from '../shared';
import { guardNewRef, layoutsUri, pageUri, pagesUri } from '../write';
import { pageSeoShape, withPageSeo } from './pageSeo';

import type { Space } from '../../../../helpers';
import type { OpResult } from '../../../../helpers';
import type { Env } from '../../../../types';
import type { Element } from '@plitzi/sdk-shared';
import type { PageType } from '@plitzi/sdk-shared/navigation';

/** What a page of each type is called in an answer: "a 404 page has no address of its own". */
const PAGE_TYPE_WORDS: Readonly<Record<PageType, string>> = {
  page: 'plain',
  notFound: '404',
  maintenance: 'maintenance',
  unavailable: 'unavailable'
};

/** `unavailableWhen` on a page that is not the unavailable page: refused, naming the one that takes it. */
const unavailableWhenRefusal = (
  op: { ref: string; unavailableWhen?: readonly string[] | null },
  type: PageType
): OpResult | undefined =>
  op.unavailableWhen && type !== 'unavailable'
    ? fail(
        'wrong-options',
        'unavailableWhen',
        `Page "${op.ref}" is not the unavailable page: only that page says when it is drawn`,
        'Leave unavailableWhen out, or make this page that one with pageType: "unavailable"'
      )
    : undefined;

export const upsertPageOp = z
  .object({
    type: z.literal('upsertPage'),
    ref: z
      .string()
      .describe(
        'Page id to update, or a new id you choose to create one. The id IS the page name — starts with a letter, ' +
          'then letters, numbers, hyphens and underscores ("pricing"), unique across the space.'
      ),
    label: z.string().optional(),
    slug: z
      .string()
      .optional()
      .describe(
        'The page URL path, RELATIVE — never start it with "/" (parent folder slugs prepend it; a leading "/" is ' +
          'stripped). Set one on create for a stable route: "pricing", "posts/:postId". A ":name" segment is a ' +
          'route param, readable as {{name}} and as navigation.routeParams.name. "" in a folder → the folder’s own ' +
          'address (/blog). Omitted → the page ref is used.'
      ),
    folder: z
      .string()
      .nullable()
      .optional()
      .describe('Ref of an existing folder to place this page in; "" or null moves it to the root. Unknown → error'),
    default: z.boolean().optional(),
    pageType: z
      .enum(PAGE_TYPES)
      .optional()
      .describe(
        '"notFound" (404), "maintenance" (503, while under maintenance; it stands alone, in no layout) or ' +
          '"unavailable" (503, drawn in the page\'s place when the space cannot be served — see unavailableWhen): no slug'
      ),
    unavailableWhen: z
      .array(z.enum(UNAVAILABLE_SCENARIOS))
      .nullable()
      .optional()
      .describe(
        'On the unavailable page alone: when it is drawn — "serverDown" (the server cannot be reached), "platformDown" ' +
          '(it cannot read the space), "providerFailed" / "providerSlow" (a provider marked essential). Left out or ' +
          'null: every case'
      ),
    layout: z
      .string()
      .nullable()
      .optional()
      .describe(
        'Ref of the layout shell this page renders inside; "" or null detaches it. See plitzi://schema/{env}/layouts.'
      ),
    layoutContainer: z
      .string()
      .nullable()
      .optional()
      .describe('Ref of the container INSIDE that shell where this page body goes — the slot. Must belong to it.'),
    enabled: z
      .boolean()
      .optional()
      .describe(
        'false disables the page in the published SDK runtime (not routable/accessible to end users); it stays ' +
          'editable here. Defaults to true'
      ),
    documentScroll: z
      .enum(DOCUMENT_SCROLLS)
      .nullable()
      .optional()
      .describe('"locked": the document never moves, only overflow:auto panels scroll; "noBounce": no rubber band'),
    tenant: z
      .enum(PAGE_TENANTS)
      .nullable()
      .optional()
      .describe(
        'Site of a space that serves tenants (settings.tenants): "required" a tenant\'s, "none" the space\'s ' +
          "own; null for both. Two sites' pages may share a slug — each address draws its own"
      ),
    redirect: keptAddress.optional(),
    ...pageSeoShape,
    flag: elementFlag.nullable().optional(),
    style: styleRefs
      .optional()
      .describe(
        "The page's own classes — its root: the page's background, its padding, how it lays its body out. Replaces " +
          'what the page wore; a class is a definition (upsertDefinition)'
      )
  })
  .describe('Create a page, or update it when ref already exists (only the fields you pass change).');

/** A page root's selectors, from the classes the operation names: base, and each slot's. */
const selectorsOf = (style: NonNullable<UpsertPage['style']>): Element['definition']['styleSelectors'] => ({
  base: (style.base ?? []).join(' '),
  ...Object.fromEntries(Object.entries(style.slots ?? {}).map(([slot, classes]) => [slot, classes.join(' ')]))
});

export type UpsertPage = z.infer<typeof upsertPageOp>;

export const upsertPage = (space: Space, env: Env, op: UpsertPage): OpResult => {
  // A page slug is RELATIVE: the navigation runtime prepends the leading '/' (and any parent folder slugs) when it
  // builds the route, so a stored leading slash would double it (`//pricing`). Strip it here so a slug the agent
  // wrote as "/pricing" persists as "pricing" and the URL is well formed.
  const slug = op.slug === undefined ? undefined : op.slug.replace(/^\/+/, '');

  // The stored `folder` is always either '' (root) or an existing folder id — never a dangling ref. undefined =
  // leave as-is; null or '' = move to root; any other ref must resolve to an existing folder or the op fails.
  let folderValue: string | undefined;
  if (op.folder !== undefined) {
    if (op.folder === null || op.folder === '') {
      folderValue = '';
    } else {
      const resolved = findFolderByRef(space.schema, op.folder);
      if (!resolved) {
        return fail(
          'missing',
          'folder',
          `Folder "${op.folder}" not found`,
          'Create it with upsertFolder, or read plitzi://folders'
        );
      }

      folderValue = resolved.id;
    }
  }

  /**
   * The two halves of "this page is rendered inside that shell", resolved together because they are one decision.
   *
   * `layout` names the shell — a root of its own — and `layoutContainer` names the slot INSIDE it. Naming a slot
   * that belongs to some other tree is the failure worth catching here: it stores fine, and the page then renders
   * its body into a container the shell never shows.
   */
  let layoutValue: string | undefined;
  let slotValue: string | undefined;
  if (op.layout !== undefined) {
    if (op.layout === null || op.layout === '') {
      layoutValue = '';
    } else if (!findLayoutByRef(space.schema, op.layout)) {
      return fail(
        'missing',
        'layout',
        `Layout "${op.layout}" not found`,
        `Create it with upsertLayout, or read ${layoutsUri(env)}`
      );
    } else {
      layoutValue = op.layout;
    }
  }

  if (op.layoutContainer !== undefined) {
    if (op.layoutContainer === null || op.layoutContainer === '') {
      slotValue = '';
    } else {
      const existingPage = findPageByRef(space.schema, op.ref);
      const shellRef = layoutValue ?? (existingPage?.attributes.layout as string | undefined);
      const shell = shellRef ? findLayoutByRef(space.schema, shellRef) : undefined;
      if (!shell) {
        return fail(
          'wrong-options',
          'layoutContainer',
          'A slot needs a layout to be part of',
          'Pass `layout` in the same op (or set it first) so the slot can be checked against that shell'
        );
      }

      if (!resolveRef(space.schema, shell, op.layoutContainer)) {
        return fail(
          'bad-value',
          'layoutContainer',
          `"${op.layoutContainer}" is not an element of layout "${shell.id}"`,
          `Read ${pageUri(env, shell.id)} and name a container from that tree`
        );
      }

      slotValue = op.layoutContainer;
    }
  }

  // A slot is a place inside one shell: a page taken out of its layout, or moved to another without naming a slot
  // there, keeps none — left, it named a container of a shell the page no longer renders in.
  const shellBefore = findPageByRef(space.schema, op.ref)?.attributes.layout ?? '';
  if (layoutValue !== undefined && layoutValue !== shellBefore && slotValue === undefined) {
    slotValue = '';
  }

  if (op.tenant && space.schema.settings.tenants === undefined) {
    return fail(
      'wrong-options',
      'tenant',
      `This space serves no tenants: a page that says "tenant: ${op.tenant}" would ${op.tenant === 'required' ? 'never be served' : 'be every page'}`,
      'Declare settings.tenants first (patchSettings), or leave tenant out'
    );
  }

  const existing = findPageByRef(space.schema, op.ref);
  if (existing) {
    // A page is addressed by its id, which none of these attributes feeds — so an update touches no index key.
    existing.attributes = {
      ...existing.attributes,
      ...(slug !== undefined ? { slug } : {}),
      ...(op.label !== undefined ? { name: op.label } : {}),
      ...(op.default !== undefined ? { default: op.default } : {}),
      ...(op.enabled !== undefined ? { enabled: op.enabled } : {}),
      ...(folderValue !== undefined ? { folder: folderValue } : {}),
      ...(layoutValue !== undefined ? { layout: layoutValue } : {}),
      ...(slotValue !== undefined ? { layoutContainer: slotValue } : {})
    };
    if (op.tenant === null) {
      Reflect.deleteProperty(existing.attributes, 'tenant');
    } else if (op.tenant !== undefined) {
      existing.attributes.tenant = op.tenant;
    }

    // A 404 or maintenance page is never the home: made one, the space would be left with none.
    if (op.pageType !== undefined && op.pageType !== 'page' && existing.attributes.default === true) {
      return fail(
        'wrong-options',
        'pageType',
        `Page "${op.ref}" is the home: a ${PAGE_TYPE_WORDS[op.pageType]} page has no address of its own, and the space would be left with no home`,
        'Make another page the home first (upsertPage with default: true), then this one'
      );
    }

    // What the page is, as the Pages panel makes it: made a page again, it gets an address of its own.
    if (op.pageType !== undefined) {
      existing.attributes = attributesAsType(space.schema, op.ref, op.pageType);
    }

    // When the unavailable page is drawn: that page's alone, or every case once it is said again as null.
    const whenRefused = unavailableWhenRefusal(op, pageTypeOf(existing.attributes));
    if (whenRefused) {
      return whenRefused;
    }

    if (op.unavailableWhen === null || pageTypeOf(existing.attributes) !== 'unavailable') {
      Reflect.deleteProperty(existing.attributes, UNAVAILABLE_WHEN_ATTRIBUTE);
    } else if (op.unavailableWhen !== undefined) {
      existing.attributes[UNAVAILABLE_WHEN_ATTRIBUTE] = [...op.unavailableWhen];
    }

    if (op.documentScroll === null) {
      Reflect.deleteProperty(existing.attributes, 'documentScroll');
    } else if (op.documentScroll !== undefined) {
      existing.attributes.documentScroll = op.documentScroll;
    }

    const head = withPageSeo(op.ref, existing.attributes, op);
    if ('refused' in head) {
      return head.refused;
    }

    existing.attributes = head.attributes;

    if (op.style) {
      existing.definition.styleSelectors = selectorsOf(op.style);
    }

    if (op.flag === null) {
      Reflect.deleteProperty(existing.definition, 'flag');
    } else if (op.flag !== undefined) {
      existing.definition.flag = flagGateOf(op.flag, `Page "${op.ref}"`);
    }

    return {
      ...empty(),
      updated: 1,
      staleResources: [pageUri(env, op.ref), pagesUri(env), ...(layoutValue === undefined ? [] : [layoutsUri(env)])]
    };
  }

  // Creating: the name becomes this page's id, so it must pass the same charset/uniqueness guard as any element.
  const guard = guardNewRef(space, op.ref, 'ref');
  if (guard) {
    return guard;
  }

  const id = op.ref;
  const special = op.pageType !== undefined && op.pageType !== 'page';
  const whenRefused = unavailableWhenRefusal(op, op.pageType ?? 'page');
  if (whenRefused) {
    return whenRefused;
  }

  const attributes: Element['attributes'] = {
    // A 404 or maintenance page has no address of its own, and is never the home.
    ...(special ? { pageType: op.pageType } : { slug: slug ?? op.ref }),
    name: op.label ?? op.ref,
    default: !special && (op.default ?? false),
    enabled: op.enabled ?? true,
    folder: folderValue ?? '',
    layout: layoutValue ?? '',
    layoutContainer: slotValue ?? '',
    ...(op.documentScroll ? { documentScroll: op.documentScroll } : {}),
    ...(op.tenant ? { tenant: op.tenant } : {}),
    ...(op.pageType === 'unavailable' && op.unavailableWhen
      ? { [UNAVAILABLE_WHEN_ATTRIBUTE]: [...op.unavailableWhen] }
      : {})
  };
  const head = withPageSeo(op.ref, attributes, op);
  if ('refused' in head) {
    return head.refused;
  }

  const page: Element = {
    id,
    attributes: head.attributes,
    definition: {
      rootId: id,
      label: op.label ?? op.ref,
      type: 'page',
      items: [],
      styleSelectors: op.style ? selectorsOf(op.style) : { base: '' },
      ...(op.flag ? { flag: flagGateOf(op.flag, `Page "${op.ref}"`) } : {})
    }
  };
  space.schema.flat[id] = page;
  space.schema.pages.push(id);
  indexAddPage(space.schema, page);

  return {
    ...empty(),
    created: 1,
    staleResources: [pageUri(env, op.ref), pagesUri(env), ...(layoutValue ? [layoutsUri(env)] : [])]
  };
};
