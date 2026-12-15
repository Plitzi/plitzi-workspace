import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import clsx from 'clsx';
import { use, useCallback, useEffect, useRef, useState } from 'react';

import AppContext from '@pmodules/App/AppContext';
import Notice from '@pmodules/App/components/Notice';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';

import BranchPill from '../BranchPill';
import BranchPreview from './components/BranchPreview';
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
import type { ChangeEvent } from 'react';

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
 * the merge — with the one thing to do next; what the draft changed meanwhile and what both changed (a choice); the
 * link to show it to a client; and, folded, what it changes and the way to remove it.
 */
const BranchCard = ({ branch, tone, current, moved = 0, onChanged }: BranchCardProps) => {
  const { query, mutate } = useBuilderNetwork();
  const { askFor, reviews, focusReview } = use(ReviewsContext);
  const { openPanel } = use(SidebarPanelContext);
  const { go, reload } = use(WorkingPlaceContext);
  const [comparison, setComparison] = useState<BranchComparison | undefined>();
  const [choices, setChoices] = useState<Record<string, MergeChoice>>({});
  const [refused, setRefused] = useState<string | undefined>();
  // Closed by its merge unless kept open, to go on and merge again what it changes next — as in git.
  const [close, setClose] = useState(true);
  // Merged and closed, or removed, from this card: no branch to compare any more — the space moving on as the list is
  // read again asked for its comparison all the same, and was answered 404.
  const gone = useRef(false);
  const [details, setDetails] = useState(false);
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
    if (gone.current) {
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

  const handleMerge = useCallback(async () => {
    const answer = await mutate('SpaceBranchMerge', { name: branch.name, choices, close }, true);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be merged.') : undefined);
    if (!answer.error) {
      gone.current = close;
      setChoices({});
      onChanged();
    }
  }, [branch.name, choices, close, mutate, onChanged]);

  const handleClose = useCallback((event: ChangeEvent<HTMLInputElement>) => setClose(event.target.checked), []);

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

  const handleKeep = useCallback(() => setRemoving(false), []);

  const handleRemove = useCallback(async () => {
    gone.current = true;
    await mutate('SpaceBranchRemove', { name: branch.name }, true);
    onChanged();
  }, [branch.name, mutate, onChanged]);

  return (
    <section aria-label={`The branch ${branch.name}`} className="flex flex-col gap-3 text-xs">
      <span className="flex items-center gap-2">
        <BranchPill name={branch.name} tone={tone} />
        {current && (
          <span className="text-primary-600 dark:text-primary-300 text-[10px] font-semibold">YOU ARE HERE</span>
        )}
        {!removing && (
          <button
            type="button"
            className="ml-auto flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
            onClick={handleAskRemove}
          >
            <i className="fa-regular fa-trash-can text-[10px]" aria-hidden />
            Remove
          </button>
        )}
      </span>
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
      <span className="text-ui-fg-subtle -mt-2">
        @{branch.createdBy.name}
        {changes !== undefined &&
          ` · ${changes === 0 ? ((branch.merges?.length ?? 0) > 0 ? 'nothing new since its merge' : 'no changes yet') : changes === 1 ? '1 change' : `${String(changes)} changes`}`}
      </span>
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
          The draft moved on since — {behind === 1 ? '1 change' : `${String(behind)} changes`}. Update the branch from
          the draft to work on it as the draft is now.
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
      {branch.previewUrl && <BranchPreview branch={branch.name} url={branch.previewUrl} onCompare={handleCompare} />}
      {refused && <Notice tone="caution">{refused}</Notice>}
      <span className="flex flex-wrap items-center justify-end gap-1">
        <button
          type="button"
          aria-expanded={details}
          className="text-ui-fg-muted hover:text-ui-fg mr-auto flex cursor-pointer items-center gap-1"
          onClick={handleDetails}
        >
          <i className={clsx('fa-solid text-[9px]', details ? 'fa-chevron-down' : 'fa-chevron-right')} aria-hidden />
          What it changes
        </button>
        {!current && (
          <Button size="xs" intent={sentBack || step === 'empty' ? 'primary' : 'secondary'} onClick={handleOpen}>
            {sentBack || step === 'empty' ? 'Open and change it' : 'Open'}
          </Button>
        )}
        {behind > 0 && step !== 'review' && (
          <Button size="xs" intent="secondary" disabled={!chosen} onClick={handleUpdate}>
            Update from the draft
          </Button>
        )}
        {/* Sent back, it is asked again once changed: its card then says Ask for review. */}
        {step === 'changes' && (
          <Button size="xs" onClick={handleReview}>
            Ask for review
          </Button>
        )}
        {step === 'review' && (
          <Button size="xs" intent="secondary" onClick={handleSeeReview}>
            Waiting for review
          </Button>
        )}
        {step === 'approved' && (
          <>
            <Checkbox
              size="xs"
              id={`close-branch-${branch.name}`}
              label="Close the branch"
              checked={close}
              onChange={handleClose}
            />
            <Button size="xs" disabled={!chosen || !comparison?.approved} onClick={handleMerge}>
              Merge into the draft
            </Button>
          </>
        )}
      </span>
      {details && (
        <div className="border-ui-line flex flex-col gap-2 border-t pt-2">
          {comparison && comparison.lines.length === 0 && <p className="text-ui-fg-subtle">It changes nothing yet.</p>}
          {comparison && comparison.lines.length > 0 && (
            <ul className="flex list-disc flex-col gap-0.5 pl-4">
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
        </div>
      )}
    </section>
  );
};

export default BranchCard;
