import { z } from 'zod';

import {
  computeVersion,
  elementUri,
  getPageElements,
  isPageElement,
  nameOf,
  pageRefOfElement,
  pageUri
} from '../helpers';
import { definitionRefs, definitionToAI, elementView, pageSkeletonToAI } from '../resources';
import { branch, environment } from './shared/environment';
import { defineTool } from './shared/tool';

import type { Space } from '../helpers';
import type { AIDefinition, AIGlobalStyle, Env, SearchHit, SearchInput, SearchPageHit, SearchResponse } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';

export const searchShape = {
  environment,
  branch,
  query: z.string().describe('Case-insensitive match on name (`ref`), label, type and attribute values'),
  filters: z
    .object({ type: z.string().optional(), pageRef: z.string().optional() })
    .optional()
    .describe('Only elements of this `type`, or on the page `pageRef`'),
  include: z
    .literal('detail')
    .optional()
    .describe(
      'Set to "detail" to inline each hit\'s full props/style, and the CSS of their classes once, so an edit needs no follow-up read'
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe('Max element hits to return (default 50). Response echoes total and, if more remain, nextOffset.'),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('Element hits to skip (default 0). Page by re-calling with offset = nextOffset until it is absent.')
};

// Ancestor labels from the page root down to (and including) the element, so a hit locates itself in the tree.
const breadcrumb = (schema: Schema, el: Element): string[] => {
  const chain: string[] = [];
  let current: Element | undefined = el;
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    chain.push(nameOf(current));
    current = current.definition.parentId ? schema.flat[current.definition.parentId] : undefined;
  }

  return chain.reverse();
};

export const search = (input: SearchInput, space: Space, env: Env): SearchResponse => {
  const query = input.query.toLowerCase();
  // First pass is cheap: match label/type/attributes for every element and keep only what a hit needs to be counted
  // and located. The expensive per-hit projection is deferred to the returned window below.
  const matched: { el: Element; pageRef: string; ref: string; matches: string[] }[] = [];

  for (const el of Object.values(space.schema.flat)) {
    if (isPageElement(space.schema, el)) {
      continue;
    }

    if (input.filters?.type && el.definition.type !== input.filters.type) {
      continue;
    }

    const pageRef = pageRefOfElement(space.schema, el);
    if (input.filters?.pageRef && pageRef !== input.filters.pageRef) {
      continue;
    }

    const matches: string[] = [];
    if (el.id.toLowerCase().includes(query)) {
      matches.push(`ref: ${el.id}`);
    }

    if (el.definition.label.toLowerCase().includes(query)) {
      matches.push(`label: ${el.definition.label}`);
    }

    if (el.definition.type.toLowerCase().includes(query)) {
      matches.push(`type: ${el.definition.type}`);
    }

    for (const [key, value] of Object.entries(el.attributes)) {
      const said = typeof value === 'string' ? value : JSON.stringify(value ?? '');
      if (said.toLowerCase().includes(query)) {
        matches.push(`${key}: ${said.slice(0, 100)}`);
      }
    }

    if (matches.length === 0) {
      continue;
    }

    matched.push({ el, pageRef, ref: el.id, matches });
  }

  // The one asked for by its whole name is the one meant: first, however many others hold the word.
  matched.sort((a, b) => Number(b.ref.toLowerCase() === query) - Number(a.ref.toLowerCase() === query));
  const offset = input.offset ?? 0;
  const limit = input.limit ?? 50;
  const total = matched.length;
  const nextOffset = offset + limit < total ? offset + limit : undefined;

  // Resolve the full detail + stateVersion (and breadcrumb) ONLY for the returned window: an unbounded query would
  // otherwise pay a full element projection per match just to discard all but `limit`. stateVersion still matches a
  // direct element read (elementView inlines resolvedStyle), so it stays a valid optimistic-concurrency token.
  // The CSS is said once for all of them: ten buttons of one class carried its CSS ten times.
  const withDetail = input.include === 'detail';
  const resolvedStyles: Record<string, AIDefinition> = {};
  const globalStyles = new Map<string, AIGlobalStyle>();
  const results: SearchHit[] = matched.slice(offset, offset + limit).map(hit => {
    const { detail: whole, version } = elementView(space.schema, hit.el, space.style);
    const { resolvedStyle, globalStyles: ofItsType, ...detail } = whole;
    if (withDetail) {
      Object.assign(resolvedStyles, resolvedStyle);
      for (const global of ofItsType ?? []) {
        globalStyles.set(global.ref, global);
      }
    }

    return {
      pageRef: hit.pageRef,
      ref: hit.ref,
      uri: elementUri(env, hit.ref),
      pageUri: pageUri(env, hit.pageRef),
      stateVersion: version,
      parentRef: detail.parentRef,
      path: breadcrumb(space.schema, hit.el),
      label: hit.el.definition.label,
      type: hit.el.definition.type,
      matches: hit.matches,
      detail: withDetail ? detail : undefined
    };
  });

  const definitions: AIDefinition[] = [];
  for (const ref of definitionRefs(space.style)) {
    if (ref.toLowerCase().includes(query)) {
      const def = definitionToAI(space.style, ref);
      if (def) {
        definitions.push(def);
      }
    }

    if (definitions.length >= 50) {
      break;
    }
  }

  const pages: SearchPageHit[] = [];
  for (const page of getPageElements(space.schema)) {
    const label = nameOf(page);
    const slug = typeof page.attributes.slug === 'string' ? page.attributes.slug : '';
    const matches: string[] = [];
    if (page.id.toLowerCase().includes(query)) {
      matches.push(`ref: ${page.id}`);
    }

    if (label.toLowerCase().includes(query)) {
      matches.push(`label: ${label}`);
    }

    if (slug && slug.toLowerCase().includes(query)) {
      matches.push(`slug: ${slug}`);
    }

    if (matches.length === 0) {
      continue;
    }

    const ref = page.id;
    pages.push({
      ref,
      uri: pageUri(env, ref),
      stateVersion: computeVersion(pageSkeletonToAI(space.schema, page, space.style)),
      label,
      slug,
      matches
    });
  }

  return {
    results,
    total,
    offset,
    limit,
    nextOffset,
    ...(Object.keys(resolvedStyles).length > 0 ? { resolvedStyles } : {}),
    ...(globalStyles.size > 0 ? { globalStyles: [...globalStyles.values()] } : {}),
    definitions: definitions.length > 0 ? definitions : undefined,
    pages: pages.length > 0 ? pages : undefined
  };
};

export const searchTool = defineTool({
  name: 'plitzi_search',
  title: 'Search',
  description:
    'FIND elements when you know what you want but not its ref/uri (e.g. "the hero button"). Matches name, label, ' +
    'type or attribute value across all pages, the one of exactly that name first. Each hit returns the element uri, its ' +
    'stateVersion (edit with optimistic concurrency, no read needed) and its tree path. Pass include: "detail" ' +
    'to inline the full props/style of each hit, with the CSS of their classes once under `resolvedStyles`. Also returns any ' +
    'style definitions matching the query (with full CSS) under `definitions`, and matching pages under `pages`. ' +
    'Element hits are paginated: it returns at most `limit` (default 50) starting at `offset`, plus `total` and — ' +
    'while more remain — `nextOffset` to fetch the next page.',
  inputShape: searchShape,
  access: 'read',
  run: (input, ctx) => search(input, ctx.space, ctx.env)
});
