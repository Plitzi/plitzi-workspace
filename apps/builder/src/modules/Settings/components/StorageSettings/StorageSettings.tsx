import Icon from '@plitzi/plitzi-ui/Icon';
import { useCallback } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import StorageItems from './components/StorageItems';
import StorageNotice from './components/StorageNotice';
import StorageUse from './components/StorageUse';

/** Read again each time it opens: a save, a push or a publish made since changed it. */
const FRESH = { revalidateOnMount: true };

/**
 * The server code Plitzi keeps for the space — its functions, runtime, data, sources and kept deploys —: how much of the
 * plan it takes, what is coming when it runs out or the plan ends, and what of it can go.
 */
const StorageSettings = () => {
  const { may } = useSpaceAccess();
  const {
    data: storage,
    error,
    isLoading,
    mutate
  } = useGraphQL('SpaceStorage', data => data?.SpaceStorage, undefined, FRESH);
  const { data: content, mutate: mutateContent } = useGraphQL(
    'SpaceStorageItems',
    data => data?.SpaceStorageItems,
    undefined,
    FRESH
  );

  const handleRemoved = useCallback(() => {
    void mutate();
    void mutateContent();
  }, [mutate, mutateContent]);

  return (
    <ViewPage
      narrow
      title="Storage"
      description="Plitzi keeps the code your space runs on the server: its functions, runtime and data. Images, videos and plugins are not here: they stay on your own CDN, in Assets."
    >
      {isLoading && (
        <div className="flex justify-center py-12">
          <Icon icon="fa-solid fa-sync fa-spin fa-2x" title="Loading" />
        </div>
      )}
      {error && <Notice tone="danger">{`The storage could not be read: ${error.message}`}</Notice>}
      {!isLoading && !error && !storage && (
        <EmptyState
          icon="fa-solid fa-box-archive"
          title="No storage here"
          description="This server has no storage set up, so functions, runtime and data cannot be saved. Whoever runs it can add one."
        />
      )}
      {storage && (
        <>
          <StorageNotice storage={storage} />
          <StorageUse storage={storage} />
          {content && content.items.length > 0 && (
            <StorageItems content={content} editable={may('spaceManage')} onRemoved={handleRemoved} />
          )}
        </>
      )}
    </ViewPage>
  );
};

export default StorageSettings;
