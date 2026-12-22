import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import CommentThreadCard from '@pmodules/Comments/components/CommentThreadCard';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments/panel';

import { threadsOn } from './helpers';
import { layerLabelOf } from '../../../../helpers/layers';
import SketchInspectContext from '../../../../SketchInspectContext';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type InspectorCommentsProps = {
  page: SketchPage;
  /** The layer or object in hand; none, the page — and then the threads on everything on it. */
  nodeId?: string;
  /** Asks for the new comment's field, counted: each puts the pointer there. */
  composing: number;
};

/**
 * The space's comment threads on what is in hand, read and answered here — the same threads the Comments panel lists,
 * each a card with its messages, its reply and its status — and a new one written on a layer or an object. A page
 * lists the threads on everything on it, each under the layer it is on, a click from being selected.
 */
const InspectorComments = ({ page, nodeId, composing }: InspectorCommentsProps) => {
  const { threads, open, writable } = use(CommentsContext);
  const { openPanel } = use(SidebarPanelContext);
  const { inspect } = use(SketchInspectContext);
  const [body, setBody] = useState('');
  const pinned = useMemo(() => threadsOn(threads, page, nodeId), [nodeId, page, threads]);
  const field = useRef<HTMLTextAreaElement>(null);

  // "Comment on it": the pointer in the field, ready to write.
  useEffect(() => {
    if (composing > 0) {
      field.current?.focus();
    }
  }, [composing]);

  const handleBody = useCallback((next: string) => setBody(next), []);

  const handleSend = useCallback(async () => {
    if (nodeId === undefined || body.trim() === '') {
      return;
    }

    if (await open(nodeId, { breakpoint: 'desktop' }, body, { sketchId: page.sketchId, pageId: page.id })) {
      setBody('');
    }
  }, [body, nodeId, open, page.id, page.sketchId]);

  const handleSendClick = useCallback(() => void handleSend(), [handleSend]);

  const handleAll = useCallback(() => openPanel(COMMENTS_PANEL_ID), [openPanel]);

  return (
    <div className="flex flex-col gap-3">
      {pinned.length === 0 && (
        <p className="text-ui-fg-subtle text-xs">
          {nodeId === undefined ? 'No comments on this page yet.' : 'No comments here yet.'}
        </p>
      )}
      {pinned.map(({ nodeId: on, threads: here }) => (
        <section key={on} aria-label={`Comments on ${layerLabelOf(page.nodes[on])}`} className="flex flex-col gap-2">
          {nodeId === undefined && (
            <OnNode pageId={page.id} nodeId={on} label={layerLabelOf(page.nodes[on])} onShow={inspect} />
          )}
          <ul className="flex flex-col gap-2">
            {here.map(thread => (
              <CommentThreadCard key={thread.id} thread={thread} focused={false} showElement={false} />
            ))}
          </ul>
        </section>
      ))}
      {nodeId === undefined && (
        <p className="text-ui-fg-subtle text-xs">Select a layer or an object to comment on it.</p>
      )}
      {nodeId !== undefined && writable && (
        <div className="flex flex-col gap-1.5">
          <TextArea
            ref={field}
            size="xs"
            rows={2}
            aria-label="Comment on this"
            placeholder="Ask something, or say what to change"
            value={body}
            onChange={handleBody}
          />
          <Button size="xs" className="self-end" disabled={body.trim() === ''} onClick={handleSendClick}>
            Comment
          </Button>
        </div>
      )}
      <button
        type="button"
        className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer self-start text-xs underline-offset-2 hover:underline"
        onClick={handleAll}
      >
        All comments of the space, in the Comments panel
      </button>
    </div>
  );
};

type OnNodeProps = {
  pageId: string;
  nodeId: string;
  label: string;
  onShow: (pageId: string, nodeIds: readonly string[], tab: 'comments') => void;
};

/** The layer a page's threads are on, a click from being selected with its comments shown. */
const OnNode = ({ pageId, nodeId, label, onShow }: OnNodeProps) => {
  const handleClick = useCallback(() => onShow(pageId, [nodeId], 'comments'), [nodeId, onShow, pageId]);

  return (
    <button
      type="button"
      className="text-ui-fg hover:text-primary-700 dark:hover:text-primary-300 cursor-pointer truncate text-left text-xs font-semibold"
      title="Select it"
      onClick={handleClick}
    >
      {label}
    </button>
  );
};

export default InspectorComments;
