import { use, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import FollowButton from '@pmodules/Notifications/components/FollowButton';
import InboxContext from '@pmodules/Notifications/InboxContext';

import CommentsContext from '../../CommentsContext';
import { elementOf, isPinned, placeOfPopover } from '../../helpers';
import { COMMENTS_PANEL_ID } from '../../panel';
import CommentComposer from '../CommentComposer';
import CommentThreadCard from '../CommentThreadCard';

import type { RefObject } from 'react';

export type CommentPopoverProps = { refIframe: RefObject<HTMLIFrameElement | null>; baseElementId: string };

/**
 * An element's threads beside it on the canvas — read, answered and a new one written in place, as a design tool does —
 * drawn over the builder rather than in the page, so it is never part of what the page is. Opened by its pin or the
 * element's comment button, closed by Escape or its cross; the panel holds the rest.
 */
const CommentPopover = ({ refIframe, baseElementId }: CommentPopoverProps) => {
  const [[flat, components, elementSelected, pages]] = useBuilderStore([
    'schema.flat',
    'schema.components',
    'elementSelected',
    'schema.pages'
  ]);
  const { popover, closePopover, threads, focusOn } = use(CommentsContext);
  const { openPanel } = use(SidebarPanelContext);
  // Where it stands, and for which element: measured as it opens and each time the page moves under it.
  const [placed, setPlaced] = useState<{ for: string; left: number; top: number } | undefined>();
  const element = popover ? elementOf({ flat, components }, popover) : undefined;
  const open = useMemo(
    () => threads.filter(thread => thread.elementId === popover && isPinned(thread)),
    [popover, threads]
  );
  const { markReadAbout } = use(InboxContext);
  const shownIds = open.map(thread => thread.id).join(',');

  // The threads shown beside their element are read: the notices about them leave the bell.
  useEffect(() => {
    if (shownIds) {
      markReadAbout({ threadIds: shownIds.split(',') });
    }
  }, [markReadAbout, shownIds]);

  // Another element selected: the popover was this one's, and the composer would write on the other.
  useEffect(() => {
    if (popover && elementSelected !== popover) {
      closePopover();
    }
  }, [closePopover, elementSelected, popover]);

  // It follows its element as the page scrolls or the window resizes, and leaves with it.
  useEffect(() => {
    const win = refIframe.current?.contentWindow;
    if (!popover || !win) {
      return undefined;
    }

    const follow = () => {
      const place = placeOfPopover(refIframe.current, popover, baseElementId);
      setPlaced(place ? { for: popover, ...place } : undefined);
    };
    const first = win.requestAnimationFrame(follow);
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePopover();
      }
    };
    win.addEventListener('scroll', follow, true);
    win.addEventListener('resize', follow);
    win.addEventListener('keydown', close);
    window.addEventListener('keydown', close);
    window.addEventListener('resize', follow);

    return () => {
      win.cancelAnimationFrame(first);
      win.removeEventListener('scroll', follow, true);
      win.removeEventListener('resize', follow);
      win.removeEventListener('keydown', close);
      window.removeEventListener('keydown', close);
      window.removeEventListener('resize', follow);
    };
  }, [baseElementId, closePopover, popover, refIframe]);

  const handleOpenPanel = useCallback(() => {
    if (popover) {
      openPanel(COMMENTS_PANEL_ID);
      focusOn({ elementId: popover });
    }

    closePopover();
  }, [closePopover, focusOn, openPanel, popover]);

  // A place measured for another element is not this one's: the next frame measures it.
  const place = placed?.for === popover ? placed : undefined;
  if (!popover || !element || !place || !refIframe.current) {
    return null;
  }

  return createPortal(
    <section
      role="dialog"
      aria-label={`Comments on “${element.definition.label || element.id}”`}
      className="bg-ui-overlay border-ui-line text-ui-fg fixed z-[1000] flex max-h-[60vh] w-80 flex-col overflow-hidden rounded-lg border text-xs shadow-xl"
      style={{ left: `${String(place.left)}px`, top: `${String(place.top)}px` }}
    >
      <header className="border-ui-line flex items-center gap-2 border-b px-3 py-2">
        <i className="fa-regular fa-comment text-ui-fg-subtle" aria-hidden />
        <span className="min-w-0 grow truncate font-medium">{element.definition.label || element.id}</span>
        <FollowButton target={{ kind: pages.includes(popover) ? 'page' : 'element', id: popover }} />
        <button
          type="button"
          className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer text-[11px]"
          onClick={handleOpenPanel}
        >
          Open in the panel
        </button>
        <button
          type="button"
          className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer px-1"
          aria-label="Close"
          onClick={closePopover}
        >
          <i className="fa-solid fa-xmark" aria-hidden />
        </button>
      </header>
      <div className="flex min-h-0 grow flex-col overflow-y-auto">
        {open.length > 0 && (
          <ul className="flex flex-col">
            {open.map(thread => (
              <CommentThreadCard key={thread.id} thread={thread} focused={false} showElement={false} />
            ))}
          </ul>
        )}
        <div className="p-3">
          <CommentComposer bare />
        </div>
      </div>
    </section>,
    refIframe.current.ownerDocument.body
  );
};

export default CommentPopover;
