import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback } from 'react';

import AppContext from '@pmodules/App/AppContext';
import ChangedElements from '@pmodules/Branches/components/BranchCompare/ChangedElements';
import ChangeList from '@pmodules/Branches/components/BranchCompare/ChangeList';
import { compareAddressOf } from '@pmodules/Branches/components/BranchCompare/compare';
import CompareControls from '@pmodules/Branches/components/BranchCompare/CompareControls';
import useComparedPath from '@pmodules/Branches/components/BranchCompare/useComparedPath';
import BranchPill from '@pmodules/Branches/components/BranchPill';
import useOpenBranches from '@pmodules/Branches/hooks/useOpenBranches';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';

type BranchRowProps = {
  branch: BranchSummary;
  tone: Parameters<typeof BranchPill>[0]['tone'];
  active: boolean;
  onCompare: (branch?: string) => void;
};

/** One branch the page can be compared with: pressed, set against the draft in the canvas — pressed again, not. */
const BranchRow = ({ branch, tone, active, onCompare }: BranchRowProps) => {
  const handleClick = useCallback(() => onCompare(active ? undefined : branch.name), [active, branch.name, onCompare]);
  const changes = branch.changes.length;

  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        className={clsx('flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px]', {
          'bg-primary-50 dark:bg-primary-400/15': active,
          'hover:bg-ui-hover': !active
        })}
        onClick={handleClick}
      >
        <BranchPill name={branch.name} tone={tone} />
        <span className="text-ui-fg-subtle grow truncate">
          {changes === 0 ? 'no changes yet' : changes === 1 ? '1 change' : `${String(changes)} changes`}
        </span>
        <span className={clsx('shrink-0', active ? 'text-primary-700 dark:text-primary-200' : 'text-ui-fg-muted')}>
          {active ? 'Comparing' : 'Compare'}
        </span>
      </button>
    </li>
  );
};

/**
 * The open branches the preview's page can be set against: one picked, the canvas shows the draft and the branch side
 * by side, split by a slider or subtracted — each as a visitor gets it at its own address — looked at as said here,
 * and opened in a tab of its own for the whole screen.
 */
const BranchesPane = () => {
  const {
    comparing,
    comparingVersion,
    compareBranch,
    compareView,
    setCompareView,
    compareChanges,
    revealInComparison
  } = use(AppContext);
  const { server } = useBuilderNetwork();
  const path = useComparedPath();

  const handleStop = useCallback(() => compareBranch(undefined), [compareBranch]);

  const handleTab = useCallback(() => {
    if (comparing) {
      window.open(compareAddressOf(server.basePath ?? '', comparing, path), '_blank', 'noopener');
    }
  }, [comparing, path, server.basePath]);
  const { branches, tones, failed } = useOpenBranches();
  // A branch that changes nothing yet looks as the draft does: nothing to compare.
  const comparable = branches?.filter(branch => branch.previewUrl && branch.changes.length > 0) ?? [];

  return (
    <div className="flex flex-col gap-2 text-[11px]">
      {(comparing !== undefined || comparingVersion !== undefined) && (
        <section
          aria-label="How the comparison is looked at"
          className="border-ui-line flex flex-col gap-2 rounded-lg border p-2"
        >
          {comparingVersion && (
            <span className="text-ui-fg flex items-center gap-1.5 font-medium">
              <i className="fa-solid fa-box-archive text-sky-600 dark:text-sky-400" aria-hidden />
              {`${comparingVersion.against?.title ?? 'The draft'} vs ${comparingVersion.version.title}`}
            </span>
          )}
          <CompareControls view={compareView} onView={setCompareView} stacked />
          <span className="flex justify-end gap-1">
            {comparing && (
              <Button size="xs" intent="secondary" onClick={handleTab}>
                Open in a tab
              </Button>
            )}
            <Button size="xs" onClick={handleStop}>
              Stop comparing
            </Button>
          </span>
          {compareView.marked && compareChanges && compareChanges.elements.length > 0 && (
            <div className="border-ui-line border-t pt-2">
              <ChangedElements
                elements={compareChanges.elements}
                here={compareChanges.here}
                onReveal={revealInComparison}
              />
            </div>
          )}
          {compareChanges && compareChanges.lines.length > 0 && (
            <ChangeList lines={compareChanges.lines} className="border-ui-line border-t pt-2" />
          )}
        </section>
      )}
      <p className="text-ui-fg-subtle">
        Set the page against a branch, as a visitor gets each at its own address: the other tabs’ choices are the
        canvas’s, not theirs.
      </p>
      {failed && <p className="text-red-600 dark:text-red-400">The branches could not be read.</p>}
      {!failed && !branches && <p className="text-ui-fg-subtle">Loading…</p>}
      {branches && comparable.length === 0 && <p className="text-ui-fg-subtle">No open branch changes anything yet.</p>}
      <ul className="flex flex-col gap-0.5">
        {comparable.map(branch => (
          <BranchRow
            key={branch.name}
            branch={branch}
            tone={tones[branch.name] ?? 'sky'}
            active={branch.name === comparing}
            onCompare={compareBranch}
          />
        ))}
      </ul>
    </div>
  );
};

export default BranchesPane;
