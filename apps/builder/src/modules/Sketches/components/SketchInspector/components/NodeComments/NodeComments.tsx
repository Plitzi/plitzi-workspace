import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useMemo, useState } from 'react';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments/panel';

export type NodeCommentsProps = { sketchId: string; pageId: string; nodeId: string };

/**
 * The space's comments on a layer or an object of a sketch's page — the same threads the Comments panel lists, pinned
 * here: how many wait, the way to them, and a new one written as on any element.
 */
const NodeComments = ({ sketchId, pageId, nodeId }: NodeCommentsProps) => {
  const { threads, open, focusOn, writable } = use(CommentsContext);
  const { openPanel } = use(SidebarPanelContext);
  const [body, setBody] = useState('');
  const pinned = useMemo(
    () =>
      threads.filter(thread => thread.sketchId === sketchId && thread.pageId === pageId && thread.elementId === nodeId),
    [nodeId, pageId, sketchId, threads]
  );
  const waiting = pinned.filter(thread => isCommentPending(thread.status)).length;

  const handleBody = useCallback((next: string) => setBody(next), []);

  const handleSend = useCallback(async () => {
    if (body.trim() === '') {
      return;
    }

    if (await open(nodeId, { breakpoint: 'desktop' }, body, { sketchId, pageId })) {
      setBody('');
      openPanel(COMMENTS_PANEL_ID);
    }
  }, [body, nodeId, open, openPanel, pageId, sketchId]);

  const handleSendClick = useCallback(() => void handleSend(), [handleSend]);

  const handleShow = useCallback(() => {
    const latest = pinned.at(0);
    openPanel(COMMENTS_PANEL_ID);
    if (latest) {
      focusOn({ threadId: latest.id });
    }
  }, [focusOn, openPanel, pinned]);

  return (
    <section aria-label="Comments" className="flex flex-col gap-2">
      <h4 className="text-ui-fg text-xs font-semibold">Comments</h4>
      {pinned.length > 0 && (
        <Button size="xs" intent="secondary" className="self-start" onClick={handleShow}>
          {`${String(pinned.length)} thread${pinned.length === 1 ? '' : 's'}${waiting > 0 ? `, ${String(waiting)} waiting` : ''}`}
        </Button>
      )}
      {writable && (
        <>
          <TextArea
            size="xs"
            rows={2}
            aria-label="A comment on this"
            placeholder="Ask, or say what to change"
            value={body}
            onChange={handleBody}
          />
          <Button size="xs" className="self-start" disabled={body.trim() === ''} onClick={handleSendClick}>
            Comment
          </Button>
        </>
      )}
    </section>
  );
};

export default NodeComments;
