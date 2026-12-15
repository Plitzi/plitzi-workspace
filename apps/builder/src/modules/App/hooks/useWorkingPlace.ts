import { useCallback, useEffect, useMemo, useState } from 'react';

import { branchDocumentsKey, isBranchName } from '@plitzi/sdk-shared/branches';

import type { WorkingPlaceContextValue } from '../WorkingPlaceContext';
import type { Environment } from '@plitzi/sdk-shared';
import type { DocumentsKey } from '@plitzi/sdk-shared/branches';

/**
 * What the builder works on: the environment it was opened for — or, opened on the draft with `?branch=<name>`, that
 * branch, a draft of its own.
 */
export const workingOn = (environment: Environment, search: string): DocumentsKey => {
  const asked = new URLSearchParams(search).get('branch');

  return environment === 'main' && isBranchName(asked) ? branchDocumentsKey(asked) : environment;
};

const loadPage = (href: string): void => window.location.assign(href);

export type WorkingPlace = {
  /** The documents the builder works on now. */
  documents: DocumentsKey;
  /** What the builder is drawn again under, each time it moves or is read fresh. */
  drawnKey: string;
  working: WorkingPlaceContextValue;
};

/**
 * Where the builder works, read off its address and moved in place (`WorkingPlaceContext`): to the draft or a branch
 * with `go` — the address pushed, never loaded — read fresh with `reload`, and moved back and forward with the
 * browser's own buttons. An address of another page is loaded as one.
 */
const useWorkingPlace = (
  environment: Environment,
  /** How another page is loaded: a page load, as the browser does it. */
  load: (href: string) => void = loadPage
): WorkingPlace => {
  const [place, setPlace] = useState<{ search: string; drawn: number; follow?: string }>(() => ({
    search: window.location.search,
    drawn: 0
  }));
  const documents = workingOn(environment, place.search);

  const go = useCallback(
    (href: string, options?: { follow?: string }) => {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) {
        load(url.toString());

        return;
      }

      window.history.pushState(null, '', url.toString());
      setPlace(previous => ({
        search: url.search,
        drawn: previous.drawn + 1,
        ...(options?.follow === undefined ? {} : { follow: options.follow })
      }));
    },
    [load]
  );

  const reload = useCallback(() => setPlace(previous => ({ ...previous, drawn: previous.drawn + 1 })), []);

  useEffect(() => {
    const moved = () => setPlace(previous => ({ search: window.location.search, drawn: previous.drawn + 1 }));
    window.addEventListener('popstate', moved);

    return () => window.removeEventListener('popstate', moved);
  }, []);

  const working = useMemo(
    () => ({ go, reload, ...(place.follow === undefined ? {} : { follow: place.follow }) }),
    [go, place.follow, reload]
  );

  return { documents, drawnKey: `${documents}#${String(place.drawn)}`, working };
};

export default useWorkingPlace;
