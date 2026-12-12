import { use } from 'react';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import { CommentsContext } from '@pmodules/Comments';
import { isForViewer, lastSaid } from '@pmodules/Comments/helpers';
import { ReviewsContext } from '@pmodules/Reviews';
import { versionTitle, waitsOn } from '@pmodules/Reviews/helpers';

import ForYouRow from './ForYouRow';

export type ForYouProps = {
  onOpenThread: (threadId: string) => void;
  onOpenReview: (reviewId: string) => void;
};

/**
 * What waits on the reader in this space, beside the inbox: the comment threads given to them or naming them, still
 * open, and the reviews asked of them still undecided — each opened where it is. The header's bell counts them.
 */
const ForYou = ({ onOpenThread, onOpenReview }: ForYouProps) => {
  const { threads, viewerId } = use(CommentsContext);
  const { reviews, viewerId: reviewer } = use(ReviewsContext);
  const comments = threads.filter(thread => isCommentPending(thread.status) && isForViewer(thread, viewerId));
  const asked = reviews.filter(review => waitsOn(review, reviewer));

  if (comments.length === 0 && asked.length === 0) {
    return (
      <p className="text-ui-fg-subtle p-3">
        Nothing waits on you here: no open comment names you or is yours, and no review is asked of you.
      </p>
    );
  }

  return (
    <div className="flex flex-col">
      {asked.length > 0 && (
        <section aria-label="Reviews asked of you">
          <h3 className="text-ui-fg-subtle px-3 pt-2 pb-1 text-[10px] font-semibold tracking-wide uppercase">
            Reviews · {asked.length}
          </h3>
          <ul className="divide-ui-line flex flex-col divide-y">
            {asked.map(review => (
              <ForYouRow
                key={review.id}
                id={review.id}
                icon="fa-solid fa-clipboard-check"
                title={versionTitle(review.environment, review.revision)}
                said={`@${review.requestedBy.name} asked you${review.note ? `: ${review.note}` : ''}`}
                at={review.requestedAt}
                onOpen={onOpenReview}
              />
            ))}
          </ul>
        </section>
      )}
      {comments.length > 0 && (
        <section aria-label="Comments for you">
          <h3 className="text-ui-fg-subtle px-3 pt-2 pb-1 text-[10px] font-semibold tracking-wide uppercase">
            Comments · {comments.length}
          </h3>
          <ul className="divide-ui-line flex flex-col divide-y">
            {comments.map(thread => {
              const last = lastSaid(thread);

              return (
                <ForYouRow
                  key={thread.id}
                  id={thread.id}
                  icon="fa-regular fa-comment"
                  title={thread.elementId}
                  {...(last ? { said: `${last.who}: ${last.body}` } : {})}
                  at={last?.at ?? 0}
                  onOpen={onOpenThread}
                />
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};

export default ForYou;
