import type { PagesSection } from '../AppDirectory/sites';
import type { SpaceMapAction, SpaceMapOrigin, SpaceMapResource } from '@plitzi/sdk-authoring';
import type { ElementFlagGate } from '@plitzi/sdk-shared';
import type { SitemapExclusion } from '@plitzi/sdk-shared/navigation';

/**
 * Who may open a page, as the page's `accessLevel` decides it: unset is anyone, `public` is only somebody signed out,
 * `authenticated` only somebody signed in.
 */
export type AccessLevel = 'everyone' | 'guests' | 'signedIn';

export type SitemapPage = {
  type: 'page';
  id: string;
  title: string;
  path: string;
  access: AccessLevel;
  isDefault: boolean;
  /** The layout it renders inside, by name. */
  layout?: string;
  /** The feature flag it exists under. */
  flag?: ElementFlagGate;
  /** Where somebody it refuses is sent, by page name. */
  redirectTo?: string;
  /** Why the site's `/sitemap.xml` leaves it out — the server's own reason (`sitemapExclusion`) — or nothing: it lists it. */
  notInSitemap?: SitemapExclusion;
};

export type SitemapFolder = {
  type: 'folder';
  id: string;
  title: string;
  path: string;
  children: SitemapEntry[];
  /**
   * A site of a space that serves tenants, drawn as a folder over what is of it — what is dropped on it becomes of
   * that site. No folder of the space: it is neither renamed nor removed.
   */
  site?: PagesSection;
};

/** A page or a folder of the site, as the sitemap draws it. */
export type SitemapEntry = SitemapPage | SitemapFolder;

/** One look per access level, for the cards and the legend alike. */
export const ACCESS_LEVELS: Record<AccessLevel, { label: string; icon: string; accent: string; badge: string }> = {
  everyone: {
    label: 'Everyone',
    icon: 'fa-solid fa-globe',
    accent: 'bg-emerald-500',
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
  },
  guests: {
    label: 'Guests only',
    icon: 'fa-solid fa-user-slash',
    accent: 'bg-amber-500',
    badge:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
  },
  signedIn: {
    label: 'Signed in',
    icon: 'fa-solid fa-shield-halved',
    accent: 'bg-primary-500',
    badge:
      'border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-400/30 dark:bg-primary-400/10 dark:text-primary-200'
  }
};

/**
 * A frame of the map that is not one of a tenants' space's sites: the space's pages (`site`), a way actions start (an
 * origin: `pages`, `schedule`…), or what the actions reach.
 */
export type MapGroupKind = 'site' | SpaceMapOrigin | 'reach';

export type MapGroup = {
  type: 'group';
  /** `group:<kind>`. */
  id: string;
  kind: MapGroupKind;
  title: string;
  says: string;
  icon: string;
  children: MapEntry[];
};

/** One of the space's server actions, as the map draws it. */
export type MapActionEntry = {
  type: 'action';
  /** `action:<identifier>`: an action may share its identifier with a page. */
  id: string;
  action: SpaceMapAction;
  /** What it reaches, by the resources' labels. */
  reaches: string[];
  writes: boolean;
};

/** Something the actions reach — kept data, settings, an outside host, the space's own code. */
export type MapResourceEntry = {
  type: 'resource';
  /** `resource:<id>`. */
  id: string;
  resource: SpaceMapResource;
  usedBy: number;
  writtenBy: number;
};

/** Anything the map draws: the site's pages and folders, its action and resource cards, and the frames around them. */
export type MapEntry = SitemapEntry | MapGroup | MapActionEntry | MapResourceEntry;

/**
 * What the map can show beside the pages, each switched on and off from its legend: the actions the pages run, the
 * actions that run on their own, the ways between pages, and what the actions reach.
 */
export type MapLayer = 'actions' | 'ownRuns' | 'navigation' | 'reach';

/** Each kind of arrow the map draws, each shown or hidden from its legend. */
export type MapArrow = 'runs' | 'data' | 'leads' | 'redirect' | 'reads' | 'writes';

export const MAP_ARROWS: { id: MapArrow; label: string; tone: string; dashed?: boolean }[] = [
  { id: 'runs', label: 'Runs, from a flow', tone: 'bg-primary-500 dark:bg-primary-400' },
  { id: 'data', label: 'Reads its data from', tone: 'bg-sky-500 dark:bg-sky-400' },
  { id: 'leads', label: 'Leads to', tone: 'bg-zinc-400 dark:bg-zinc-500' },
  { id: 'redirect', label: 'Sends signed-out visitors to', tone: 'border-zinc-400 dark:border-zinc-500', dashed: true },
  { id: 'reads', label: 'Reads from', tone: 'bg-emerald-500 dark:bg-emerald-400' },
  { id: 'writes', label: 'Writes to, or sends through', tone: 'bg-amber-500 dark:bg-amber-400' }
];

export const MAP_LAYERS: { id: MapLayer; label: string; says: string }[] = [
  {
    id: 'actions',
    label: 'Actions that pages run',
    says: 'From the page to an action it runs, or to the action a server provider reads'
  },
  {
    id: 'ownRuns',
    label: 'Actions that run on their own',
    says: 'On a schedule, from a webhook, on a tenant event, or never'
  },
  { id: 'navigation', label: 'Links between pages', says: 'A link, a Navigate step or a redirect' },
  { id: 'reach', label: 'What actions use', says: 'Kept data, settings, email, outside services, the space’s code' }
];
