import type { Env } from '../types';

// Single source of truth for every plitzi:// resource URI: the builders below, the family list the canonical/alias
// logic reads, and the small `afterPrefix` parser the resolvers use. Nothing else in the module hand-writes a
// plitzi:// string — a scheme change lands here and nowhere else.

// --- Space-independent resources (no env, public) ---
export const guideUri = 'plitzi://guide';
export const typesUri = 'plitzi://types';
export const cssPropertiesUri = 'plitzi://css-properties';

// --- Cold-start bundle ---
export const primerUri = (env: Env): string => `plitzi://primer/${env}`;
export const changesUri = (env: Env): string => `plitzi://changes/${env}`;

// --- Element schema ---
export const pagesUri = (env: Env): string => `plitzi://schema/${env}/pages`;
export const pageUri = (env: Env, ref: string): string => `plitzi://schema/${env}/pages/${ref}`;

/** The shared layout shells. One of them is read as a page is — `pages/{ref}` resolves either root. */
export const layoutsUri = (env: Env): string => `plitzi://schema/${env}/layouts`;
export const elementUri = (env: Env, ref: string): string => `plitzi://schema/${env}/elements/${ref}`;
/** The components. One of them is read as a page is — `pages/{ref}` resolves it — and edited with `pageRef: <ref>`. */
export const componentsUri = (env: Env): string => `plitzi://schema/${env}/components`;
export const schemaVarsUri = (env: Env): string => `plitzi://schema-variables/${env}`;
export const settingsUri = (env: Env): string => `plitzi://settings/${env}`;
export const flagsUri = (env: Env): string => `plitzi://flags/${env}`;
export const interactionsUri = (env: Env): string => `plitzi://interactions/${env}`;
export const dataSourcesUri = (env: Env): string => `plitzi://data-sources/${env}`;

// --- Connectors (a store of their own: one row per connector, not part of either schema) ---
/** Worked manifests + the template vocabulary. Space-independent, hence no env — and a distinct root, so a
 *  connector that happened to be named "presets" could never shadow it. */
export const connectorPresetsUri = 'plitzi://connector-presets';
export const connectorsUri = (env: Env): string => `plitzi://connectors/${env}`;
export const connectorUri = (env: Env, ref: string): string => `plitzi://connectors/${env}/${ref}`;
export const actionsUri = (env: Env): string => `plitzi://actions/${env}`;
export const actionUri = (env: Env, ref: string): string => `plitzi://actions/${env}/${ref}`;
/** The step vocabulary. Under the actions root because that is where an author looks for it, and resolved before
 *  the `{ref}` shape so an action can never be named `tasks`. */
export const actionTasksUri = (env: Env): string => `plitzi://actions/${env}/tasks`;

// --- The space's map: its pages, what they run, what runs alone and what it reaches (`spaceMapOf`) ---
export const mapUri = (env: Env): string => `plitzi://map/${env}`;
/** One card's chain: `page:<id>`, `action:<identifier>`, `resource:<id>` — or the bare id, when it names one alone. */
export const mapItemUri = (env: Env, ref: string): string => `plitzi://map/${env}/${ref}`;

// --- What the space's documents would render wrong, and its shorter ways: the builder's Space check (`spaceIssues`) ---
export const issuesUri = (env: Env): string => `plitzi://issues/${env}`;

// --- Functions (the space's own server code: its source files, one draft per space) ---
export const functionsUri = (env: Env): string => `plitzi://functions/${env}`;
export const functionFileUri = (env: Env, path: string): string => `plitzi://functions/${env}/${path}`;

// --- Data (the space's own JSON, read by its server providers: one draft per space) ---
export const dataUri = (env: Env): string => `plitzi://data/${env}`;
export const dataFileUri = (env: Env, path: string): string => `plitzi://data/${env}/${path}`;

// --- Folders ---
export const foldersUri = (env: Env): string => `plitzi://folders/${env}`;
export const folderUri = (env: Env, ref: string): string => `plitzi://folders/${env}/${ref}`;

// --- Style ---
export const defsUri = (env: Env): string => `plitzi://definitions/${env}`;
export const defUri = (env: Env, ref: string): string => `plitzi://definitions/${env}/${ref}`;
export const globalsUri = (env: Env): string => `plitzi://global-styles/${env}`;
export const globalUri = (env: Env, componentType: string): string => `plitzi://global-styles/${env}/${componentType}`;
export const idsUri = (env: Env): string => `plitzi://id-styles/${env}`;
export const idUri = (env: Env, targetId: string): string => `plitzi://id-styles/${env}/${targetId}`;
export const fontsUri = (env: Env): string => `plitzi://fonts/${env}`;
export const fontUri = (env: Env, family: string): string => `plitzi://fonts/${env}/${family}`;
export const styleVarsUri = (env: Env): string => `plitzi://style-variables/${env}`;
export const styleVarUri = (env: Env, category: string): string => `plitzi://style-variables/${env}/${category}`;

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
  pageUri(env, '{ref}'),
  elementUri(env, '{ref}'),
  defUri(env, '{ref}'),
  globalUri(env, '{componentType}'),
  idUri(env, '{targetId}'),
  styleVarUri(env, '{category}'),
  folderUri(env, '{ref}'),
  connectorUri(env, '{ref}')
];

/** The remainder of `uri` after `prefix`, or undefined when it does not start with it — so a resolver matches a
 *  family and extracts its ref in one step, without repeating the prefix string for both the startsWith and slice. */
export const afterPrefix = (uri: string, prefix: string): string | undefined =>
  uri.startsWith(prefix) ? uri.slice(prefix.length) : undefined;
