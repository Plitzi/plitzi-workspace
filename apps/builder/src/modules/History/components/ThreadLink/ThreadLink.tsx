import { use, useCallback } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments/panel';

import type { ReactNode } from 'react';

export type ThreadLinkProps = { threadId: string; children: ReactNode; title?: string };

/** The way from the activity to a comment thread: the Comments panel opened on it. */
const ThreadLink = ({ threadId, children, title = 'Open the comment thread' }: ThreadLinkProps) => {
  const { openPanel } = use(SidebarPanelContext);
  const { focusOn } = use(CommentsContext);

  const handleClick = useCallback(() => {
    openPanel(COMMENTS_PANEL_ID);
    focusOn({ threadId });
  }, [focusOn, openPanel, threadId]);

  return (
    <button
      type="button"
      className="hover:text-primary-700 dark:hover:text-primary-300 min-w-0 cursor-pointer text-left break-words hover:underline"
      title={title}
      onClick={handleClick}
    >
      {children}
    </button>
  );
};

export default ThreadLink;
