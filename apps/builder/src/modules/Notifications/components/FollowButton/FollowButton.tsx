import { useCallback, useEffect, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { FollowTarget } from '@plitzi/sdk-shared/notifications';

export type FollowButtonProps = { target: Exclude<FollowTarget, { kind: 'space' }> };

/** Following a page or an element: the reader hears, once an hour at most, when someone else changes it. */
const FollowButton = ({ target }: FollowButtonProps) => {
  const { query, mutate } = useBuilderNetwork();
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    let live = true;
    void query('SpaceFollows', {}, 'network-only', true).then(answer => {
      if (live && answer.result) {
        setFollowing(
          answer.result.SpaceFollows.some(
            follow => follow.mode === 'follow' && follow.target.kind === target.kind && follow.target.id === target.id
          )
        );
      }
    });

    return () => {
      live = false;
    };
  }, [query, target.id, target.kind]);

  const handleToggle = useCallback(async () => {
    const answer = await mutate(
      'SpaceFollow',
      { kind: target.kind, id: target.id, ...(following ? {} : { mode: 'follow' }) },
      true
    );
    if (answer.result) {
      setFollowing(!following);
    }
  }, [following, mutate, target.id, target.kind]);

  return (
    <button
      type="button"
      className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer px-1 text-[11px]"
      aria-pressed={following}
      title={
        following
          ? 'You are notified when someone changes it. Stop following'
          : 'Get notified when someone else changes it'
      }
      onClick={handleToggle}
    >
      <i className={following ? 'fa-solid fa-bell mr-1' : 'fa-regular fa-bell mr-1'} aria-hidden />
      {following ? 'Following' : 'Follow'}
    </button>
  );
};

export default FollowButton;
