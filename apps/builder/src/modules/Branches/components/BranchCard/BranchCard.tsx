import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useEffect, useState } from 'react';

import AppContext from '@pmodules/App/AppContext';
import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';
import Notice from '@pmodules/App/components/Notice';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { ReviewsContext } from '@pmodules/Reviews';
import { TestsGate, useTestsGate } from '@pmodules/Tests';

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

/** The button on a caution line of the status, as plain against the card as the line's amber mark. */
const ON_CAUTION =
  'shrink-0 rounded-md border border-amber-600 bg-amber-500 px-2 py-0.5 font-semibold text-amber-950 hover:bg-amber-400 disabled:opacity-50 dark:border-amber-300 dark:bg-amber-400 dark:hover:bg-amber-300';

/** One line of the card's status: its mark, what it says, and what to do about it. */
const STATUS_ROW = 'flex items-start gap-2 px-2.5 py-2';

/** The split button's arrow: the merge's colour, set apart from its label by a line. */
const MERGE_ARROW =
  'bg-primary-500 hover:bg-primary-600 dark:bg-primary-400 dark:hover:bg-primary-500 flex h-full min-h-8 w-8 cursor-pointer items-center justify-center rounded-r-md border-l border-white/30 text-white';

export type BranchCardProps = {
  branch: BranchSummary;
  tone: LaneTone;
  current: boolean;
  /** Counts what anyone did on the space since the panel opened: the comparison with the draft is read again on it. */
  moved?: number;
  onChanged: () => void;
};

/**
 * A branch, as a person follows it, laid out as a merge box: its name with Open and its menu; who made it, how much it
 * changes, See changes (the list of what, opened in place) and Compare (beside the draft); where it is on its way — changes, review, approval, merge — and, a line
 * each, what stands in the way or is worth knowing (the draft moved on, with Update; a conflict, to choose); then the
 * one thing to do next, alone and whole-width — merging a split button, closing the branch or keeping it open. In conflict
 * with the draft, that is updating it, whatever its review said: none covers what a conflict is settled with. Its
 * preview in a tab, a link for a client and removing it are in its menu.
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
  const conflicted = (comparison?.conflicts.length ?? 0) > 0;
  const reviewed = branchStepOf(branch.seq, review);
  const step = lastMerge
    ? 'merged'
    : changes === 0 || alreadyInDraft
      ? 'empty'
      : conflicted && reviewed === 'approved'
        ? 'changes'
        : reviewed;
  const sentBack = sentBackBy(review);
  // On the branch joined with the draft, what merging it leaves: asked once it is on its way in, not while it is changed.
  const gate = useTestsGate(
    comparison !== undefined && !isBranchClosed(branch) && !conflicted && (step === 'review' || step === 'approved')
      ? { branch: branch.name }
      : undefined,
    branch.seq + moved
  );
  const { variables: despiteTests, refresh: refreshTests } = gate;
  const conflictKeys = comparison?.conflicts.map(conflict => conflict.key) ?? [];
  const chosen = allChosen(conflictKeys, choices);
  const behind = comparison?.behind.length ?? 0;

  // Set beside the draft as it shows: whether the draft moved on, and what both changed, without being asked.
  useEffect(() => {
    // Closed — here, or by anyone, as this tab heard it: no branch to compare any more.
    if (isBranchClosed({ name: branch.name, createdAt: branch.createdAt })) {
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
    // `moved`: the draft moving on changes what is behind and what both changed — read again with it. And with its
    // review's standing: approved while the card shows, it may be merged there and then.
  }, [branch.name, branch.createdAt, branch.seq, moved, query, review?.status]);

  const handleOpen = useCallback(() => go(branchUrl(window.location.href, branch.name)), [branch.name, go]);

  const handleDetails = useCallback(() => setDetails(open => !open), []);

  const handleChoose = useCallback(
    (key: string, choice: MergeChoice) => setChoices(previous => ({ ...previous, [key]: choice })),
    []
  );

  const handleReview = useCallback(() => {
    askFor({ environment: branch.environment, branch: branch.name, revision: branch.seq });
    openPanel('reviews');
  }, [askFor, branch.environment, branch.name, branch.seq, openPanel]);

  const handleSeeReview = useCallback(() => {
    if (review) {
      focusReview(review.id);
    }

    openPanel('reviews');
  }, [focusReview, openPanel, review]);

  // Merged and closed, or merged and kept open — to go on, and merge again what it changes next, as in git.
  const merge = useCallback(
    async (close: boolean) => {
      const answer = await mutate('SpaceBranchMerge', { name: branch.name, close, ...despiteTests }, true);
      setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be merged.') : undefined);
      if (answer.error) {
        refreshTests();

        return;
      }

      if (close) {
        branchClosed(branch.name, branch.createdAt);
      }

      onChanged();
    },
    [branch.name, branch.createdAt, despiteTests, mutate, onChanged, refreshTests]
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
    openPanel('comments');
  }, [branch.name, openPanel, shareLink]);

  const handleKeep = useCallback(() => setRemoving(false), []);

  const handleRemove = useCallback(async () => {
    const answer = await mutate('SpaceBranchRemove', { name: branch.name }, true);
    setRemoving(false);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be removed.') : undefined);
    if (!answer.error) {
      branchClosed(branch.name, branch.createdAt);
      onChanged();
    }
  }, [branch.name, branch.createdAt, mutate, onChanged]);

  const changesSaid =
    changes === undefined
      ? undefined
      : changes === 0
        ? (branch.merges?.length ?? 0) > 0
          ? 'nothing new since it was merged'
          : 'no changes yet'
        : changes === 1
          ? '1 change'
          : `${String(changes)} changes`;
  // What is done next, the one button that stands out: to change it, have it reviewed, wait on that, or merge it.
  const opensNext = !current && !conflicted && (step === 'empty' || step === 'merged' || sentBack !== undefined);
  const menu: HeaderMenuSection[] = [
    {
      items: [
        ...(branch.previewUrl
          ? [
              {
                id: `branch-${branch.name}-preview`,
                label: 'Preview in a new tab',
                detail: 'The branch as it is now, with the draft’s code and data',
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
                detail: 'They can comment through the link, without an account',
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
          detail: 'Its changes and comments are deleted too',
          icon: 'fa-regular fa-trash-can',
          onSelect: handleAskRemove
        }
      ]
    }
  ].filter(section => section.items.length > 0);

  // Merging it and keeping it open, the merge's other way: behind the split button's arrow, as a merge box offers its
  // methods — closely related to the main action, and never destructive.
  const mergeWays: HeaderMenuSection[] = [
    {
      items: [
        {
          id: `branch-${branch.name}-merge-open`,
          label: 'Merge and keep the branch open',
          detail: 'Keep working on it and merge again later',
          icon: 'fa-solid fa-code-merge',
          onSelect: handleMergeOpen
        }
      ]
    }
  ];
  const mergeable = comparison?.approved === true && !gate.blocked;
  // What stands in the way of the next step, or is worth knowing first — each a line of the card's status.
  const statusRows = [
    lastMerge !== undefined,
    step === 'empty' && branch.seq > 0,
    behind > 0,
    conflicted,
    comparison !== undefined && !alreadyInDraft && comparison.inDraft.length > 0,
    (comparison?.breaks.length ?? 0) > 0,
    (comparison?.overlaps.length ?? 0) > 0
  ].some(Boolean);

  return (
    <section aria-label={`The branch ${branch.name}`} className="flex flex-col gap-3 text-xs">
      <span className="flex min-w-0 items-center gap-2">
        <BranchPill name={branch.name} tone={tone} />
        {current && (
          <span className="text-primary-600 dark:text-primary-300 shrink-0 text-[11px] font-semibold">
            You are here
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {!current && !opensNext && (
            <Button size="xs" intent="secondary" title={`Work on ${branch.name}`} onClick={handleOpen}>
              <i className="fa-solid fa-pen-to-square text-[10px]" aria-hidden /> Open
            </Button>
          )}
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
      <span className="text-ui-fg-subtle -mt-2 flex flex-wrap items-center gap-x-1">
        <span>@{branch.createdBy.name}</span>
        {changesSaid !== undefined && <span aria-hidden>·</span>}
        {changesSaid !== undefined && <span>{changesSaid}</span>}
        {/* What it changes, a line each — and, apart, the branch set beside the draft, each change outlined there. */}
        {changes !== undefined && changes > 0 && (
          <>
            <span aria-hidden>·</span>
            <button
              type="button"
              aria-expanded={details}
              className="text-primary-700 dark:text-primary-300 flex cursor-pointer items-center gap-1 font-medium underline-offset-2 hover:underline"
              onClick={handleDetails}
            >
              See changes
              <i
                className={clsx('fa-solid text-[8px]', details ? 'fa-chevron-down' : 'fa-chevron-right')}
                aria-hidden
              />
            </button>
          </>
        )}
        {branch.previewUrl && changes !== undefined && changes > 0 && (
          <Button
            size="xs"
            intent="secondary"
            className="ml-auto"
            title="See it beside the draft"
            onClick={handleCompare}
          >
            <i className="fa-solid fa-code-compare text-[10px]" aria-hidden /> Compare
          </Button>
        )}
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
                  <span className="text-ui-fg-subtle bg-ui-hover ml-1.5 rounded px-1 text-[11px]">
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
            Remove <b>{branch.name}</b>? Its changes, client link and comments are deleted too. This cannot be undone.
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
      {sentBack && (
        <Notice tone={step === 'rejected' ? 'danger' : 'caution'}>
          {step === 'rejected' ? `Rejected by @${sentBack.by}` : `@${sentBack.by} asked for changes`}
          {sentBack.note ? `: “${sentBack.note}”` : '.'} Change it, then ask for a new review
          {step === 'rejected' ? ', or remove the branch.' : '.'}
        </Notice>
      )}
      {/* Its status, one line each, as a merge box lists its checks: what to do about each sits on its own line. */}
      {statusRows && (
        <ul className="border-ui-line divide-ui-line flex flex-col divide-y rounded-lg border">
          {lastMerge && (
            <li className={STATUS_ROW}>
              <i
                className="fa-solid fa-code-merge mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden
              />
              <span className="min-w-0 grow">
                Merged by @{lastMerge.by}, {new Date(lastMerge.at).toLocaleDateString()}. Still open: new changes are
                reviewed and merged separately.
              </span>
            </li>
          )}
          {step === 'empty' && branch.seq > 0 && (
            <li className={STATUS_ROW}>
              <i className="fa-solid fa-circle-info text-ui-fg-subtle mt-0.5 shrink-0" aria-hidden />
              <span className="min-w-0 grow">
                {alreadyInDraft
                  ? 'The draft already has all its changes, so there is nothing to review or merge.'
                  : (branch.merges?.length ?? 0) > 0
                    ? 'Nothing new since its last merge. Make a change to review and merge it again.'
                    : 'Its changes were undone, so there is nothing to review or merge.'}
              </span>
            </li>
          )}
          {behind > 0 && (
            <li className={STATUS_ROW}>
              <i className="fa-solid fa-triangle-exclamation mt-0.5 shrink-0 text-amber-500" aria-hidden />
              <span className="min-w-0 grow">
                The draft has moved on: {behind === 1 ? '1 change' : `${String(behind)} changes`} to bring in.
              </span>
              {step !== 'review' && !conflicted && (
                <Button
                  size="xs"
                  intent="custom"
                  className={ON_CAUTION}
                  title="Update the branch from the draft"
                  onClick={handleUpdate}
                >
                  Update
                </Button>
              )}
            </li>
          )}
          {comparison?.conflicts.map(conflict => (
            <li key={conflict.key} className={STATUS_ROW}>
              <i className="fa-solid fa-code-compare mt-0.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden />
              <span className="min-w-0 grow">
                <ConflictChoice
                  conflict={conflict}
                  {...(Object.hasOwn(choices, conflict.key) ? { value: choices[conflict.key] } : {})}
                  onChoose={handleChoose}
                />
              </span>
            </li>
          ))}
          {comparison && comparison.breaks.length > 0 && (
            <li className={STATUS_ROW}>
              <i className="fa-solid fa-link-slash mt-0.5 shrink-0 text-amber-500" aria-hidden />
              <span className="flex min-w-0 grow flex-col gap-1">
                <span>Joined with the draft, this needs fixing — here first, or in the draft afterwards:</span>
                <ul className="flex list-disc flex-col gap-0.5 pl-4">
                  {comparison.breaks.map(line => (
                    <li key={line} className="wrap-anywhere">
                      {line}
                    </li>
                  ))}
                </ul>
              </span>
            </li>
          )}
          {comparison && !alreadyInDraft && comparison.inDraft.length > 0 && (
            <li className={STATUS_ROW}>
              <i className="fa-solid fa-equals text-ui-fg-subtle mt-0.5 shrink-0" aria-hidden />
              <span className="min-w-0 grow">
                {comparison.inDraft.length === 1
                  ? 'The draft already has 1 of its changes: merging will not affect it.'
                  : `The draft already has ${String(comparison.inDraft.length)} of its changes: merging will not affect them.`}
              </span>
            </li>
          )}
          {comparison && comparison.overlaps.length > 0 && (
            <li className={STATUS_ROW} title={overlapsNamed(comparison.overlaps.map(overlap => overlap.name))}>
              <i className="fa-solid fa-code-branch mt-0.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
              <span className="min-w-0 grow truncate">
                {overlapsSaid(comparison.overlaps.map(overlap => overlap.name))}
              </span>
            </li>
          )}
        </ul>
      )}
      {conflicted && (
        <Notice tone="caution">
          {reviewed === 'review' || reviewed === 'approved'
            ? 'It cannot be approved or merged until you choose what to keep. Updating it withdraws its review: ask for a new one afterwards.'
            : 'Choose what to keep and update the branch, then ask for its review.'}
        </Notice>
      )}
      <TestsGate
        standing={gate.standing}
        asking={gate.asking}
        hint="Played on the branch joined with the draft."
        onPlayAgain={gate.playAgain}
        {...(step === 'approved' ? { holds: 'merge', despite: gate.despite, onDespite: gate.onDespite } : {})}
      />
      {refused && <Notice tone="caution">{refused}</Notice>}
      {/* The next step, alone and whole-width: what to do now. */}
      {opensNext && (
        <Button size="sm" className="w-full justify-center" onClick={handleOpen}>
          Open it to make changes
        </Button>
      )}
      {conflicted && (
        <Button
          size="sm"
          className="w-full justify-center"
          disabled={!chosen}
          title={chosen ? 'Bring the draft’s changes in, with what you chose' : 'First choose what to keep, above'}
          onClick={handleUpdate}
        >
          Update the branch
        </Button>
      )}
      {!opensNext && !conflicted && step === 'changes' && (
        <Button size="sm" className="w-full justify-center" onClick={handleReview}>
          Ask for review
        </Button>
      )}
      {!conflicted && step === 'review' && (
        <Button size="sm" intent="secondary" className="w-full justify-center" onClick={handleSeeReview}>
          Under review: open it
        </Button>
      )}
      {step === 'approved' && (
        <span className="flex">
          <Button
            size="sm"
            className="grow justify-center rounded-r-none"
            title="Merge it into the draft, and close the branch"
            disabled={!mergeable}
            onClick={handleMergeClose}
          >
            Merge and close
          </Button>
          <HeaderMenu
            id={`branch-${branch.name}-merge-ways`}
            label="Other ways to merge"
            trigger={<i className="fa-solid fa-chevron-down text-[10px]" aria-hidden />}
            triggerClassName={clsx(MERGE_ARROW, !mergeable && 'pointer-events-none opacity-50')}
            align="end"
            sections={mergeWays}
          />
        </span>
      )}
    </section>
  );
};

export default BranchCard;
