import { useEffect, useRef } from 'react';

import useBuilderNetwork from './useBuilderNetwork';

import type { SpaceActivityKind } from '@plitzi/sdk-shared/activity';

/** How long a burst of what joined the activity is gathered before it is answered: one read for many saves. */
export const ACTIVITY_GATHER_MS = 400;

/**
 * Calls `onAdded` once something of `kinds` joins the space's activity — anyone's, on the draft or any branch — with
 * whose documents it was of (`main`, or a branch's `branch:<name>`), so a panel reads again what it shows instead of
 * waiting for a reload. A burst is answered once, after it settles.
 */
const useActivityAdded = (kinds: readonly SpaceActivityKind[], onAdded: (documents: string[]) => void): void => {
  const { subscriptionManager } = useBuilderNetwork();
  const latest = useRef(onAdded);
  const watched = kinds.join(',');

  useEffect(() => {
    latest.current = onAdded;
  }, [onAdded]);

  useEffect(() => {
    const wanted = new Set(watched.split(','));
    let timer: ReturnType<typeof setTimeout> | undefined;
    let documents = new Set<string>();
    const off = subscriptionManager.subscribe('SPACE_ACTIVITY_ADDED', ({ kind, documents: whose }) => {
      if (!wanted.has(kind)) {
        return;
      }

      documents.add(whose);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const told = [...documents];
        documents = new Set();
        latest.current(told);
      }, ACTIVITY_GATHER_MS);
    });

    return () => {
      clearTimeout(timer);
      off();
    };
  }, [subscriptionManager, watched]);
};

export default useActivityAdded;
