import type { ActionDocument, ActionTriggerType, Element, Schema } from '@plitzi/sdk-shared';

/** What `spaceMapOf` reads: the space's document and its server actions, as the builder and the API hold them. */
export type SpaceMapInput = {
  schema: Pick<Schema, 'flat' | 'pages' | 'pageFolders' | 'components'> & {
    settings?: Pick<Schema['settings'], 'tenants'>;
  };
  actions: readonly { identifier: string; name: string; document: ActionDocument }[];
};

/** Where a reference sits when it is not on the page itself: a layout the page renders in, a component placed on it. */
export type SpaceMapThrough = { kind: 'layout' | 'component'; id: string; label: string };

/** A page that runs a server action: a flow's step (`runServerAction`), or a server provider's data (`apiContainer`). */
export type SpaceMapCall = {
  page: Element['id'];
  action: string;
  via: 'flow' | 'data';
  /** The element the flow or the provider is on. */
  elementId: Element['id'];
  /** What starts the flow — `onSubmit`, `onClick`, `onPageLoad` — as its trigger is named, and as it reads. */
  event?: { action: string; title: string };
  through?: SpaceMapThrough;
};

/** A way from one page to another: a link, a flow's `navigate`, or where a page sends somebody it refuses. */
export type SpaceMapLink = {
  from: Element['id'];
  to: Element['id'];
  via: 'link' | 'navigate' | 'redirect';
  elementId?: Element['id'];
  through?: SpaceMapThrough;
};

/** One way into an action, as its trigger says it. */
export type SpaceMapTrigger = {
  type: ActionTriggerType;
  enabled: boolean;
  /** Who may start it: `public`, `session` or `role` — a schedule has no caller. */
  access?: string;
  /** A schedule's five fields, UTC unless `timezone` says. */
  cron?: string;
  timezone?: string;
  /** A webhook whose sender is checked by a signature. */
  signed?: boolean;
  /** A custom trigger's mounted name. */
  name?: string;
};

/**
 * How an action is mostly started, which is where the map files it: by the pages (a call), for their data (a server
 * provider), on a clock, by a sender outside (a webhook), by the platform (a tenant hook, a run started later), by the
 * deployment (`custom`) — or by nothing at all.
 */
export type SpaceMapOrigin = 'pages' | 'data' | 'schedule' | 'webhook' | 'hook' | 'custom' | 'unused';

export type SpaceMapAction = {
  id: string;
  name: string;
  description?: string;
  origin: SpaceMapOrigin;
  triggers: SpaceMapTrigger[];
  /** The tenant events the space hands to it (`settings.tenants.hooks`): `suspended`, `reported`… */
  hooks: string[];
  /** The pages that run it, each once. */
  calledBy: Element['id'][];
};

/** What an action reaches past its own steps: its kept data, its settings, an outside service, the space's own code. */
export type SpaceMapResourceKind =
  'kv' | 'settings' | 'database' | 'connector' | 'email' | 'http' | 'realtime' | 'tenants' | 'accounts' | 'code';

export type SpaceMapResource = {
  /** `kv`, `http:api.stripe.com`, `database:orders-db`, `code:turnero`… */
  id: string;
  kind: SpaceMapResourceKind;
  label: string;
  /** What names it, where something does: the credentials, the topics, the hosts it is reached through. */
  details: string[];
};

/** An action reaching a resource: the tasks it runs on it, and whether any of them writes. */
export type SpaceMapUse = { action: string; resource: string; tasks: string[]; writes: boolean };

/** A reference to something the space does not have: an action no document is, a page no route is. */
export type SpaceMapMissing = {
  kind: 'action' | 'page';
  /** What was named — an action's id, a page's id or path. */
  name: string;
  /** The page (or the action) the reference is in. */
  from: string;
  elementId?: Element['id'];
};

/**
 * The space as a map: its pages and their ways to each other, the server actions each one runs, how every action is
 * started, and what each one reaches — read off the document and the actions alone, never off a run.
 */
export type SpaceMap = {
  actions: SpaceMapAction[];
  calls: SpaceMapCall[];
  links: SpaceMapLink[];
  resources: SpaceMapResource[];
  uses: SpaceMapUse[];
  missing: SpaceMapMissing[];
};
