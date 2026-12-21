import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isEnvironmentOfASpace, placeKey, readWorkingPlace } from '@plitzi/sdk-shared/branches';

import type { WorkingPlaceContextValue } from '../WorkingPlaceContext';
import type { Environment } from '@plitzi/sdk-shared';
import type { WorkingPlace as Place } from '@plitzi/sdk-shared/branches';

/**
 * Where the builder works: the environment its address names (`?environment=`), else the one it was opened for — and,
 * apart, a branch of it its address names (`?branch=<name>`), where branches are made from that environment.
 */
export const workingOn = (opened: Environment, search: string): Place => {
  const params = new URLSearchParams(search);
  const named = params.get('environment');
  const environment = isEnvironmentOfASpace(named) ? named : opened;
  const read = readWorkingPlace({ environment, branch: params.get('branch') });

  // An address whose branch is no branch's name, or of an environment none is made from, is the environment's.
  return read.ok ? read.place : { environment };
};

const loadPage = (href: string): void => window.location.assign(href);

export type WorkingPlace = {
  /** Where the builder works now: an environment and, apart, a branch of it. */
  place: Place;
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
  // The same place while its address says the same: read by every request, a new one each render made them all anew.
  const where = useMemo(() => workingOn(environment, place.search), [environment, place.search]);
  // The place last asked for, which a move still being read has not drawn yet.
  const asked = useRef(place.search);
  const leaving = useRef(new Set<(to: Place) => void>());

  const onLeave = useCallback((listener: (to: Place) => void) => {
    leaving.current.add(listener);

    return () => {
      leaving.current.delete(listener);
    };
  }, []);

  const leave = useCallback(
    (search: string) => {
      const to = workingOn(environment, search);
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
      asked.current = url.search;
      window.history.pushState(null, '', url.toString());
      // A transition: what the builder shows stays until the place it goes to is read, never a blank screen between.
      startTransition(() =>
        setPlace(previous => ({
          search: url.search,
          drawn: previous.drawn + 1,
          ...(options?.follow === undefined ? {} : { follow: options.follow })
        }))
      );
    },
    [leave, load]
  );

  const reload = useCallback(
    () => startTransition(() => setPlace(({ search, drawn }) => ({ search, drawn: drawn + 1 }))),
    []
  );

  useEffect(() => {
    // Back and forward between two pages of one place is the router's: drawn again, the builder read its documents anew
    // and lost its history of changes.
    const moved = () => {
      const { search } = window.location;
      const stays = placeKey(workingOn(environment, search)) === placeKey(workingOn(environment, asked.current));
      asked.current = search;
      if (stays) {
        return;
      }

      leave(search);
      startTransition(() => setPlace(previous => ({ search, drawn: previous.drawn + 1 })));
    };
    window.addEventListener('popstate', moved);

    return () => window.removeEventListener('popstate', moved);
  }, [environment, leave]);

  const working = useMemo(
    () => ({ go, reload, onLeave, ...(place.follow === undefined ? {} : { follow: place.follow }) }),
    [go, onLeave, place.follow, reload]
  );

  return { place: where, drawnKey: `${placeKey(where)}#${String(place.drawn)}`, working };
};

export default useWorkingPlace;
