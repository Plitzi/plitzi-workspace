import { useCallback, useEffect, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import useReconnected from './useReconnected';
import useSketchFetch from './useSketchFetch';
import { createSketchAnswer, deleteSketchAnswer, listSketches } from '../helpers/api';

import type { SketchList } from '../helpers/api';

export type UseSketchList = {
  list?: SketchList;
  failed: boolean;
  /** A new sketch, answered by its id — or why it was not made (its plan's sketches all used, say). */
  create: (title: string) => Promise<{ id: string } | { refused: string }>;
  remove: (sketchId: string) => Promise<string | undefined>;
};

/** The space's sketches, read again whenever one is made, written or deleted anywhere. */
const useSketchList = (): UseSketchList => {
  const fetcher = useSketchFetch();
  const { subscriptionManager } = useBuilderNetwork();
  const [list, setList] = useState<SketchList>();
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    const answer = await listSketches(fetcher);
    if (answer.ok) {
      setList(answer.value);
      setFailed(false);
    } else {
      setFailed(true);
    }
  }, [fetcher]);

  useEffect(() => {
    void refresh();
    const offUpdated = subscriptionManager.subscribe('SPACE_SKETCH_UPDATED', () => void refresh());
    const offRemoved = subscriptionManager.subscribe('SPACE_SKETCH_REMOVED', () => void refresh());

    return () => {
      offUpdated();
      offRemoved();
    };
  }, [refresh, subscriptionManager]);

  useReconnected(failed, refresh);

  const create = useCallback(
    async (title: string) => {
      const answer = await createSketchAnswer(fetcher, title);
      await refresh();

      return answer.ok ? { id: answer.value.sketch.id } : { refused: answer.reason };
    },
    [fetcher, refresh]
  );

  const remove = useCallback(
    async (sketchId: string) => {
      const answer = await deleteSketchAnswer(fetcher, sketchId);
      await refresh();

      return answer.ok ? undefined : answer.reason;
    },
    [fetcher, refresh]
  );

  return { list, failed, create, remove };
};

export default useSketchList;
