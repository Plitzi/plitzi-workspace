import { readOfflineData } from '@plitzi/example-space';
import { offlineData } from '@plitzi/example-space/space';

import { actionSpace } from './actions';
import { clientOnlySpace } from './clientOnly';
import { flowReadsSpace } from './flowReads';
import { keptStateSpace } from './keptState';
import { keysSpace } from './keys';
import { liveSpace } from './livePages';
import { minimalSpace } from './minimal';
import { nestedSpace } from './nested';
import { plainSpace } from './plain';
import { querySpace } from './queries';
import { rendersSpace } from './renders';
import { routeQuerySpace } from './routeQueries';
import { themedSpace } from './themed';
import { unaskedQuerySpace } from './unaskedQueries';

import type { AuthoredSpace } from '@plitzi/sdk-authoring';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

export * from './actions';
export * from './clientOnly';
export * from './flags';
export * from './flowReads';
export * from './fromSpace';
export * from './journeys';
export * from './keptState';
export * from './keys';
export * from './livePages';
export * from './minimal';
export * from './nested';
export * from './plain';
export * from './queries';
export * from './renders';
export * from './routeQueries';
export * from './themed';
export * from './unaskedQueries';

/** The spaces the suite renders.
 *
 *  Pick per test — a spec should render the smallest space that can still show what it is about.
 *
 *  | Space | What it is for |
 *  |---|---|
 *  | `plainSpace()` | **The default.** A whole page — headings, copy, cards, an image — from element types the SDK ships and nothing else |
 *  | `minimalSpace()` | Two elements and a stylesheet, for when thirty around them would only add thirty possible causes to a failure |
 *  | `authSpace()` | Four pages, guest and member, with bindings onto the session |
 *  | `sampleSpace()` | The one the examples ship. A parity check — what a reader following the docs sees |
 *  | `actionSpace()` | Two `runtime: 'server'` providers — one fed by an action, one naming a producer this deployment does not have |
 *  | `querySpace()` | A browser-side provider behind a panel that opens and closes, and a step that invalidates it — for counting the requests the query cache saves |
 *  | `routeQuerySpace()` | A detail page inside a shell whose provider URL names a route param — for what a provider does on the way out |
 *  | `unaskedQuerySpace()` | Two providers with nothing to ask — one whose URL keeps an unanswered token, one whose URL a button empties |
 *  | `flowReadsSpace()` | Flows that write, compute and wait — for what a step reads when it runs |
 *  | `keysSpace()` | Two keyboard shortcuts on one element and a field — for what a press on the page and in a field fires |
 *  | `rendersSpace()` | A counter, labels that read nothing, and labels reading a computed list — for counting what an interaction renders |
 *  | `keptStateSpace()` | Kept state with one transient key — for what comes back after a reload and what starts fresh |
 *  | `liveSpace(version)` | A page that says its version, beside state a button writes — for an open page handed the next version |
 *  | `themedSpace()` | A page painted only from a light/dark palette, and a theme toggle — for asserting the colours a theme puts in force |
 *  | `clientOnlySpace()` | Two pages, a flow, a browser provider with one inside it, and a server provider — for a page with no server |
 *  | `nestedSpace(inner)` | `minimalSpace()` with the `plitziSdk` element drawing `inner` from its documents — for what a space inside another may touch |
 *
 *  Only `sampleSpace()` carries **custom plugins** (its three RSC elements), and only a deployment that provides
 *  their components can render it whole. Anywhere else it draws "Component … Not Found" where they should be, so
 *  it belongs in the specs that are about RSC and nowhere else. */

export const sampleSpace = (): OfflineDataRaw => readOfflineData();

/** The same space as authored, handles included — what `expectPageWhole` checks a rendered sample against. */
export const sampleAuthored = (): AuthoredSpace => offlineData();

/** The sample space with one element's props overridden — the usual shape of "same page, one thing different". */
export const sampleSpaceWith = (ref: string, props: Record<string, unknown>): OfflineDataRaw => {
  const data = sampleSpace();
  const id = sampleId(ref, data);
  const node = data.schema.flat[id];

  return {
    ...data,
    schema: {
      ...data.schema,
      flat: { ...data.schema.flat, [id]: { ...node, attributes: { ...node.attributes, ...props } } }
    }
  };
};

/**
 * The elements a spec addresses, by the name the space gives them — which IS their id, so there is nothing to
 * translate. `examples/shared-space/space.ts` names these three for exactly this reason.
 */
export const SAMPLE_REFS = {
  page: 'home',
  mainHeading: 'mainHeading',
  logo: 'logo'
};

/** The document id of a named element. The name IS the id; this only checks the space really holds it, so a typo
 *  fails here rather than as a silently empty selector three specs later. */
export const sampleId = (ref: string, data: OfflineDataRaw = sampleSpace()): string => {
  if (!Object.hasOwn(data.schema.flat, ref)) {
    throw new Error(`No element named "${ref}" in the sample space`);
  }

  return ref;
};

export {
  actionSpace,
  clientOnlySpace,
  flowReadsSpace,
  keptStateSpace,
  keysSpace,
  liveSpace,
  minimalSpace,
  nestedSpace,
  plainSpace,
  querySpace,
  rendersSpace,
  routeQuerySpace,
  themedSpace,
  unaskedQuerySpace
};
export * from './unavailable';
