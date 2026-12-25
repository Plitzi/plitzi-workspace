import { createPath, parsePath } from 'react-router-dom';

import { isAbsoluteUrl } from '@plitzi/sdk-shared/navigation';

/** What of the builder's address says where it works (`useWorkingPlace`), apart from the page open. */
const PLACE_PARAMS = ['environment', 'branch'] as const;

/** A page's own query — `?q=tea`, or nothing — apart from what names the place the builder works on. */
export const withoutPlace = (search: URLSearchParams): string => {
  const own = new URLSearchParams(search);
  PLACE_PARAMS.forEach(name => own.delete(name));

  return own.size > 0 ? `?${own.toString()}` : '';
};

/**
 * A page's address, at the place the builder works on: the environment and the branch its address names go with it from
 * page to page. Left behind, a reload or the browser's Back read the draft off the address, and the edits meant for a
 * branch were made there. Read off the window: a move between places is written there, without the router.
 */
const atPlace = (to: string, search: string = window.location.search): string => {
  if (isAbsoluteUrl(to)) {
    return to;
  }

  const here = new URLSearchParams(search);
  const kept = PLACE_PARAMS.flatMap(name => {
    const value = here.get(name);

    return value === null ? [] : [{ name, value }];
  });
  if (kept.length === 0) {
    return to;
  }

  const path = parsePath(to);
  const params = new URLSearchParams(path.search);
  for (const { name, value } of kept) {
    params.set(name, value);
  }

  // Without a path it is one relative to the page open (`?tab=2`), which `createPath` would write as the root.
  return `${path.pathname ?? ''}${createPath({ pathname: '', search: params.toString(), hash: path.hash })}`;
};

export default atPlace;
