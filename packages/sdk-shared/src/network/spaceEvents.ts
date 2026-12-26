import { z } from 'zod';

import { isSpaceActivityKind } from '../activity/guard';
import { isSchemaFlag } from '../flags/schemaFlag';
import { isRecord } from '../helpers/isRecord';
import { isTestsStanding } from '../spaceTests/read';
import { DISPLAY_MODES } from '../style/displayModes';
import { STYLE_PSEUDOS } from '../style/stylePseudos';
import { STYLE_STATES } from '../style/styleStates';
import { isStyleVariableValue, StyleVariableCategory } from '../types/StyleTypes';

import type { SpaceActivityKind } from '../activity/types';
import type { CommentThread } from '../comments/types';
import type { VersionReview } from '../reviews';
import type { SchemaSettingValue } from '../schema/schemaSettings';
import type { Sketch, SketchPage } from '../sketch/types';
import type { TestsStanding } from '../spaceTests/types';
import type {
  DropPosition,
  Element,
  PageFolder,
  SchemaFlag,
  SchemaRaw,
  SchemaVariable,
  SpaceComponent,
  SpaceComponentDeclaration,
  SpaceFont,
  SpaceTests,
  Style,
  StyleCategory,
  StyleItem,
  StyleVariableValue
} from '../types';

/**
 * The contract of the space live channel, in one place: the event names, the payload each one carries, and the
 * check that a payload really is what it claims. Both ends read it from here — the server names the event it
 * publishes, the builder names the event it handles — so the two cannot drift the way two parallel lists did.
 *
 * Deliberately a leaf module: it pulls zod and plain types, never the GraphQL documents, so a server importing the
 * vocabulary does not drag Apollo into its process.
 *
 * The heavy leaves (an element, a schema, a style variable) are NOT re-described here: they already have types, and
 * a second copy of them would be one more thing to drift. They are checked structurally — enough to catch a payload
 * of the wrong shape, which is the failure that actually happens — and keep their real type through `z.custom`.
 */
const element = z.custom<Element>(value => isRecord(value) && typeof value.id === 'string', {
  message: 'expected an element with an id'
});

const elements = z.array(element);

/** What a space keeps beside its documents, a panel of the builder each: what `SPACE_AREA_UPDATED` names. */
export const SPACE_AREAS = [
  'actions',
  'connectors',
  'credentials',
  'data',
  'domains',
  'functions',
  'resources',
  'runtime',
  'skills',
  'storage'
] as const;

export type SpaceArea = (typeof SPACE_AREAS)[number];

// `flat` as a list is the wire shape of a schema; the conversion both ways is `schema/wire`, beside no validator, so
// a server can read a schema off GraphQL without loading this contract.
export { elementFromWire, schemaFromWire, schemaToWire } from '../schema/wire';

const spaceComponent = z.custom<SpaceComponent>(
  value => isRecord(value) && typeof value.id === 'string' && isRecord(value.flat),
  { message: 'expected a component with an id and a flat' }
);

const schemaRaw = z.custom<SchemaRaw>(value => isRecord(value) && Array.isArray(value.flat), {
  message: 'expected a schema whose `flat` is a list of elements'
});

const pageFolder = z.custom<PageFolder>(value => isRecord(value) && typeof value.id === 'string', {
  message: 'expected a page folder with an id'
});

const schemaVariable = z.custom<SchemaVariable>(value => isRecord(value) && typeof value.name === 'string', {
  message: 'expected a variable with a name'
});

const schemaFlag = z.custom<SchemaFlag>(isSchemaFlag, { message: 'expected a flag with a value and its rules' });

// A class's attributes whole, or — with a `path` — the value set there: `"3px"`, as text or a number.
const styleAttributes = z.custom<StyleItem['attributes']>(
  value => isRecord(value) || typeof value === 'string' || typeof value === 'number',
  { message: 'expected a style attributes object, or the value set at the path' }
);

/** A keyframes rule's frames by offset, each its CSS — `SpaceKeyframes`' values. */
const keyframesFrames = z.record(z.string(), z.record(z.string(), z.union([z.string(), z.number()])));

const spaceFont = z.custom<SpaceFont>(
  value => isRecord(value) && typeof value.family === 'string' && typeof value.source === 'string',
  { message: 'expected a font with a family and a source' }
);

// Text, or text per scheme (`StyleVariableValue`): a number is no CSS value — `"8px"`, never 8.
const styleVariableValue = z.custom<StyleVariableValue>(isStyleVariableValue, {
  message: 'expected a style variable value: text, or text per scheme'
});

const displayMode = z.enum(DISPLAY_MODES);
const dropPosition = z.custom<DropPosition>(value => typeof value === 'string', {
  message: 'expected a drop position'
});
const styleCategory = z.custom<StyleCategory>(value => typeof value === 'string', {
  message: 'expected a style category'
});
const tagType = z.enum(['class', 'element', 'id']);
const styleState = z.enum(STYLE_STATES);
const variableCategory = z.enum(StyleVariableCategory);

const selectorParams = z.object({
  componentType: z.string().optional(),
  styleSelector: z.string().optional(),
  styleState: styleState.optional(),
  styleVariant: z.string().optional(),
  styleAncestor: z.string().optional(),
  stylePseudo: z.enum(STYLE_PSEUDOS).optional(),
  styleCondition: z.string().optional()
});

/** Updating a selector always names the one being updated; creating one does not have it yet. */
const selectorUpdateParams = selectorParams.extend({ styleSelector: z.string() });

const variablePayload = z.object({ variable: schemaVariable });
const selectorVariablePayload = z.object({
  displayMode,
  selector: z.string(),
  category: variableCategory,
  name: z.string(),
  value: styleVariableValue
});
const removeSelectorVariablePayload = z.object({
  displayMode,
  selector: z.string(),
  category: variableCategory,
  name: z.string()
});
const stylePayload = z.object({ category: variableCategory, name: z.string(), value: styleVariableValue });

/** A plugin as a space lists it: the type it registers, where its code is, and how the space configured it. */
const plugin = z.object({
  type: z.string(),
  resource: z.string(),
  settings: z.custom<Record<string, unknown>>(isRecord, { message: 'expected a plugin settings object' })
});

export const spaceEventSchemas = {
  // `by`: the collaborator who made it, when it is one the builders show at work — an agent over the MCP — so a builder
  // can play the change on its canvas as it arrives (its cursor over each element it added or changed).
  SPACE_UPDATED: z.object({ schema: schemaRaw, by: z.object({ instanceId: z.string() }).optional() }),
  // Not a whole Style: a style edit publishes the parts a live builder has to re-apply, plus the compiled cache,
  // and leaves mode/theme untouched.
  STYLE_UPDATED: z.object({
    platform: z.custom<Style['platform']>(isRecord),
    variables: z.custom<Style['variables']>(isRecord),
    // An agent's batch may have changed them, and they are compiled into the cache beside it.
    keyframes: z.record(z.string(), keyframesFrames).optional(),
    fonts: z.custom<Style['fonts']>(Array.isArray).optional(),
    cache: z.string()
  }),

  /** `initialItems`: what the page holds as it is made, when it is a copy of another. */
  SPACE_ADD_PAGE: z.object({ page: element, initialItems: elements.optional() }),
  SPACE_UPDATE_PAGE: z.object({ page: element }),
  SPACE_SET_HOME_PAGE: z.object({ page: element }),
  SPACE_REMOVE_PAGE: z.object({ pageId: z.string() }),
  SPACE_ADD_PAGE_FOLDER: z.object({ pageFolder }),
  SPACE_UPDATE_PAGE_FOLDER: z.object({ pageFolder }),
  SPACE_REMOVE_PAGE_FOLDER: z.object({ pageFolderId: z.string() }),
  SPACE_ADD_VARIABLE: variablePayload,
  SPACE_UPDATE_VARIABLE: variablePayload,
  SPACE_REMOVE_VARIABLE: z.object({ name: z.string() }),
  SPACE_SET_FLAG: z.object({ name: z.string(), flag: schemaFlag }),
  SPACE_REMOVE_FLAG: z.object({ name: z.string() }),
  SPACE_ADD_ELEMENT: z.object({
    element,
    dropPosition,
    to: z.string(),
    initialItems: elements.optional(),
    variables: z.array(schemaVariable).optional()
  }),
  SPACE_UPDATE_ELEMENT: z.object({ element }),
  // A rename travels as the two names, not as the elements it moved: an id is what the whole document points at, so
  // repointing it touches the parent's `items`, every binding source and every interaction target that named it —
  // and re-running that pass on the receiver is both smaller on the wire and exactly what the writer did.
  SPACE_RENAME_ELEMENT: z.object({ elementId: z.string(), id: z.string() }),
  SPACE_UPDATE_ELEMENTS: z.object({ elements }),
  SPACE_REMOVE_ELEMENT: z.object({ elementId: z.string() }),
  SPACE_MOVE_ELEMENT: z.object({ from: z.string(), to: z.string(), elementId: z.string(), dropPosition }),
  SPACE_ADD_SNIPPET: z.object({
    element,
    style: z.custom<Style>(isRecord),
    to: z.string(),
    dropPosition,
    initialItems: elements.optional(),
    variables: z.array(schemaVariable).optional()
  }),
  /**
   * A plugin installed — or installed again at a new address, which is how a new version arrives: from the builder,
   * or from `plitzi plugin upload` with no builder open. An open builder loads it without a reload.
   */
  SPACE_ADD_PLUGIN: z.object({ plugin }),
  /** Its address or its settings changed. */
  SPACE_UPDATE_PLUGIN: z.object({ plugin }),
  SPACE_REMOVE_PLUGIN: z.object({ pluginType: z.string() }),
  /**
   * A setting set by its path — `''` for them all — to whatever a setting holds: a word, a switch, a list, a record
   * (the visitors' roles, the tenants' contract), or nothing, removed.
   */
  SPACE_UPDATE_SETTINGS: z.object({ path: z.string(), value: z.custom<SchemaSettingValue>(() => true) }),
  /** The space's tests saved whole: an open builder lists them as they are now. */
  SPACE_UPDATE_TESTS: z.object({ tests: z.custom<SpaceTests>(isRecord) }),
  /**
   * A journey the server plays on asking, as it plays: after each step, and once when it ends. Every builder
   * open on the space shows the run live; the run's own answer is still the report.
   */
  SPACE_TESTS_PLAYING: z.object({
    /** The run it belongs to: one answer of "Run on the server", or of an agent's `plitzi_test run`. */
    run: z.string(),
    test: z.string(),
    /** The journey's place in the run (from 0), and how many the run plays. */
    at: z.number().int().nonnegative(),
    of: z.number().int().positive(),
    /** Its steps played so far, of how many. */
    played: z.number().int().nonnegative(),
    steps: z.number().int().nonnegative(),
    /** Whether the last step played held — or, once it `ended`, whether the journey passed. */
    ok: z.boolean(),
    ended: z.boolean().optional(),
    /** The page after the step, as a data URL, when the run keeps pictures. */
    frame: z.string().optional()
  }),
  /**
   * How the space's tests stand against one content of it, by its print, as it changes: each journey ended, and what
   * they came to. What a publish, a merge and a version show live.
   */
  SPACE_TESTS_STANDING: z.object({
    print: z.string(),
    standing: z.custom<TestsStanding>(isTestsStanding, { message: 'expected how the tests stand' })
  }),

  STYLE_ADD_SELECTOR: z.object({
    displayMode,
    selector: z.string(),
    path: styleCategory.optional(),
    type: tagType,
    style: styleAttributes.optional(),
    params: selectorParams
  }),
  STYLE_UPDATE_SELECTOR: z.object({
    displayMode,
    selector: z.string(),
    path: styleCategory.optional(),
    style: styleAttributes.optional(),
    params: selectorUpdateParams
  }),
  // With no display mode the selector went whole: its rules at every width.
  STYLE_REMOVE_SELECTOR: z.object({ displayMode: displayMode.optional(), selector: z.string() }),
  STYLE_REMOVE_SELECTORS: z.object({ displayMode: displayMode.optional(), selectors: z.array(z.string()) }),
  STYLE_ADD_SELECTOR_VARIABLE: selectorVariablePayload,
  STYLE_UPDATE_SELECTOR_VARIABLE: selectorVariablePayload,
  STYLE_REMOVE_SELECTOR_VARIABLE: removeSelectorVariablePayload,
  STYLE_ADD_VARIABLE: stylePayload,
  STYLE_UPDATE_VARIABLE: stylePayload,
  STYLE_REMOVE_VARIABLE: z.object({ category: variableCategory, name: z.string() }),
  STYLE_UPDATE_SETTINGS: z.object({ path: z.string(), value: z.string() }),
  // A font is addressed by its family: it is what `font-family` names, so two of them would be one anyway.
  STYLE_ADD_FONT: z.object({ font: spaceFont }),
  STYLE_UPDATE_FONT: z.object({ family: z.string(), font: spaceFont }),
  STYLE_REMOVE_FONT: z.object({ family: z.string() }),
  // A keyframes is addressed by its name: what `animation-name` plays, set whole.
  STYLE_SET_KEYFRAMES: z.object({ name: z.string(), frames: keyframesFrames }),
  STYLE_REMOVE_KEYFRAMES: z.object({ name: z.string() }),

  // A component edit travels as the call that made it, as a rename does: re-applying it on the receiver is exactly
  // what the writer did, and moving a subtree into a component touches more of the document than it would name.
  SPACE_ADD_COMPONENT: z.object({
    component: spaceComponent,
    from: z.object({ elementId: z.string(), instanceId: z.string() }).optional()
  }),
  SPACE_UPDATE_COMPONENT: z.object({
    componentId: z.string(),
    declaration: z.custom<SpaceComponentDeclaration>(isRecord)
  }),
  SPACE_REMOVE_COMPONENT: z.object({ componentId: z.string() }),
  SPACE_DETACH_INSTANCE: z.object({ instanceId: z.string() }),

  // A thread of comments travels whole: one opened, replied to, its status set or a message edited — a builder
  // replaces what it holds by its id. One whose last message went is removed by its id.
  SPACE_COMMENT_UPDATED: z.object({
    thread: z.custom<CommentThread>(value => isRecord(value) && typeof value.id === 'string', {
      message: 'expected a comment thread with an id'
    })
  }),
  SPACE_COMMENT_REMOVED: z.object({ threadId: z.string() }),
  // A version review travels whole as well: asked, a verdict given, withdrawn.
  SPACE_REVIEW_UPDATED: z.object({
    review: z.custom<VersionReview>(value => isRecord(value) && typeof value.id === 'string', {
      message: 'expected a version review with an id'
    })
  }),
  /**
   * A branch gone: merged into the draft, or removed — told on the branch, whose open builders go back to the draft,
   * and on the draft, whose Branches panel lists it so. `by`: who did it, by name.
   */
  SPACE_BRANCH_CLOSED: z.object({
    name: z.string(),
    how: z.enum(['merged', 'removed']),
    by: z.string(),
    /** When it was made: another may have its name since. */
    createdAt: z.number()
  }),
  /** The draft taken back to a point of its history: what was made since is off everybody's canvas, and who did it. */
  SPACE_ROLLED_BACK: z.object({ by: z.string(), undone: z.number() }),
  /** A branch made, told on the draft: every builder open there lists it. `by`: who made it, by name. */
  /**
   * Something joined the space's activity — a change (of the draft, or a branch's: `environment` says where), a
   * publish, a branch's life, a review, a comment, an access — told to every builder open on the space, whatever it is
   * on (`SPACE_WIDE_EVENTS`): what its Activity and Branches panels read again, so nobody reloads to see it.
   */
  /**
   * A sketch written: the sketch as it is now, the pages the write changed, whole, and the ones it deleted —
   * a builder replaces what it holds of them. Sketches belong to the space, not to an environment. `by`: the
   * collaborator who wrote it, as `SPACE_UPDATED`'s — an agent over the MCP — so a builder plays the write as it arrives.
   */
  SPACE_SKETCH_UPDATED: z.object({
    sketch: z.custom<Sketch>(value => isRecord(value) && typeof value.id === 'string', {
      message: 'expected a sketch with an id'
    }),
    pages: z.array(
      z.custom<SketchPage>(value => isRecord(value) && typeof value.id === 'string', {
        message: 'expected a sketch page with an id'
      })
    ),
    deletedPages: z.array(z.string()),
    by: z.object({ instanceId: z.string() }).optional()
  }),
  /** A sketch deleted, with its pages and pictures. */
  SPACE_SKETCH_REMOVED: z.object({ sketchId: z.string() }),
  /**
   * Something the space keeps beside its documents was written — a data file, an action, a credential — by anyone, from
   * anywhere: a builder reads that area again, so nobody reloads to see it. Never what was written: who may not read
   * the area is told nothing of it. `by`: the collaborator who wrote it, when it is one the builders show.
   */
  SPACE_AREA_UPDATED: z.object({
    area: z.enum(SPACE_AREAS),
    by: z.object({ instanceId: z.string() }).optional()
  }),
  /** Where it happened: an environment and, apart, a branch of it. */
  SPACE_ACTIVITY_ADDED: z.object({
    kind: z.custom<SpaceActivityKind>(isSpaceActivityKind, { message: 'expected a kind of activity' }),
    environment: z.string(),
    branch: z.string().optional()
  })
} as const;

/** The events told to a space's every builder, whatever environment each is open on. */
export const SPACE_WIDE_EVENTS: readonly SpaceEventName[] = [
  'SPACE_ACTIVITY_ADDED',
  // Every branch is worked on with the one data, actions and keys the space has.
  'SPACE_AREA_UPDATED',
  // A sketch is the space's, not a branch's: every builder open on it sees it change.
  'SPACE_SKETCH_UPDATED',
  'SPACE_SKETCH_REMOVED',
  // A version and a joined branch are looked at from any place of the space.
  'SPACE_TESTS_STANDING'
];

export type SpaceEventName = keyof typeof spaceEventSchemas;

/** The payload each event carries, inferred from its schema so there is no second definition to keep in step. */
export type SpaceEventMap = { [K in SpaceEventName]: z.infer<(typeof spaceEventSchemas)[K]> };

/** The event names as values, for the publisher — the same list as the schemas, never a copy of it. */
export const SpaceEvents = Object.fromEntries(Object.keys(spaceEventSchemas).map(event => [event, event])) as {
  [K in SpaceEventName]: K;
};

export type SpaceEventIssue = { path: string; message: string };

export type SpaceEventValidation<T extends SpaceEventName> =
  { ok: true; data: SpaceEventMap[T] } | { ok: false; issues: SpaceEventIssue[] };

/**
 * Checks a payload against the event it claims to be. The wire is JSON, so nothing above this line proves what
 * arrived: the compiler agrees with both ends only for the build they were compiled in, and a session talking to a
 * server of another version is exactly where it stops being true.
 */
export const validateSpaceEvent = <T extends SpaceEventName>(event: T, data: unknown): SpaceEventValidation<T> => {
  // Indexing a record of differently-shaped schemas by a generic key gives their union, which TypeScript cannot
  // relate back to `SpaceEventMap[T]` — the two are the same thing by construction, but only the map says so.
  const schema = spaceEventSchemas[event] as unknown as z.ZodType<SpaceEventMap[T]> | undefined;
  if (!schema) {
    return { ok: false, issues: [{ path: '', message: `Unknown space event "${event}"` }] };
  }

  const result = schema.safeParse(data);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  return {
    ok: false,
    issues: result.error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message }))
  };
};

export default SpaceEvents;
