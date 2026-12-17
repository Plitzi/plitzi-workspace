import { connectorSummaries } from './connectors';
import { envelope } from './envelope';
import {
  buildDataSourceCatalog,
  buildInteractionCatalog,
  buildTypeRegistry,
  cssProperties,
  cssShorthands
} from '../catalogs';
import {
  componentSummariesToAI,
  componentsUri,
  connectorsUri,
  dataSourcesUri,
  defsUri,
  foldersUri,
  fontsUri,
  keyframesUri,
  interactionsUri,
  layoutsUri,
  mcpVersion,
  pagesUri,
  primerUri,
  flagsUri,
  schemaVarsUri,
  settingsUri,
  styleVarsUri,
  typesUri
} from '../helpers';
import { guideQuickstart } from '../helpers/guide';
import {
  foldersToAI,
  layoutSummariesToAI,
  pageSummariesToAI,
  schemaVariablesToAI,
  settingsToAI
} from '../tools/operations/schema/translator';
import { definitionRefs, fontsToAI, styleVariablesToAI } from '../tools/operations/style/translator';

import type { Space } from '../helpers';
import type { Env, ResourceEnvelope } from '../types';
import type { OpenBranch } from '@plitzi/sdk-shared/branches';
import type { TSpaceEntitlements } from '@plitzi/sdk-shared/network';

/**
 * How much of the cold-start bundle the SPACE may fill, in characters of JSON.
 *
 * Only the space-derived sections are measured against it: the guide and the CSS vocabulary are constants that no
 * schema can grow, so budgeting them would only make a large space evict a fixed cost it did not cause.
 *
 * The number exists because every section here scales with something — pages with pages, definitions with style
 * classes, interactions with flows — and their sum does not converge. A space big enough made the one read that is
 * supposed to START the work the one an agent could not finish: too long to hold, and too long to grep out of the
 * tool-output file it was spilled to.
 */
const SPACE_BUDGET = 24_000;

interface ElidedSection {
  elided: true;
  /** What it would have cost inline, so an agent can tell a section it can afford from one it should query. */
  bytes: number;
  entries?: number;
  read: string;
}

/** A section, and the resource that serves the SAME projection whole when the bundle cannot afford it. */
interface Section {
  key: string;
  value: unknown;
  read: string;
  /** What the SPACE grows, measured against the budget. The full `value` may also carry constant built-in
   *  catalogs that no schema can grow — budgeting those would evict them on a space that did not cause them.
   *  Defaults to `value` for sections that hold nothing but space-derived data. */
  measured?: unknown;
}

const entryCount = (value: unknown): number | undefined => {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (value !== null && typeof value === 'object') {
    return Object.keys(value).length;
  }

  return undefined;
};

/**
 * Keeps every section the budget can still afford and replaces the rest with a pointer to its own resource.
 *
 * Two properties worth being deliberate about. It SKIPS rather than stops: one oversized section costs the bundle
 * that section, not everything declared after it, so a space with a thousand style classes still gets its handful of
 * schema variables inline. And the order below is a priority, not an accident — what an agent cannot begin without
 * comes first, so what a large space loses is always the tail.
 */
const fit = (sections: Section[], budget: number) => {
  const bundle: Record<string, unknown> = {};
  const elided: string[] = [];
  let spent = 0;

  for (const { key, value, measured, read } of sections) {
    const bytes = JSON.stringify(value).length;
    const budgeted = measured === undefined ? bytes : JSON.stringify(measured).length;
    if (spent + budgeted <= budget) {
      bundle[key] = value;
      spent += budgeted;
      continue;
    }

    const stub: ElidedSection = { elided: true, bytes, entries: entryCount(value), read };
    bundle[key] = stub;
    elided.push(key);
  }

  return { bundle, elided };
};

/** The cold-start bundle: everything the guide says to read before the first write, in one round-trip.
 *
 *  Summaries only — never full page/element trees (those are opened on demand), so it stays cheap even on a
 *  large space. Carries the condensed `guideQuickstart` (not the full guideText, which the agent reads on demand at
 *  plitzi://guide) to keep the bundle small.
 *
 *  Past `SPACE_BUDGET` the summaries themselves stop being cheap, and the tail is replaced by pointers. Nothing is
 *  lost by that: the primer is an aggregate of reads an agent can make one at a time, and every section here names
 *  the resource that answers it in full — eliding one costs a round-trip, never information.
 *
 *  Returns undefined when the URI is not the primer. */
/**
 * The space's plan, in one line an agent reads before it plans work: what the plan is called and, by the plan that
 * includes them, what it does not include — so an agent does not build a custom domain or a function the space cannot
 * ship, and tells the person which plan would. Capability names, not prose: the refusal carries the words.
 */
const planOf = ({ tierLabel, capabilities, journeysPerSpace, serverRunsPerMonth }: TSpaceEntitlements) => {
  const notIncluded: Record<string, string[]> = {};
  for (const [name, { included, requires }] of Object.entries(capabilities)) {
    if (!included && requires) {
      (notIncluded[requires] ??= []).push(name);
    }
  }

  return {
    name: tierLabel,
    ...(Object.keys(notIncluded).length > 0 ? { notIncluded } : {}),
    // What it keeps of the space's tests: a journey added past the first is refused — say so, never remove one.
    ...(journeysPerSpace === null ? {} : { journeysPerSpace }),
    ...(serverRunsPerMonth === null ? {} : { journeysPlayedOnTheServerAMonth: serverRunsPerMonth })
  };
};

/**
 * The space's open branches, of `main`, each a `branch` a call may name: those a review holds are read only until it
 * is decided. A branch not listed is refused — never read as the draft.
 */
const branchesOf = (branches: OpenBranch[]) =>
  branches.map(({ name, underReview }) => (underReview ? { name, underReview } : { name }));

/** How many of each kind the primer names; past it, how many more — `plitzi_test` lists them whole. */
const TESTS_NAMED = 40;

/**
 * The space's own tests, by id and title: what a change must leave passing before a snapshot — an element check names
 * its element, a journey the page it starts on. Whole, and how they stand, from `plitzi_test { action: 'list' }`.
 */
const testsOf = (schema: Space['schema']) => {
  const checks = schema.tests?.unit ?? [];
  const journeys = schema.tests?.e2e ?? [];
  if (checks.length + journeys.length === 0) {
    return undefined;
  }

  const past = (kind: string, count: number) => (count > TESTS_NAMED ? { [`more${kind}`]: count - TESTS_NAMED } : {});

  return {
    elementChecks: checks.slice(0, TESTS_NAMED).map(({ id, title, element }) => ({ id, title, element })),
    journeys: journeys.slice(0, TESTS_NAMED).map(({ id, title, page }) => ({ id, title, page })),
    ...past('ElementChecks', checks.length),
    ...past('Journeys', journeys.length),
    read: "plitzi_test { action: 'list' }"
  };
};

export const readPrimerResource = (space: Space, env: Env, uri: string): ResourceEnvelope<unknown> | undefined => {
  if (uri !== primerUri(env)) {
    return undefined;
  }

  const interactionCatalog = buildInteractionCatalog(space.schema);
  const tests = testsOf(space.schema);
  const dataSourceCatalog = buildDataSourceCatalog(space.schema);

  const { bundle, elided } = fit(
    [
      // The map of the space: which pages exist, which shells they render inside, how they are filed. An agent
      // that has not read this cannot pick a target for anything it does next.
      { key: 'pages', value: pageSummariesToAI(space.schema), read: pagesUri(env) },
      // The shells those pages render inside. In the cold-start bundle because a space's header and sidebar are in
      // one, and an agent that has only seen the page list has not seen them at all.
      { key: 'layouts', value: layoutSummariesToAI(space.schema), read: layoutsUri(env) },
      // The space's reusable subtrees: what each takes and how many places render it — so an agent places one
      // rather than writing the same card again.
      { key: 'components', value: componentSummariesToAI(space.schema), read: componentsUri(env) },
      { key: 'folders', value: foldersToAI(space.schema), read: foldersUri(env) },
      // The vocabulary every write is spelled in. Bounded by the number of element TYPES rather than by the size
      // of the schema, so it is near its ceiling already on a modest space and rarely the section that grows.
      { key: 'types', value: buildTypeRegistry(space.schema, space.catalog), read: typesUri },
      { key: 'schemaVariables', value: schemaVariablesToAI(space.schema, false), read: schemaVarsUri(env) },
      // Names only: what an element's `flag` and a template's `flags.<name>` may say. The rules are a read away.
      { key: 'flags', value: Object.keys(space.schema.flags ?? {}), read: flagsUri(env) },
      { key: 'styleVariables', value: styleVariablesToAI(space.style), read: styleVarsUri(env) },
      // A handful of entries, and the one section that reports a MISTAKE: a family named by the CSS that nothing
      // declares renders in a fallback silently, and an agent about to write typography should know before it adds
      // another one.
      { key: 'fonts', value: fontsToAI(space.style), read: fontsUri(env) },
      // Names only: what a class's `animation-name` may play. The frames are a read away.
      { key: 'keyframes', value: Object.keys(space.style.keyframes ?? {}), read: keyframesUri(env) },
      { key: 'settings', value: settingsToAI(space.schema), read: settingsUri(env) },
      { key: 'definitions', value: definitionRefs(space.style), read: defsUri(env) },
      // The two catalogs an agent consults once it has something specific to wire, rather than to orient itself.
      // Last on purpose: they are the sections a space reads least up front. Both embed the constant built-in
      // callbacks/transformers an agent needs to WRITE flows and bindings — vocabulary no schema can grow — so the
      // budget measures only what the space observed in them, and a space with no flows cannot evict their own. The
      // section value stays the full catalog: the pointer, when elided, still resolves to the same projection.
      {
        key: 'interactions',
        value: interactionCatalog,
        measured: { actions: interactionCatalog.actions, flowCount: interactionCatalog.flowCount },
        read: interactionsUri(env)
      },
      {
        key: 'dataSources',
        value: dataSourceCatalog,
        measured: { sources: dataSourceCatalog.sources, targets: dataSourceCatalog.targets },
        read: dataSourcesUri(env)
      },
      // Summaries only (endpoint/operator NAMES, no manifests): enough to know a space reads a CMS and to wire an
      // element to it, while a manifest stays one read away at plitzi://connectors/{env}/{ref}.
      { key: 'connectors', value: connectorSummaries(space).connectors, read: connectorsUri(env) }
    ],
    SPACE_BUDGET
  );

  return envelope({
    guide: guideQuickstart,
    // Which build answers — what a run's report names when it says what it worked against.
    server: { name: 'plitzi-mcp', version: mcpVersion() },
    // Where this primer was read, and where else the agent may work: every call names its environment again.
    ...env,
    ...(space.branches ? { branches: branchesOf(space.branches) } : {}),
    ...(space.entitlements ? { plan: planOf(space.entitlements) } : {}),
    ...(tests ? { tests } : {}),
    cssProperties,
    cssShorthands,
    ...bundle,
    ...(elided.length > 0
      ? {
          elided: {
            sections: elided,
            note: 'This space is too large to summarise in one read. Each section above carries the resource URI that serves it whole; read only the ones the task needs.'
          }
        }
      : {})
  });
};
