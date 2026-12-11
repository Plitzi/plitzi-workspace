import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';

import BranchPreview from './components/BranchPreview';
import { allChosen, branchUrl } from '../../helpers';

import type { BranchComparison, MergeChoice, BranchSummary } from '@plitzi/sdk-shared/branches';

export type BranchCardProps = { branch: BranchSummary; current: boolean; onChanged: () => void };

type ConflictChoiceProps = {
  conflictKey: string;
  said: string;
  value?: MergeChoice;
  onChoose: (key: string, choice: MergeChoice) => void;
};

/** One conflict of a merge: what both changed, and which stays. */
const ConflictChoice = ({ conflictKey, said, value, onChoose }: ConflictChoiceProps) => {
  const handleChange = useCallback(
    (picked: string) => {
      if (picked === 'branch' || picked === 'main') {
        onChoose(conflictKey, picked);
      }
    },
    [conflictKey, onChoose]
  );

  return (
    <li className="flex flex-col gap-1">
      <span>{said}</span>
      <Select size="xs" aria-label={`Which stays: ${said}`} value={value ?? ''} onChange={handleChange}>
        <option value="">Choose which stays…</option>
        <option value="branch">This branch’s</option>
        <option value="main">The draft’s</option>
      </Select>
    </li>
  );
};

/**
 * A branch: open it, set it beside the draft — what it changes, what the draft changed since (brought in with "Update
 * from the draft"), what both changed (a conflict to choose), the other branches changing the same — ask for its
 * review, merge it once approved, remove it.
 */
const BranchCard = ({ branch, current, onChanged }: BranchCardProps) => {
  const { query, mutate } = useBuilderNetwork();
  const { askFor } = use(ReviewsContext);
  const { openPanel } = use(SidebarPanelContext);
  const [comparison, setComparison] = useState<BranchComparison | undefined>();
  const [choices, setChoices] = useState<Record<string, MergeChoice>>({});
  const [refused, setRefused] = useState<string | undefined>();

  const handleOpen = useCallback(
    () => window.location.assign(branchUrl(window.location.href, branch.name)),
    [branch.name]
  );

  const handleCompare = useCallback(async () => {
    const answer = await query('SpaceBranchCompare', { name: branch.name }, 'network-only', true);
    setComparison(answer.result?.SpaceBranchCompare);
  }, [branch.name, query]);

  const handleChoose = useCallback(
    (key: string, choice: MergeChoice) => setChoices(previous => ({ ...previous, [key]: choice })),
    []
  );

  const handleReview = useCallback(() => {
    askFor({ environment: branch.environment, revision: branch.seq });
    openPanel(REVIEWS_PANEL_ID);
  }, [askFor, branch.environment, branch.seq, openPanel]);

  const handleMerge = useCallback(async () => {
    const answer = await mutate('SpaceBranchMerge', { name: branch.name, choices }, true);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be merged.') : undefined);
    if (!answer.error) {
      onChanged();
    }
  }, [branch.name, choices, mutate, onChanged]);

  const handleUpdate = useCallback(async () => {
    const answer = await mutate('SpaceBranchUpdate', { name: branch.name, choices }, true);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be updated.') : undefined);
    if (answer.error) {
      return;
    }

    // A builder open on the branch reads it again, as the draft's changes made it.
    if (current) {
      window.location.reload();

      return;
    }

    setChoices({});
    setComparison(undefined);
    onChanged();
  }, [branch.name, choices, current, mutate, onChanged]);

  const handleRemove = useCallback(async () => {
    await mutate('SpaceBranchRemove', { name: branch.name }, true);
    onChanged();
  }, [branch.name, mutate, onChanged]);

  return (
    <li className="border-ui-line flex flex-col gap-2 border-b p-3 text-xs">
      <span className="flex items-center gap-2">
        <i className="fa-solid fa-code-branch text-ui-fg-subtle" aria-hidden />
        <span className="min-w-0 grow truncate font-medium">{branch.name}</span>
        {current && <span className="text-primary-600 dark:text-primary-400 text-[10px]">Open here</span>}
      </span>
      <span className="text-ui-fg-subtle">
        @{branch.createdBy.name} · {branch.seq === 1 ? '1 change' : `${String(branch.seq)} changes`}
      </span>
      {branch.previewUrl && <BranchPreview url={branch.previewUrl} />}
      {refused && <Notice tone="caution">{refused}</Notice>}
      {comparison && (
        <div className="flex flex-col gap-2">
          {comparison.lines.length === 0 && <p className="text-ui-fg-subtle">It changes nothing yet.</p>}
          {comparison.lines.length > 0 && (
            <ul className="flex list-disc flex-col gap-0.5 pl-4">
              {comparison.lines.map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          {comparison.overlaps.map(overlap => (
            <Notice key={overlap.name} tone="caution">
              The branch {overlap.name} changes some of the same: {overlap.said.slice(0, 3).join('; ')}. Whichever
              merges second chooses what stays.
            </Notice>
          ))}
          {comparison.behind.length > 0 && (
            <Notice tone="info">
              The draft moved on since this branch was made or last updated —{' '}
              {comparison.behind.length === 1 ? '1 change' : `${String(comparison.behind.length)} changes`}:{' '}
              {comparison.behind.slice(0, 3).join('; ')}. Update it from the draft to work on it as the draft is now.
            </Notice>
          )}
          {comparison.conflicts.length > 0 && (
            <>
              <p className="font-medium">The draft changed the same since — choose which stays:</p>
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
            </>
          )}
          {!comparison.approved && (
            <p className="text-ui-fg-muted">It merges once a review approves it as it is now.</p>
          )}
        </div>
      )}
      <span className="flex flex-wrap justify-end gap-1">
        {!current && (
          <Button size="xs" intent="secondary" onClick={handleOpen}>
            Open
          </Button>
        )}
        <Button size="xs" intent="secondary" onClick={handleCompare}>
          {comparison ? 'Compare again' : 'Compare with the draft'}
        </Button>
        {branch.seq > 0 && (
          <Button size="xs" intent="secondary" onClick={handleReview}>
            Ask for its review
          </Button>
        )}
        <Button size="xs" intent="secondary" onClick={handleRemove}>
          Remove
        </Button>
        {comparison && comparison.behind.length > 0 && (
          <Button
            size="xs"
            intent="secondary"
            disabled={
              !allChosen(
                comparison.conflicts.map(conflict => conflict.key),
                choices
              )
            }
            onClick={handleUpdate}
          >
            Update from the draft
          </Button>
        )}
        {comparison?.approved && (
          <Button
            size="xs"
            disabled={
              !allChosen(
                comparison.conflicts.map(conflict => conflict.key),
                choices
              )
            }
            onClick={handleMerge}
          >
            Merge into the draft
          </Button>
        )}
      </span>
    </li>
  );
};

export default BranchCard;
