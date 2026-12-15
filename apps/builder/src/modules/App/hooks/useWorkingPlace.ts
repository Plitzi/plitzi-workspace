import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { branchDocumentsKey, isBranchName, isEnvironmentOfASpace, workingPlaceOf } from '@plitzi/sdk-shared/branches';

import type { WorkingPlaceContextValue } from '../WorkingPlaceContext';
import type { Environment } from '@plitzi/sdk-shared';
import type { DocumentsKey, WorkingPlace as Place } from '@plitzi/sdk-shared/branches';

/**
 * What the builder works on: the environment its address names (`?environment=`), else the one it was opened for — and
 * on the draft, the branch its address names (`?branch=<name>`), a draft of its own.
 */
export const workingOn = (opened: Environment, search: string): DocumentsKey => {
  const params = new URLSearchParams(search);
  const named = params.get('environment');
  const environment = isEnvironmentOfASpace(named) ? named : opened;
  const branch = params.get('branch');

  return environment === 'main' && isBranchName(branch) ? branchDocumentsKey(branch) : environment;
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
 * Where the builder works, read off its address and moved in place (`WorkingPlaceContext`): to another environment, the
 * draft or a branch with `go` — the address pushed, never loaded — read fresh with `reload`, and moved back and forward
 * with the browser's own buttons. Who listens (`onLeave`) hears where it goes before what it works on now is let go of.
 * An address of another page is loaded as one.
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
  const leaving = useRef(new Set<(to: Place) => void>());

  const onLeave = useCallback((listener: (to: Place) => void) => {
    leaving.current.add(listener);

    return () => {
      leaving.current.delete(listener);
    };
  }, []);

  const leave = useCallback(
    (search: string) => {
      const to = workingPlaceOf(workingOn(environment, search));
      for (const listener of leaving.current) {
        listener(to);
      }
    },
    [environment]
  );

  const go = useCallback(
    (href: string, options?: { follow?: string }) => {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) {
        load(url.toString());

        return;
      }

      leave(url.search);
      window.history.pushState(null, '', url.toString());
      setPlace(previous => ({
        search: url.search,
        drawn: previous.drawn + 1,
        ...(options?.follow === undefined ? {} : { follow: options.follow })
      }));
    },
    [leave, load]
  );

  const reload = useCallback(() => setPlace(previous => ({ ...previous, drawn: previous.drawn + 1 })), []);

  useEffect(() => {
    const moved = () => {
      leave(window.location.search);
      setPlace(previous => ({ search: window.location.search, drawn: previous.drawn + 1 }));
    };
    window.addEventListener('popstate', moved);

    return () => window.removeEventListener('popstate', moved);
  }, [leave]);

  const working = useMemo(
    () => ({ go, reload, onLeave, ...(place.follow === undefined ? {} : { follow: place.follow }) }),
    [go, onLeave, place.follow, reload]
  );

  return { documents, drawnKey: `${documents}#${String(place.drawn)}`, working };
};

export default useWorkingPlace;
