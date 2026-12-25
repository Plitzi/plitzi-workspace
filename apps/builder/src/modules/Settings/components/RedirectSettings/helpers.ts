import {
  pageAddresses,
  redirectPageOf,
  redirectProblems,
  redirectsOf,
  redirectStatusOf,
  redirectTarget,
  withRedirect
} from '@plitzi/sdk-shared/navigation';

import type { RedirectStatus, SpaceRedirect } from '@plitzi/sdk-shared';
import type { RedirectingSpace } from '@plitzi/sdk-shared/navigation';

/** What the form holds: the page it goes to, or — with none chosen — an address or a site as typed. */
export type RedirectDraft = { from: string; pageId: string; address: string; status: RedirectStatus };

/** A page to choose, by its id: its name and where it is. */
export type RedirectPage = { id: string; name: string; address: string };

const nameOfPage = (space: RedirectingSpace, id: string): string => {
  const name: unknown = space.flat[id].attributes.name;

  return typeof name === 'string' && name !== '' ? name : id;
};

/** The pages a redirect may go to: those a visitor opens by an address. */
export const redirectPages = (space: RedirectingSpace): RedirectPage[] =>
  Object.entries(pageAddresses(space))
    .map(([id, address]) => ({ id, name: nameOfPage(space, id), address }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Where a redirect goes, in words: its page's name and address, or the address or site as it is written. */
export const destinationSaid = (space: RedirectingSpace, { to }: SpaceRedirect): string => {
  const pageId = redirectPageOf({ to });
  const address = pageId === undefined ? undefined : pageAddresses(space)[pageId];

  return pageId !== undefined && address !== undefined
    ? `${nameOfPage(space, pageId)} · ${address}${to.slice(pageId.length)}`
    : to;
};

/** A redirect as the form edits it: one to a part of a page is typed, as its address. */
export const draftOf = (space: RedirectingSpace, redirect?: SpaceRedirect): RedirectDraft => {
  if (!redirect) {
    return { from: '', pageId: '', address: '', status: redirectStatusOf({}) };
  }

  const { from, to } = redirect;
  const pageId = redirectPageOf({ to });
  const address = pageId === undefined ? undefined : pageAddresses(space)[pageId];
  const status = redirectStatusOf(redirect);
  if (pageId === undefined || address === undefined) {
    return { from, pageId: '', address: pageId === undefined ? to : '', status };
  }

  return to === pageId
    ? { from, pageId, address: '', status }
    : { from, pageId: '', address: `${address}${to.slice(pageId.length)}`, status };
};

/** An address as typed or pasted: a whole address of a page, its site left out, is read as its path. */
const typedPath = (typed: string): string => {
  const text = typed.trim();
  if (/^https?:\/\//i.test(text) && URL.canParse(text)) {
    return new URL(text).pathname;
  }

  return text === '' || text.startsWith('/') ? text : `/${text}`;
};

const typedDestination = (typed: string): string => {
  const text = typed.trim();

  return text === '' || /^https?:\/\//i.test(text) ? text : typedPath(text);
};

/** The list with a draft saved in it — in the place of `editing` — or why it is not taken. */
export const savedDraft = (
  space: RedirectingSpace,
  { from, pageId, address, status }: RedirectDraft,
  editing?: number
): { redirects: SpaceRedirect[] } | { problem: string } => {
  const old = typedPath(from);
  const to = pageId || redirectTarget(space, typedDestination(address));
  if (old === '') {
    return { problem: 'Write the old address, as visitors asked for it: /old-page.' };
  }

  if (to === '') {
    return { problem: 'Choose the page it goes to, or write an address.' };
  }

  const redirect: SpaceRedirect = { from: old, to, ...(status === redirectStatusOf({}) ? {} : { status }) };
  const kept = redirectsOf(space);
  const others = { ...space, settings: { redirects: kept.filter((_one, index) => index !== editing) } };
  if (withRedirect(others, redirect).replaced) {
    return { problem: `${old} already has a redirect. Edit that one instead.` };
  }

  const redirects = editing === undefined ? [...kept, redirect] : kept.with(editing, redirect);
  const at = editing ?? kept.length;
  const problem = redirectProblems({ ...space, settings: { redirects } }).find(
    each => each.index === at || each.index === undefined
  );

  return problem ? { problem: problem.message } : { redirects };
};
