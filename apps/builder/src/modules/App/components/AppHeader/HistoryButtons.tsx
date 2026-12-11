import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { COMMENTS_PANEL_ID, CommentsContext } from '@pmodules/Comments';
import { ACTIVITY_PANEL_ID } from '@pmodules/History';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import SidebarPanelContext from '../../SidebarPanelContext';

const HistoryButtons = () => {
  const { eventBridge } = use(EventBridgeContext);
  const { canRedo, canUndo, undoableRedo, undoableUndo } = use(UndoableContext);
  const { openPanel } = use(SidebarPanelContext);
  const { waitingForYou } = use(CommentsContext);
  const { waitingForYou: reviewsWaiting } = use(ReviewsContext);

  const handleClickUndo = useCallback(() => {
    void eventBridge.emit('builder', 'builderSetSelected', null);
    undoableUndo();
  }, [undoableUndo, eventBridge]);

  const handleClickRedo = useCallback(() => {
    void eventBridge.emit('builder', 'builderSetSelected', null);
    undoableRedo();
  }, [undoableRedo, eventBridge]);

  const handleActivity = useCallback(() => openPanel(ACTIVITY_PANEL_ID), [openPanel]);

  const handleComments = useCallback(() => openPanel(COMMENTS_PANEL_ID), [openPanel]);

  const handleReviews = useCallback(() => openPanel(REVIEWS_PANEL_ID), [openPanel]);

  return (
    <IconGroup className="h-8" size="md" gap={4}>
      <IconGroup.Icon
        icon="fa-solid fa-rotate-left"
        title="Undo"
        cursor="pointer"
        disabled={!canUndo}
        onClick={handleClickUndo}
      />
      <IconGroup.Icon
        icon="fa-solid fa-rotate-right"
        title="Redo"
        cursor="pointer"
        disabled={!canRedo}
        onClick={handleClickRedo}
      />
      <IconGroup.Separator />
      {/* Beside undo and redo: this session's steps are those two, and everything the space went through is this one. */}
      <IconGroup.Icon icon="fa-solid fa-clock-rotate-left" title="Activity" cursor="pointer" onClick={handleActivity} />
      {waitingForYou === 0 && (
        <IconGroup.Icon icon="fa-regular fa-comment" title="Comments" cursor="pointer" onClick={handleComments} />
      )}
      {waitingForYou > 0 && (
        <IconGroup.Icon
          title={`Comments · ${String(waitingForYou)} waiting on you`}
          cursor="pointer"
          onClick={handleComments}
        >
          <span className="relative inline-block">
            <i className="fa-regular fa-comment" aria-hidden />
            <span className="bg-primary-600 absolute -top-1.5 -right-2 min-w-3.5 rounded-full px-1 text-center text-[9px] leading-3.5 font-semibold text-white">
              {waitingForYou > 9 ? '9+' : waitingForYou}
            </span>
          </span>
        </IconGroup.Icon>
      )}
      {reviewsWaiting === 0 && (
        <IconGroup.Icon icon="fa-solid fa-clipboard-check" title="Reviews" cursor="pointer" onClick={handleReviews} />
      )}
      {reviewsWaiting > 0 && (
        <IconGroup.Icon
          title={`Reviews · ${String(reviewsWaiting)} waiting on you`}
          cursor="pointer"
          onClick={handleReviews}
        >
          <span className="relative inline-block">
            <i className="fa-solid fa-clipboard-check" aria-hidden />
            <span className="bg-primary-600 absolute -top-1.5 -right-2 min-w-3.5 rounded-full px-1 text-center text-[9px] leading-3.5 font-semibold text-white">
              {reviewsWaiting > 9 ? '9+' : reviewsWaiting}
            </span>
          </span>
        </IconGroup.Icon>
      )}
    </IconGroup>
  );
};

export default HistoryButtons;
