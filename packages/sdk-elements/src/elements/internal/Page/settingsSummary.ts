import { DEFAULT_ELEMENT_TIMEOUT_MS } from '@plitzi/sdk-shared/schema';

import type { DocumentScroll } from './declaration';
import type { PageType, UnavailableScenario } from '@plitzi/sdk-shared/navigation';
import type { OgType } from '@plitzi/sdk-shared/schema';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/**
 * What each section of a page's settings says on its header, and the one line of help under its fields — of the state
 * it is in, never of every state it could be in: a page's form wrote a notice under each field, and grew longer than
 * the panel showed.
 */

export type AccessSettings = {
  accessLevel: 'public' | 'authenticated' | '';
  permissions: string[];
  unauthorizedBehaviour: '' | 'redirect' | 'notFound';
  /** The page a refused visitor is sent to, by name, when one is chosen. */
  redirectName: string;
};

/** Who a page is for, and what anybody else gets: `Signed-in visitors · 404 to others`. */
export const accessSummary = ({
  accessLevel,
  permissions,
  unauthorizedBehaviour,
  redirectName
}: AccessSettings): string => {
  const who =
    permissions.length > 0
      ? `Needs ${permissions.join(', ')}`
      : accessLevel === 'authenticated'
        ? 'Signed-in visitors'
        : accessLevel === 'public'
          ? 'Signed-out visitors only'
          : 'Anyone';
  if (who === 'Anyone') {
    return who;
  }

  const others =
    unauthorizedBehaviour === 'notFound'
      ? ' · 404 to others'
      : unauthorizedBehaviour === 'redirect'
        ? ` · others to ${redirectName || 'a page'}`
        : '';

  return `${who}${others}`;
};

/** Whether a page is kept from anybody: what its section's header draws in the accent. */
export const isRestricted = ({
  accessLevel,
  permissions
}: Pick<AccessSettings, 'accessLevel' | 'permissions'>): boolean => accessLevel !== '' || permissions.length > 0;

/** The one line under the access fields, of the state they are in. */
export const accessHelp = ({ accessLevel, permissions, unauthorizedBehaviour }: AccessSettings): string => {
  if (!isRestricted({ accessLevel, permissions })) {
    return 'Anyone on the internet can open this page.';
  }

  if (accessLevel === 'public' && permissions.length === 0) {
    return 'Only visitors who are not signed in can open this page.';
  }

  const kept =
    permissions.length > 0
      ? 'Only signed-in visitors holding every one of these permissions see this page.'
      : 'Only signed-in visitors see this page.';
  const others =
    unauthorizedBehaviour === 'notFound'
      ? ' Anybody else gets the space’s 404, and nothing of it — not its name nor its path: for a back-office, whose refusal would tell a prober something is there.'
      : unauthorizedBehaviour === 'redirect'
        ? ' Anybody else is sent to the redirect page.'
        : ' Anybody else is answered 401 or 403, and the server never sends them its content.';

  return `${kept}${others}`;
};

const SCROLLS: Record<DocumentScroll | '', { label: string; help: string }> = {
  '': { label: 'Scrolls', help: 'The page scrolls as any page does.' },
  noBounce: {
    label: 'No bounce',
    help: 'The page scrolls, but a finger pulled past either end no longer bounces it or reloads it.'
  },
  locked: {
    label: 'Locked',
    help: 'The page holds still: only the parts set to scroll on their own (overflow auto) move. For a screen that fills the window — a dashboard, a board.'
  }
};

/** How the page scrolls, in a word, and what that means. */
export const scrollOf = (documentScroll: DocumentScroll | ''): { label: string; help: string } =>
  SCROLLS[documentScroll];

/** What the search and sharing section holds: off, or the title a search result shows. */
export const seoSummary = (seoEnabled: boolean, title: string): string => (seoEnabled ? title || 'On' : 'Off');

/** Where a page of a space that serves tenants is served, on its section's header. */
/** The site a page or a layout is of, in the words the Pages panel lists it under. */
export const tenantSummary = (tenant: PageTenant | undefined): string =>
  tenant === 'required' ? 'Tenants' : tenant === 'none' ? 'Your space' : 'Shared by both';

/** The one line under where a page is served. */
export const tenantHelp = (tenant: PageTenant | undefined): string => {
  if (tenant === 'required') {
    return "Served under every tenant's address — /acme, /acme/manage. It may share an address with a page of your space: each address draws its own.";
  }

  if (tenant === 'none') {
    return "Served at your space's own address — its landing, its sign-up, its back-office. Under a tenant, that tenant's page at the address answers, or the 404 page.";
  }

  return 'Served at your space’s own address and under every tenant, as a sign-in is. A page of one of them at the same address wins over it.';
};

/** How each kind of page a link is shared as reads in the settings: words, not the protocol's `video.tv_show`. */
export const OG_TYPE_LABELS: Readonly<Record<OgType, string>> = {
  website: 'A website',
  article: 'An article — a post, a story',
  profile: 'A profile — a person',
  book: 'A book',
  'music.song': 'A song',
  'music.album': 'An album',
  'music.playlist': 'A playlist',
  'music.radio_station': 'A radio station',
  'video.movie': 'A movie',
  'video.episode': 'An episode',
  'video.tv_show': 'A TV show',
  'video.other': 'A video'
};

/** What a page is, as the panel offers it: one line each, the 404 and maintenance pages saying what they answer. */
export const PAGE_TYPE_LABELS: Readonly<Record<PageType, string>> = {
  page: 'A page, at its own address',
  notFound: 'The 404 page',
  maintenance: 'The maintenance page',
  unavailable: 'The unavailable page'
};

/** When the unavailable page is drawn, as the panel offers each (`unavailableWhen`). */
export const UNAVAILABLE_SCENARIO_LABELS: Readonly<Record<UnavailableScenario, { label: string; help: string }>> = {
  serverDown: {
    label: 'The server cannot be reached',
    help: 'Nothing answers, or a proxy answers for it: the browser draws the copy it keeps.'
  },
  platformDown: {
    label: 'The platform cannot read the space',
    help: 'The server answers, but the stores the space is kept in do not: it draws the copy it keeps.'
  },
  providerFailed: {
    label: 'An essential provider failed',
    help: 'A provider marked essential on the page asked failed — its service down, or erroring.'
  },
  providerSlow: {
    label: 'An essential provider was too slow',
    help: `A provider marked essential answered nothing within what the server waits for one: ${String(DEFAULT_ELEMENT_TIMEOUT_MS / 1000)} s, unless the deployment sets another (rsc.elementTimeoutMs).`
  }
};

/** What a page of this type does, under the field that chooses it. */
export const pageTypeHelp = (type: PageType, inFolder: boolean): string => {
  if (type === 'notFound') {
    return `Every address${inFolder ? ' in its folder' : ''} no other page answers lands here, sent with status 404. It has no address of its own. One per ${inFolder ? 'folder' : 'place'}.`;
  }

  if (type === 'unavailable') {
    return 'Drawn in the place of the page asked, at its address, when the space cannot be served as it should — in the cases below — sent with status 503: no address of its own, never indexed. `unavailable.reason` says why. One per space.';
  }

  if (type === 'maintenance') {
    return 'Drawn at every address while the space is under maintenance, sent with status 503, and at none while it is open: no address of its own, never indexed. Nothing of the space runs meanwhile — keep it to text, pictures and links. One per space.';
  }

  return 'Answers at its slug, below.';
};
