import { use, useCallback, useEffect, useMemo, useRef } from 'react';
import useSWRInfinite from 'swr/infinite';

import { SPACE_ACTIVITY_KINDS } from '@plitzi/sdk-shared/activity';
import useActivityAdded from '@pmodules/Network/hooks/useActivityAdded';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import type { SpaceActivityFilter } from '@plitzi/sdk-shared/activity';
import type { TSpaceActivity } from '@plitzi/sdk-shared/network';

type PageKey = readonly ['SpaceActivity', Record<string, unknown>];

const PAGE_SIZE = 50;

/**
 * The space's activity, a page at a time, newest first: its saves, what it published and the actions that failed.
 *
 * Read again each time the save queue drains, like the problems list: the server records a change when it saves, so
 * that is when there is something new to show — and every loaded page is revalidated, since a filter can move rows.
 */
const useSpaceActivity = (filter: SpaceActivityFilter) => {
  const { query } = useBuilderNetwork();
  const processing = use(QueueStatusContext);
  const wasProcessing = useRef(processing);

  const keyOf = useCallback(
    (index: number, previous: TSpaceActivity | null): PageKey | null => {
      if (previous?.nextBefore === null) {
        return null;
      }

      const variables = { limit: PAGE_SIZE, ...filter };

      return ['SpaceActivity', index > 0 && previous ? { ...variables, before: previous.nextBefore } : variables];
    },
    [filter]
  );

  const { data, error, isLoading, size, setSize, mutate } = useSWRInfinite<
    TSpaceActivity | undefined,
    Error,
    typeof keyOf
  >(keyOf, async ([name, variables]: PageKey) => (await query(name, variables)).result?.SpaceActivity, {
    revalidateOnFocus: false
  });

  useEffect(() => {
    if (wasProcessing.current && !processing) {
      void mutate();
    }

    wasProcessing.current = processing;
  }, [processing, mutate]);

  const pages = useMemo(() => (data ?? []).filter((page): page is TSpaceActivity => page !== undefined), [data]);
  const items = useMemo(() => pages.flatMap(page => page.items), [pages]);
  const loadMore = useCallback(() => void setSize(size + 1), [setSize, size]);
  const refresh = useCallback(() => void mutate(), [mutate]);

  // What anyone else did joins it as it happens: every builder open on the space is told.
  useActivityAdded(SPACE_ACTIVITY_KINDS, refresh);

  return {
    items,
    snapshots: pages[0]?.snapshots ?? [],
    complete: pages.at(-1)?.nextBefore === null,
    loading: isLoading,
    error,
    loadMore,
    refresh
  };
};

export default useSpaceActivity;
