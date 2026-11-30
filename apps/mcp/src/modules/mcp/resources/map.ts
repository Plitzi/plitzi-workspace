import { spaceMapChain, spaceMapOf } from '@plitzi/sdk-authoring';
import { getPageFullPath } from '@plitzi/sdk-shared/navigation';

import { afterPrefix, findPageByRef, mapItemUri, mapUri } from '../helpers';
import { envelope } from './envelope';

import type { Space } from '../helpers';
import type { Env, ResourceEnvelope } from '../types';
import type { SpaceMap, SpaceMapCall, SpaceMapLink, SpaceMapRef } from '@plitzi/sdk-authoring';

const KINDS: readonly SpaceMapRef['kind'][] = ['page', 'action', 'resource'];

const A_KIND: Record<SpaceMapRef['kind'], string> = { page: 'a page', action: 'an action', resource: 'a resource' };

/** The space's map, read off its document and its actions as the builder's Map draws it. */
const mapOfSpace = (space: Space): SpaceMap =>
  spaceMapOf({
    schema: space.schema,
    actions: space.actions.map(entry => ({ identifier: entry.id, name: entry.document.name, document: entry.document }))
  });

/** Each page by its ref, with its name and where it answers: what the map's calls and links name. */
const pagesOf = (space: Space) => {
  const pages = Object.fromEntries(space.schema.pages.map(id => [id, space.schema.flat[id]] as const));

  return space.schema.pages.flatMap(id => {
    const page = findPageByRef(space.schema, id);
    if (!page) {
      return [];
    }

    const name = typeof page.attributes.name === 'string' ? page.attributes.name : id;

    return [{ ref: id, name, path: getPageFullPath(pages, space.schema.pageFolders, id, true) }];
  });
};

/**
 * The map's calls and ways, each said once: a layout's menu or a component's form is the same element on every page
 * that draws it, so one entry names all those pages instead of one entry each — the same facts, a fraction of the words.
 */
const grouped = (map: SpaceMap) => {
  const calls = new Map<string, Omit<SpaceMapCall, 'page'> & { pages: string[] }>();
  for (const { page, ...call } of map.calls) {
    const key = `${call.action}|${call.via}|${call.elementId}`;
    const kept = calls.get(key);
    calls.set(key, kept ? { ...kept, pages: [...kept.pages, page] } : { ...call, pages: [page] });
  }

  const links = new Map<string, Omit<SpaceMapLink, 'from'> & { from: string[] }>();
  for (const { from, ...link } of map.links) {
    const key = `${link.to}|${link.via}|${link.elementId ?? ''}`;
    const kept = links.get(key);
    links.set(key, kept ? { ...kept, from: [...kept.from, from] } : { ...link, from: [from] });
  }

  return { ...map, calls: [...calls.values()], links: [...links.values()] };
};

/** What a bare ref names — a page, an action, a resource — each that it does. */
const refsOf = (space: Space, map: SpaceMap, ref: string): SpaceMapRef[] => {
  const [prefix, ...rest] = ref.split(':');
  const kind = KINDS.find(candidate => candidate === prefix);
  if (kind && rest.length > 0) {
    return [{ kind, id: rest.join(':') }];
  }

  return [
    ...(findPageByRef(space.schema, ref) ? [{ kind: 'page' as const, id: ref }] : []),
    ...(space.actions.some(entry => entry.id === ref) ? [{ kind: 'action' as const, id: ref }] : []),
    ...(map.resources.some(resource => resource.id === ref) ? [{ kind: 'resource' as const, id: ref }] : [])
  ];
};

const exists = (space: Space, map: SpaceMap, ref: SpaceMapRef): boolean =>
  ref.kind === 'page'
    ? findPageByRef(space.schema, ref.id) !== undefined
    : ref.kind === 'action'
      ? space.actions.some(entry => entry.id === ref.id)
      : map.resources.some(resource => resource.id === ref.id);

/**
 * The space as a map — `plitzi://map/{env}`, its calls and ways grouped by the element that makes them: its pages, the server actions each runs (from a flow, or for its data, and
 * through which layout or component), how every action starts, the ways between pages, what each action reaches and
 * whether it writes, and every reference to an action or a page the space does not have. `plitzi://map/{env}/{ref}`:
 * one card's chain — a page, what it runs and what that reaches; an action, who runs it and what it reaches; a
 * resource, the actions that reach it and the pages that run them. A bare ref naming more than one kind says so.
 */
export const readMapResource = (space: Space, env: Env, uri: string): ResourceEnvelope<unknown> | null | undefined => {
  if (uri === mapUri(env)) {
    return envelope({ pages: pagesOf(space), ...grouped(mapOfSpace(space)) });
  }

  const ref = afterPrefix(uri, mapItemUri(env, ''));
  if (ref === undefined || ref === '') {
    return undefined;
  }

  const map = mapOfSpace(space);
  const refs = refsOf(space, map, decodeURIComponent(ref)).filter(candidate => exists(space, map, candidate));
  if (refs.length === 0) {
    return null;
  }

  if (refs.length > 1) {
    return envelope({
      ambiguous: `"${ref}" names ${refs.map(candidate => A_KIND[candidate.kind]).join(' and ')}: read one of these`,
      read: refs.map(candidate => mapItemUri(env, `${candidate.kind}:${candidate.id}`))
    });
  }

  const [only] = refs;

  return envelope({ ref: only, ...spaceMapChain(map, only) });
};
