import type { Env } from '../types';

/**
 * Where a URI says its documents are: the environment — `main` — and a branch of it under it, `main/branches/<name>`:
 * the two said apart, as the call names them.
 */
export const placeSegment = ({ environment, branch }: Env): string =>
  branch === undefined ? environment : `${environment}/branches/${branch}`;

// Single source of truth for every plitzi:// resource URI: the builders below, the family list the canonical/alias
// logic reads, and the small `afterPrefix` parser the resolvers use. Nothing else in the module hand-writes a
// plitzi:// string — a scheme change lands here and nowhere else.

// --- Space-independent resources (no env, public) ---
export const guideUri = 'plitzi://guide';
/** One section of the guide, by its topic. */
export const guideTopicUri = (topic: string): string => `${guideUri}/${topic}`;
export const typesUri = 'plitzi://types';
/** One element type of the registry, whole. */
export const typeUri = (type: string): string => `${typesUri}/${type}`;
/** What a name means when authoring, alone. */
export const explainUri = (name: string): string => `plitzi://explain/${name}`;
export const cssPropertiesUri = 'plitzi://css-properties';

// --- Cold-start bundle ---
export const primerUri = (env: Env): string => `plitzi://primer/${placeSegment(env)}`;
export const changesUri = (env: Env): string => `plitzi://changes/${placeSegment(env)}`;

// --- Element schema ---
export const pagesUri = (env: Env): string => `plitzi://schema/${placeSegment(env)}/pages`;
export const pageUri = (env: Env, ref: string): string => `plitzi://schema/${placeSegment(env)}/pages/${ref}`;

/** The shared layout shells. One of them is read as a page is — `pages/{ref}` resolves either root. */
export const layoutsUri = (env: Env): string => `plitzi://schema/${placeSegment(env)}/layouts`;
export const elementUri = (env: Env, ref: string): string => `plitzi://schema/${placeSegment(env)}/elements/${ref}`;
/** The components. One of them is read as a page is — `pages/{ref}` resolves it — and edited with `pageRef: <ref>`. */
export const componentsUri = (env: Env): string => `plitzi://schema/${placeSegment(env)}/components`;
export const schemaVarsUri = (env: Env): string => `plitzi://schema-variables/${placeSegment(env)}`;
export const settingsUri = (env: Env): string => `plitzi://settings/${placeSegment(env)}`;
export const flagsUri = (env: Env): string => `plitzi://flags/${placeSegment(env)}`;
export const interactionsUri = (env: Env): string => `plitzi://interactions/${placeSegment(env)}`;
export const dataSourcesUri = (env: Env): string => `plitzi://data-sources/${placeSegment(env)}`;

// --- Connectors (a store of their own: one row per connector, not part of either schema) ---
/** Worked manifests + the template vocabulary. Space-independent, hence no env — and a distinct root, so a
 *  connector that happened to be named "presets" could never shadow it. */
export const connectorPresetsUri = 'plitzi://connector-presets';
export const connectorsUri = (env: Env): string => `plitzi://connectors/${placeSegment(env)}`;
export const connectorUri = (env: Env, ref: string): string => `plitzi://connectors/${placeSegment(env)}/${ref}`;
export const actionsUri = (env: Env): string => `plitzi://actions/${placeSegment(env)}`;
export const actionUri = (env: Env, ref: string): string => `plitzi://actions/${placeSegment(env)}/${ref}`;
/** The step vocabulary. Under the actions root because that is where an author looks for it, and resolved before
 *  the `{ref}` shape so an action can never be named `tasks`. */
export const actionTasksUri = (env: Env): string => `plitzi://actions/${placeSegment(env)}/tasks`;

// --- The space's map: its pages, what they run, what runs alone and what it reaches (`spaceMapOf`) ---
export const mapUri = (env: Env): string => `plitzi://map/${placeSegment(env)}`;
/** One card's chain: `page:<id>`, `action:<identifier>`, `resource:<id>` — or the bare id, when it names one alone. */
export const mapItemUri = (env: Env, ref: string): string => `plitzi://map/${placeSegment(env)}/${ref}`;

// --- What the space's documents would render wrong, and its shorter ways: the builder's Space check (`spaceIssues`) ---
export const issuesUri = (env: Env): string => `plitzi://issues/${placeSegment(env)}`;

// --- Functions (the space's own server code: its source files, one draft per space) ---
export const functionsUri = (env: Env): string => `plitzi://functions/${placeSegment(env)}`;
export const functionFileUri = (env: Env, path: string): string => `plitzi://functions/${placeSegment(env)}/${path}`;

// --- Data (the space's own JSON, read by its server providers: one draft per space) ---
export const dataUri = (env: Env): string => `plitzi://data/${placeSegment(env)}`;
export const dataFileUri = (env: Env, path: string): string => `plitzi://data/${placeSegment(env)}/${path}`;

// --- What the space tells the agents that work on it: its notes, its skills. One copy, whatever the place ---
export const instructionsUri = 'plitzi://instructions';
export const instructionFileUri = (path: string): string => `plitzi://instructions/${path}`;

// --- Folders ---
export const foldersUri = (env: Env): string => `plitzi://folders/${placeSegment(env)}`;
export const folderUri = (env: Env, ref: string): string => `plitzi://folders/${placeSegment(env)}/${ref}`;

// --- Style ---
export const defsUri = (env: Env): string => `plitzi://definitions/${placeSegment(env)}`;
export const defUri = (env: Env, ref: string): string => `plitzi://definitions/${placeSegment(env)}/${ref}`;
export const globalsUri = (env: Env): string => `plitzi://global-styles/${placeSegment(env)}`;
export const globalUri = (env: Env, componentType: string): string =>
  `plitzi://global-styles/${placeSegment(env)}/${componentType}`;
export const idsUri = (env: Env): string => `plitzi://id-styles/${placeSegment(env)}`;
export const idUri = (env: Env, targetId: string): string => `plitzi://id-styles/${placeSegment(env)}/${targetId}`;
export const fontsUri = (env: Env): string => `plitzi://fonts/${placeSegment(env)}`;
export const fontUri = (env: Env, family: string): string => `plitzi://fonts/${placeSegment(env)}/${family}`;
export const keyframesUri = (env: Env): string => `plitzi://keyframes/${placeSegment(env)}`;
export const styleVarsUri = (env: Env): string => `plitzi://style-variables/${placeSegment(env)}`;
export const styleVarUri = (env: Env, category: string): string =>
  `plitzi://style-variables/${placeSegment(env)}/${category}`;

// The style / schema-variable / folder families also answer under a plitzi://schema/{env}/… alias;
// the canonical resolver folds those back to these roots.
export const aliasedRoots = [
  'definitions',
  'global-styles',
  'id-styles',
  'style-variables',
  'schema-variables',
  'folders'
];

// Every templated item URI (a ref-bearing shape), so a resolver can tell a well-formed-but-unresolved URI from a
// malformed one. Built from the same builders, with the template placeholder passed as the ref.
export const itemTemplates = (env: Env): string[] => [
  typeUri('{type}'),
  guideTopicUri('{topic}'),
  explainUri('{name}'),
  instructionFileUri('{path}'),
  pageUri(env, '{ref}'),
  elementUri(env, '{ref}'),
  defUri(env, '{ref}'),
  globalUri(env, '{componentType}'),
  idUri(env, '{targetId}'),
  styleVarUri(env, '{category}'),
  folderUri(env, '{ref}'),
  connectorUri(env, '{ref}'),
  actionUri(env, '{ref}'),
  functionFileUri(env, '{path}'),
  dataFileUri(env, '{path}')
];

/** The remainder of `uri` after `prefix`, or undefined when it does not start with it — so a resolver matches a
 *  family and extracts its ref in one step, without repeating the prefix string for both the startsWith and slice. */
export const afterPrefix = (uri: string, prefix: string): string | undefined =>
  uri.startsWith(prefix) ? uri.slice(prefix.length) : undefined;
