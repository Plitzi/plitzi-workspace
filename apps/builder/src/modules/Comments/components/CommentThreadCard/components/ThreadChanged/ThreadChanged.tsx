import { use, useCallback } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import ActivityFocusContext from '@pmodules/History/ActivityFocusContext';
import { ACTIVITY_PANEL_ID } from '@pmodules/History/panel';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadChangedProps = { thread: CommentThread; label: string };

/**
 * That a thread's element changed after it was written — the feedback may be about what is no longer there — and the
 * way to see exactly what: the Activity, narrowed to the element's changes since.
 */
const ThreadChanged = ({ thread, label }: ThreadChangedProps) => {
  const { openPanel } = use(SidebarPanelContext);
  const { focusOn } = use(ActivityFocusContext);
  const count = thread.changesSince ?? 0;

  const handleClick = useCallback(() => {
    openPanel(ACTIVITY_PANEL_ID);
    focusOn({ entityId: thread.elementId, since: thread.createdAt, label: `Changes to “${label}” since the comment` });
  }, [focusOn, label, openPanel, thread.createdAt, thread.elementId]);

  if (count === 0) {
    return null;
  }

  return (
    <button
      type="button"
      className="cursor-pointer self-start rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800 hover:underline dark:bg-amber-500/10 dark:text-amber-300"
      title="The element changed after this was written: see what changed"
      onClick={handleClick}
    >
      <i className="fa-solid fa-code-compare mr-1" aria-hidden />
      Changed since · {count}
    </button>
  );
};

export default ThreadChanged;
