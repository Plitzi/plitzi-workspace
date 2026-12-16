import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useEffect, useState } from 'react';

import AppContext from '@pmodules/App/AppContext';
import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';
import Notice from '@pmodules/App/components/Notice';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';

import { branchClosed, isBranchClosed } from '../../closedBranches';
import BranchPill from '../BranchPill';
import BranchSteps from './components/BranchSteps';
import ConflictChoice from './components/ConflictChoice';
import {
  allChosen,
  branchStepOf,
  mergedAsItIs,
  branchUrl,
  overlapsNamed,
  overlapsSaid,
  reviewOfBranch,
  sentBackBy
} from '../../helpers';

import type { LaneTone } from '../../helpers';
import type { BranchComparison, MergeChoice, BranchSummary } from '@plitzi/sdk-shared/branches';
import type { HeaderMenuSection } from '@pmodules/App/components/AppHeader/HeaderMenu';

/** A button on the caution notice, as plain against its amber as the notice's words. */
const ON_CAUTION =
  'rounded-md border border-amber-600 bg-amber-500 px-2.5 py-1 font-semibold text-amber-950 hover:bg-amber-400 disabled:opacity-50 dark:border-amber-300 dark:bg-amber-400 dark:hover:bg-amber-300';

export type BranchCardProps = {
  branch: BranchSummary;
  tone: LaneTone;
  current: boolean;
  /** Counts what anyone did on the space since the panel opened: the comparison with the draft is read again on it. */
  moved?: number;
  onChanged: () => void;
};

/**
 * A branch, as a person follows it: where it is on its way to the draft — its changes, their review, the approval,
 * the merge — with the one thing to do next, alone and whole-width; what the draft changed meanwhile, with the way to
 * bring it in, and what both changed (a choice); then the two ways to look at it — open it, or see it beside the draft.
 * The rest — its preview in a tab, a link for a client, removing it — is in its menu; what it changes, under its count.
 */
const BranchCard = ({ branch, tone, current, moved = 0, onChanged }: BranchCardProps) => {
  const { query, mutate } = useBuilderNetwork();
  const { askFor, reviews, focusReview } = use(ReviewsContext);
  const { openPanel } = use(SidebarPanelContext);
  const { go, reload } = use(WorkingPlaceContext);
  const [comparison, setComparison] = useState<BranchComparison | undefined>();
  const [choices, setChoices] = useState<Record<string, MergeChoice>>({});
  const [refused, setRefused] = useState<string | undefined>();
  const [details, setDetails] = useState(false);
  // A client link is made where every review link is: in Comments, on its Review links, the branch chosen.
  const { plan, shareLink } = use(CommentsContext);
  const shareable = branch.previewUrl !== undefined && (plan?.reviewLinks.included ?? true);
  // Removing is asked once more, in place: it takes the branch's work and comments with it.
  const [removing, setRemoving] = useState(false);
  // The branch set against the draft in the preview, in the canvas's place: the page open in it first.
  const { compareBranch } = use(AppContext);
  const handleCompare = useCallback(() => compareBranch(branch.name), [branch.name, compareBranch]);
  const review = reviewOfBranch(branch, reviews);
  const changes = comparison ? comparison.lines.length : undefined;
  // Changed and put back, or all of it in the draft already, it brings nothing, as one never changed: nothing to
  // review, nor to merge — the server refuses both all the same.
  const alreadyInDraft = changes !== 0 && comparison?.alreadyInDraft === true;
  const lastMerge = mergedAsItIs(branch);
  const step = lastMerge ? 'merged' : changes === 0 || alreadyInDraft ? 'empty' : branchStepOf(branch.seq, review);
  const sentBack = sentBackBy(review);
  const conflictKeys = comparison?.conflicts.map(conflict => conflict.key) ?? [];
  const chosen = allChosen(conflictKeys, choices);
  const behind = comparison?.behind.length ?? 0;

  // Set beside the draft as it shows: whether the draft moved on, and what both changed, without being asked.
  useEffect(() => {
    // Closed — here, or by anyone, as this tab heard it: no branch to compare any more.
    if (isBranchClosed(branch.name)) {
      return undefined;
    }

    let live = true;
    void query('SpaceBranchCompare', { name: branch.name }, 'network-only', true).then(answer => {
      if (live) {
        setComparison(answer.result?.SpaceBranchCompare);
      }
    });

    return () => {
      live = false;
    };
    // `moved`: the draft moving on changes what is behind and what both changed — read again with it.
  }, [branch.name, branch.seq, moved, query]);

  const handleOpen = useCallback(() => go(branchUrl(window.location.href, branch.name)), [branch.name, go]);

  const handleDetails = useCallback(() => setDetails(open => !open), []);

  const handleChoose = useCallback(
    (key: string, choice: MergeChoice) => setChoices(previous => ({ ...previous, [key]: choice })),
    []
  );

  const handleReview = useCallback(() => {
    askFor({ environment: branch.environment, branch: branch.name, revision: branch.seq });
    openPanel(REVIEWS_PANEL_ID);
  }, [askFor, branch.environment, branch.name, branch.seq, openPanel]);

  const handleSeeReview = useCallback(() => {
    if (review) {
      focusReview(review.id);
    }

    openPanel(REVIEWS_PANEL_ID);
  }, [focusReview, openPanel, review]);

  // Merged and closed, or merged and kept open — to go on, and merge again what it changes next, as in git.
  const merge = useCallback(
    async (close: boolean) => {
      const answer = await mutate('SpaceBranchMerge', { name: branch.name, choices, close }, true);
      setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be merged.') : undefined);
      if (!answer.error) {
        if (close) {
          branchClosed(branch.name);
        }

        setChoices({});
        onChanged();
      }
    },
    [branch.name, choices, mutate, onChanged]
  );

  const handleMergeClose = useCallback(() => void merge(true), [merge]);

  const handleMergeOpen = useCallback(() => void merge(false), [merge]);

  const handleUpdate = useCallback(async () => {
    const answer = await mutate('SpaceBranchUpdate', { name: branch.name, choices }, true);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be updated.') : undefined);
    if (answer.error) {
      return;
    }

    // A builder open on the branch reads it again, as the draft's changes made it.
    if (current) {
      reload();

      return;
    }

    setChoices({});
    onChanged();
  }, [branch.name, choices, current, mutate, onChanged, reload]);

  const handleAskRemove = useCallback(() => setRemoving(true), []);

  const handleShare = useCallback(() => {
    shareLink(branch.name);
    openPanel(COMMENTS_PANEL_ID);
  }, [branch.name, openPanel, shareLink]);

  const handleKeep = useCallback(() => setRemoving(false), []);

  const handleRemove = useCallback(async () => {
    branchClosed(branch.name);
    await mutate('SpaceBranchRemove', { name: branch.name }, true);
    onChanged();
  }, [branch.name, mutate, onChanged]);

  const changesSaid =
    changes === undefined
      ? undefined
      : changes === 0
        ? (branch.merges?.length ?? 0) > 0
          ? 'nothing new since its merge'
          : 'no changes yet'
        : changes === 1
          ? '1 change'
          : `${String(changes)} changes`;
  // What is done next, the one button that stands out: to change it, have it reviewed, wait on that, or merge it.
  const opensNext = !current && (step === 'empty' || step === 'merged' || sentBack !== undefined);
  const menu: HeaderMenuSection[] = [
    {
      items: [
        ...(branch.previewUrl
          ? [
              {
                id: `branch-${branch.name}-preview`,
                label: 'Preview in a new tab',
                detail: 'The branch as it is now, over the draft’s code and data',
                icon: 'fa-solid fa-arrow-up-right-from-square',
                onSelect: () => window.open(branch.previewUrl, '_blank', 'noopener,noreferrer')
              }
            ]
          : []),
        ...(shareable
          ? [
              {
                id: `branch-${branch.name}-share`,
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
      items: [
        {
          id: `branch-${branch.name}-remove`,
          label: 'Remove the branch',
          detail: 'Its changes and its comments go with it',
          icon: 'fa-regular fa-trash-can',
          onSelect: handleAskRemove
        }
      ]
    }
  ].filter(section => section.items.length > 0);

  return (
    <section aria-label={`The branch ${branch.name}`} className="flex flex-col gap-3 text-xs">
      <span className="flex min-w-0 items-center gap-2">
        <BranchPill name={branch.name} tone={tone} />
        {current && (
          <span className="text-primary-600 dark:text-primary-300 shrink-0 text-[10px] font-semibold">
            YOU ARE HERE
          </span>
        )}
        <span className="ml-auto shrink-0">
          <HeaderMenu
            id={`branch-${branch.name}-menu`}
            label={`More for ${branch.name}`}
            trigger={<i className="fa-solid fa-ellipsis" aria-hidden />}
            triggerClassName="text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex h-6 w-6 cursor-pointer items-center justify-center rounded"
            align="end"
            sections={menu}
          />
        </span>
      </span>
      <span className="text-ui-fg-subtle -mt-2 flex items-center gap-1">
        @{branch.createdBy.name}
        {changesSaid !== undefined && ' · '}
        {changesSaid !== undefined &&
          (changes ? (
            <button
              type="button"
              aria-expanded={details}
              title={details ? 'Hide what it changes' : 'Show what it changes'}
              className="hover:text-ui-fg flex cursor-pointer items-center gap-1 underline-offset-2 hover:underline"
              onClick={handleDetails}
            >
              {changesSaid}
              <i
                className={clsx('fa-solid text-[8px]', details ? 'fa-chevron-down' : 'fa-chevron-right')}
                aria-hidden
              />
            </button>
          ) : (
            changesSaid
          ))}
      </span>
      {details && comparison && comparison.lines.length > 0 && (
        <ul className="border-ui-line -mt-1 flex list-disc flex-col gap-0.5 border-l pl-5">
          {comparison.lines.map(line => {
            // The draft has it already, made the same there: merging it changes nothing.
            const had = comparison.inDraft.includes(line);

            return (
              <li key={line} className={clsx({ 'text-ui-fg-subtle': had })}>
                {line}
                {had && (
                  <span className="text-ui-fg-subtle bg-ui-hover ml-1.5 rounded px-1 text-[10px]">
                    already in the draft
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {removing && (
        <div className="motion-safe:animate-branch-card-in flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-2 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <span>
            Remove <b>{branch.name}</b>? Its changes, its client link and the comments on it go with it — this cannot be
            undone.
          </span>
          <span className="flex justify-end gap-1">
            <Button size="xs" intent="secondary" onClick={handleKeep}>
              Keep it
            </Button>
            <Button size="xs" intent="danger" onClick={handleRemove}>
              Remove the branch
            </Button>
          </span>
        </div>
      )}
      <BranchSteps step={step} />
      {lastMerge && (
        <p className="text-ui-fg-muted text-[11px]">
          Merged into the draft by @{lastMerge.by}, {new Date(lastMerge.at).toLocaleDateString()}. It stays open: change
          it further, and its new changes are reviewed and merged on their own.
        </p>
      )}
      {step === 'empty' && branch.seq > 0 && (
        <p className="text-ui-fg-muted text-[11px]">
          {alreadyInDraft
            ? 'The draft has everything it changes already: there is nothing to review or merge — remove it, or change it further.'
            : (branch.merges?.length ?? 0) > 0
              ? 'Nothing new since its last merge: change it further to review and merge it again.'
              : 'What it changed was put back: it changes nothing now, so there is nothing to review or merge.'}
        </p>
      )}
      {sentBack && (
        <Notice tone={step === 'rejected' ? 'danger' : 'caution'}>
          {step === 'rejected' ? `Rejected by @${sentBack.by}` : `@${sentBack.by} asked for changes`}
          {sentBack.note ? `: “${sentBack.note}”` : '.'} Change it, then ask for its review again
          {step === 'rejected' ? ' — or remove the branch.' : '.'}
        </Notice>
      )}
      {behind > 0 && (
        <Notice tone="caution">
          <span className="flex flex-col items-start gap-1.5">
            <span>
              The draft moved on since — {behind === 1 ? '1 change' : `${String(behind)} changes`}. Bring them in to
              work on it as the draft is now.
            </span>
            {step !== 'review' && (
              <Button
                size="xs"
                intent="custom"
                className={ON_CAUTION}
                disabled={!chosen}
                title={chosen ? undefined : 'Choose which stays below first'}
                onClick={handleUpdate}
              >
                Update from the draft
              </Button>
            )}
          </span>
        </Notice>
      )}
      {comparison && comparison.conflicts.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="font-medium">Both changed the same — choose which stays:</p>
          <ul className="flex flex-col gap-2">
            {comparison.conflicts.map(conflict => (
              <ConflictChoice
                key={conflict.key}
                conflictKey={conflict.key}
                said={conflict.said}
                {...(Object.hasOwn(choices, conflict.key) ? { value: choices[conflict.key] } : {})}
                onChoose={handleChoose}
              />
            ))}
          </ul>
        </div>
      )}
      {/* Some of it, not all: the rest is what it brings. All of it reads as a branch that changes nothing. */}
      {comparison && !alreadyInDraft && comparison.inDraft.length > 0 && (
        <p className="text-ui-fg-muted flex min-w-0 items-center gap-1.5 text-[11px]">
          <i className="fa-solid fa-equals shrink-0 text-[10px]" aria-hidden />
          <span className="min-w-0">
            {comparison.inDraft.length === 1
              ? '1 of its changes the draft has already, made the same: merging it changes nothing there.'
              : `${String(comparison.inDraft.length)} of its changes the draft has already, made the same: merging them changes nothing there.`}
          </span>
        </p>
      )}
      {comparison && comparison.overlaps.length > 0 && (
        <p
          className="text-ui-fg-muted flex min-w-0 items-center gap-1.5 text-[11px]"
          title={overlapsNamed(comparison.overlaps.map(overlap => overlap.name))}
        >
          <i className="fa-solid fa-code-compare shrink-0 text-[10px] text-sky-600 dark:text-sky-400" aria-hidden />
          <span className="min-w-0 truncate">{overlapsSaid(comparison.overlaps.map(overlap => overlap.name))}</span>
        </p>
      )}
      {refused && <Notice tone="caution">{refused}</Notice>}
      {/* The next step, alone and whole-width: what to do now. */}
      {opensNext && (
        <Button size="sm" className="w-full" onClick={handleOpen}>
          Open and change it
        </Button>
      )}
      {!opensNext && step === 'changes' && (
        <Button size="sm" className="w-full" onClick={handleReview}>
          Ask for review
        </Button>
      )}
      {step === 'review' && (
        <Button size="sm" intent="secondary" className="w-full" onClick={handleSeeReview}>
          Waiting for review — see it
        </Button>
      )}
      {step === 'approved' && (
        <span className="flex flex-col gap-1">
          <span className="grid grid-cols-2 gap-1.5">
            <Button
              size="sm"
              className="w-full"
              title="Merge it into the draft, and close the branch"
              disabled={!chosen || !comparison?.approved}
              onClick={handleMergeClose}
            >
              Merge & close
            </Button>
            <Button
              size="sm"
              intent="secondary"
              className="w-full"
              title="Merge it into the draft, and keep the branch to go on"
              disabled={!chosen || !comparison?.approved}
              onClick={handleMergeOpen}
            >
              Merge
            </Button>
          </span>
          <span className="text-ui-fg-subtle text-[11px]">
            Merge keeps the branch open, to go on and merge what it changes next.
          </span>
        </span>
      )}
      {/* Then the two ways to look at it: work on it, or see it beside the draft. */}
      {((!current && !opensNext) || (branch.previewUrl && changes !== 0)) && (
        <span className="grid auto-cols-fr grid-flow-col gap-1.5">
          {!current && !opensNext && (
            <Button size="sm" intent="secondary" className="w-full" onClick={handleOpen}>
              <i className="fa-solid fa-pen-to-square text-[11px]" aria-hidden /> Open
            </Button>
          )}
          {branch.previewUrl && changes !== 0 && (
            <Button size="sm" intent="secondary" className="w-full" onClick={handleCompare}>
              <i className="fa-solid fa-code-compare text-[11px]" aria-hidden /> See changes
            </Button>
          )}
        </span>
      )}
    </section>
  );
};

export default BranchCard;
