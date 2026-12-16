import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useEffect, useRef, useState } from 'react';

import AppContext from '@pmodules/App/AppContext';
import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { BRANCHES_PANEL_ID } from '@pmodules/Branches/helpers';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { agoShort } from '@pmodules/Notifications/helpers';
import InboxContext from '@pmodules/Notifications/InboxContext';

import ClientLink from './components/ClientLink';
import ReviewDecision from './components/ReviewDecision';
import ReviewPeople from './components/ReviewPeople';
import { STATUS_SAID, versionTitle } from '../../helpers';
import ReviewsContext from '../../ReviewsContext';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';
import type { HeaderMenuSection } from '@pmodules/App/components/AppHeader/HeaderMenu';

export type ReviewCardProps = { review: VersionReview; focused: boolean };

/**
 * A review, as a row of a pull request list: what is reviewed — a branch, or a snapshot of an environment — where it
 * stands and who asked; opened, who was asked and where each stands, what the reader may do next — decide, while it
 * is theirs to and the review still open; merge a branch it approved — and the rest in its menu.
 */
const ReviewCard = ({ review, focused }: ReviewCardProps) => {
  const { viewerId, canDecide, withdraw, compare } = use(ReviewsContext);
  const { compareBranch } = use(AppContext);
  const { shareLink } = use(CommentsContext);
  const { openPanel } = use(SidebarPanelContext);
  const card = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(focused);
  const [deciding, setDeciding] = useState(false);
  const [sharing, setSharing] = useState(false);
  const title = versionTitle(review);
  const asked = review.requestedBy.userId === viewerId;
  const live = review.status !== 'withdrawn';
  const stillDeciding = review.status === 'open' || review.status === 'changes-requested';
  const mine = review.verdicts.findLast(entry => !entry.by.guest && entry.by.userId === viewerId);
  // Theirs to decide: named, or one who may approve — never who asked — while the review still decides, once.
  const mayDecide = stillDeciding && canDecide && !asked;
  const decideNow = mayDecide && (mine === undefined || deciding);
  const branch = review.branch;

  const [focusSeen, setFocusSeen] = useState(focused);
  if (focused !== focusSeen) {
    setFocusSeen(focused);
    if (focused) {
      setOpen(true);
    }
  }

  useEffect(() => {
    if (focused) {
      card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focused]);

  const { markReadAbout } = use(InboxContext);

  // A review shown in the panel is read: the notices about it — asked of you, decided — leave the bell.
  useEffect(() => markReadAbout({ reviewId: review.id }), [markReadAbout, review.id]);

  const handleToggle = useCallback(() => setOpen(value => !value), []);

  // A branch is set against the draft where the canvas is, as its card does; a snapshot, in the comparison of versions.
  const handleWithDraft = useCallback(() => {
    if (branch !== undefined) {
      compareBranch(branch);

      return;
    }

    compare({
      from: { environment: review.environment, revision: review.revision },
      to: { environment: 'main' },
      title: `${title} and the draft`
    });
  }, [branch, compare, compareBranch, review.environment, review.revision, title]);

  const handleWithPrevious = useCallback(
    () =>
      compare({
        from: { environment: review.environment, revision: review.revision - 1 },
        to: { environment: review.environment, revision: review.revision },
        title: `${versionTitle({ ...review, revision: review.revision - 1 })} and ${title}`
      }),
    [compare, review, title]
  );

  const handleWithdraw = useCallback(() => void withdraw(review.id), [review.id, withdraw]);

  const handleShare = useCallback(() => {
    if (branch !== undefined) {
      shareLink(branch);
      openPanel(COMMENTS_PANEL_ID);

      return;
    }

    setSharing(true);
  }, [branch, openPanel, shareLink]);

  const handleChangeVerdict = useCallback(() => setDeciding(true), []);

  const handleDecided = useCallback(() => setDeciding(false), []);

  const handleToBranch = useCallback(() => openPanel(BRANCHES_PANEL_ID), [openPanel]);

  const menu: HeaderMenuSection[] = [
    {
      items: [
        ...(branch === undefined && review.revision > 1
          ? [
              {
                id: `review-${review.id}-previous`,
                label: 'Compare with the one before',
                detail: versionTitle({ ...review, revision: review.revision - 1 }),
                icon: 'fa-solid fa-code-compare',
                onSelect: handleWithPrevious
              }
            ]
          : []),
        ...(live && (asked || canDecide)
          ? [
              {
                id: `review-${review.id}-share`,
                label: 'Share with a client…',
                detail: 'A link they comment on, without an account',
                icon: 'fa-solid fa-link',
                onSelect: handleShare
              }
            ]
          : [])
      ]
    },
    {
      items:
        live && (asked || canDecide)
          ? [
              {
                id: `review-${review.id}-withdraw`,
                label: 'Withdraw the review',
                detail: 'Its verdicts are kept; it decides nothing more',
                icon: 'fa-solid fa-ban',
                onSelect: handleWithdraw
              }
            ]
          : []
    }
  ].filter(section => section.items.length > 0);

  return (
    <li
      ref={card}
      className={clsx('border-ui-line border-b text-xs', { 'bg-primary-50 dark:bg-primary-400/10': focused })}
    >
      <button
        type="button"
        aria-expanded={open}
        className="hover:bg-ui-hover flex w-full cursor-pointer items-start gap-2 px-3 py-2.5 text-left"
        onClick={handleToggle}
      >
        <i
          className={clsx(
            'mt-0.5 w-3.5 shrink-0 text-center text-[11px]',
            branch === undefined
              ? 'fa-solid fa-box-archive text-sky-600 dark:text-sky-400'
              : 'fa-solid fa-code-branch text-amber-600 dark:text-amber-400'
          )}
          title={
            branch === undefined
              ? `A snapshot, to publish to ${review.environment}`
              : 'A branch, to merge into the draft'
          }
          aria-hidden
        />
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="min-w-0 grow truncate font-medium">{title}</span>
            <span
              className={clsx(
                'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium',
                STATUS_SAID[review.status].tone
              )}
            >
              {STATUS_SAID[review.status].label}
            </span>
          </span>
          <span className="text-ui-fg-subtle truncate">
            {/* A snapshot is of an environment, to publish there; a branch says itself in its title. */}
            {branch === undefined && <span className="text-ui-fg-muted font-medium">{review.environment} · </span>}
            {asked ? 'You' : `@${review.requestedBy.name}`} asked{' '}
            {review.reviewers.length > 0 ? review.reviewers.map(person => `@${person.name}`).join(', ') : 'the team'} ·{' '}
            {agoShort(review.requestedAt)} ago
          </span>
        </span>
        <i
          className={clsx(
            'fa-solid text-ui-fg-subtle mt-1 shrink-0 text-[9px]',
            open ? 'fa-chevron-down' : 'fa-chevron-right'
          )}
          aria-hidden
        />
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-3 pb-3 pl-8">
          {review.description && <span className="text-ui-fg-muted">{review.description}</span>}
          {review.note && <span className="whitespace-pre-wrap">{review.note}</span>}
          <ReviewPeople review={review} />
          {live && stillDeciding && review.waitingFor.length > 0 && (
            <span className="text-ui-fg-subtle">Waits for {review.waitingFor.join(' and ')}.</span>
          )}
          {/* What the reader does next: decide while it is theirs to; once decided, change it on purpose, never again by a
              form left open as if it waited on them. */}
          {decideNow && <ReviewDecision reviewId={review.id} onDecided={handleDecided} />}
          {mayDecide && !decideNow && (
            <span className="text-ui-fg-subtle flex items-center gap-1.5">
              You{' '}
              {mine?.verdict === 'approved'
                ? 'approved it'
                : mine?.verdict === 'rejected'
                  ? 'rejected it'
                  : 'asked for changes'}
              .
              <button
                type="button"
                className="text-primary-700 dark:text-primary-300 cursor-pointer hover:underline"
                onClick={handleChangeVerdict}
              >
                Change your verdict
              </button>
            </span>
          )}
          {review.status === 'approved' && branch !== undefined && (
            <span className="flex items-center gap-2 rounded-md bg-emerald-50 px-2.5 py-2 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
              <i className="fa-solid fa-circle-check shrink-0" aria-hidden />
              <span className="min-w-0 grow">Approved as it is now: it can be merged.</span>
              <Button size="xs" intent="secondary" onClick={handleToBranch}>
                Go to the branch
              </Button>
            </span>
          )}
          {sharing && <ClientLink reviewId={review.id} />}
          <span className="flex items-center gap-1.5">
            <Button size="xs" intent="secondary" onClick={handleWithDraft}>
              <i className="fa-solid fa-code-compare text-[10px]" aria-hidden /> Compare with the draft
            </Button>
            {menu.length > 0 && (
              <span className="ml-auto">
                <HeaderMenu
                  id={`review-${review.id}-menu`}
                  label={`More for ${title}`}
                  trigger={<i className="fa-solid fa-ellipsis" aria-hidden />}
                  triggerClassName="text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex h-6 w-6 cursor-pointer items-center justify-center rounded"
                  align="end"
                  sections={menu}
                />
              </span>
            )}
          </span>
        </div>
      )}
    </li>
  );
};

export default ReviewCard;
