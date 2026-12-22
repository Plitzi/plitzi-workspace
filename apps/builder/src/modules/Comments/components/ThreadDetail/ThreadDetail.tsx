import { useCallback } from 'react';

import { SketchLink } from '@pmodules/Sketches';

import CommentThreadCard from '../CommentThreadCard';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadDetailProps = { thread: CommentThread; onBack: () => void };

/** One thread on its own — its messages, its reply, its status and who it is given to — and the way back to the list. */
const ThreadDetail = ({ thread, onBack }: ThreadDetailProps) => {
  const handleBack = useCallback(() => onBack(), [onBack]);

  return (
    <div className="flex min-h-0 grow flex-col">
      <div className="border-ui-line flex shrink-0 items-center gap-2 border-b px-1.5 py-1.5">
        <button
          type="button"
          className="text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 text-xs"
          onClick={handleBack}
        >
          <i className="fa-solid fa-arrow-left text-[10px]" aria-hidden />
          All threads
        </button>
        {thread.sketchId && (
          <span className="text-ui-fg ml-auto text-xs">
            <SketchLink sketchId={thread.sketchId}>Open the sketch</SketchLink>
          </span>
        )}
      </div>
      <ul className="flex min-h-0 grow flex-col overflow-y-auto">
        <CommentThreadCard thread={thread} focused={false} />
      </ul>
    </div>
  );
};

export default ThreadDetail;
