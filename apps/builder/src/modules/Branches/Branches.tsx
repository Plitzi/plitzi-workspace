import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Input from '@plitzi/plitzi-ui/Input';
import clsx from 'clsx';
import { use, useCallback, useEffect, useMemo, useState } from 'react';

import { branchNameFrom } from '@plitzi/sdk-shared/branches';
import Notice from '@pmodules/App/components/Notice';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import { refusalOf } from '@pmodules/Comments/helpers';
import useActivityAdded from '@pmodules/Network/hooks/useActivityAdded';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import BranchHoldContext from '@pmodules/Reviews/BranchHoldContext';

import { branchClosed, isBranchClosed } from './closedBranches';
import BranchCard from './components/BranchCard';
import BranchesIntro from './components/BranchesIntro';
import BranchFilter from './components/BranchFilter';
import BranchGraph from './components/BranchGraph';
import BranchPill from './components/BranchPill';
import { branchesShown, branchGraph, branchUrl, DRAFT_CHANGES_SHOWN } from './helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';
import type { TCollaborationTool, TSpaceActivity } from '@plitzi/sdk-shared/network';
import type { SubmitEvent } from 'react';

/** The draft's latest changes, and whether it has older ones than these. */
const draftChangesOf = (response: { SpaceActivity: TSpaceActivity } | undefined) => ({
  changes: (response?.SpaceActivity.items ?? []).flatMap(item =>
    item.kind === 'change'
      ? [{ seq: item.seq, at: item.at, by: item.author.name, summary: item.summary, reason: item.reason ?? null }]
      : []
  ),
  more: (response?.SpaceActivity.nextBefore ?? null) !== null
});

/** What the panel reads again as it happens: a change of the draft or of a branch, and a branch's life. */
const LIVE_KINDS = ['change', 'branch'] as const;

const branchesOf = (response: { SpaceBranches: { branches: BranchSummary[]; gate: TCollaborationTool } } | undefined) =>
  response?.SpaceBranches;

/**
 * The space's branches, for whoever has never met one: what a branch is, drawn, until the first is made; then the
 * draft and its branches as a graph, each where it was made, its changes, and where it was merged — and, under it, the
 * branch picked: its way to the draft with the one thing to do next. Which one this builder is on, and the way back.
 */
const Branches = () => {
  const { mutate, place, subscriptionManager } = useBuilderNetwork();
  const { data, mutate: refresh } = useGraphQL('SpaceBranches', branchesOf, undefined, { revalidateOnMount: true });
  const [name, setName] = useState('');
  const called = branchNameFrom(name);
  const [making, setMaking] = useState(false);
  const [refused, setRefused] = useState<string | undefined>();
  const here = place.branch;
  const { review: holding } = use(BranchHoldContext);
  const [picked, setPicked] = useState<string | undefined>();
  // The row of the graph opened to what it changed: one at a time, closed by asking again.
  const [opened, setOpened] = useState<string | undefined>();
  // The branch shown alone, its whole line: for a long history, or one the graph left out.
  const [only, setOnly] = useState<string | undefined>();
  const all = useMemo(() => data?.branches ?? [], [data?.branches]);
  const { shown, hidden } = useMemo(
    () => branchesShown(all, { ...(only ? { only } : {}), ...(here ? { here } : {}) }),
    [all, here, only]
  );
  const oldest = shown.reduce<number | undefined>(
    (at, branch) => Math.min(at ?? branch.createdAt, branch.createdAt),
    undefined
  );
  const { data: draft, mutate: refreshDraft } = useGraphQL(
    'SpaceActivity',
    draftChangesOf,
    { kinds: ['change'], limit: DRAFT_CHANGES_SHOWN, since: oldest ?? 0, environment: null },
    { revalidateOnMount: true }
  );
  // Compact folds each branch's changes into one row, as a version-control tool folds a branch: kept per person.
  const [compact, setCompact] = useStorage('builder-state.branches.compact', false, 'localStorage', false);
  const graph = useMemo(
    () => branchGraph(shown, draft?.changes ?? [], { more: draft?.more ?? false, compact }),
    [compact, draft, shown]
  );
  // The branch the card under the graph is about: the one picked, else the one this builder is on, else the latest open —
  // never one this tab knows closed while the list still says it open.
  const cardable = shown.filter(branch => branch.merged !== undefined || !isBranchClosed(branch));
  const selected =
    cardable.find(branch => branch.name === picked) ??
    cardable.find(branch => branch.name === here) ??
    cardable.find(branch => !branch.merged);

  // Read again whenever anyone changes the draft or a branch, or makes, merges or removes one — on whatever this builder
  // is open: the graph and the picked branch's comparison follow what everyone does, never a reload.
  const [moved, setMoved] = useState(0);

  const handleMoved = useCallback(() => {
    void refresh();
    void refreshDraft();
    setMoved(count => count + 1);
  }, [refresh, refreshDraft]);

  useActivityAdded(LIVE_KINDS, handleMoved);

  // A branch merged and closed, or removed, by anyone: known closed at once, and the list read again.
  useEffect(
    () =>
      subscriptionManager.subscribe('SPACE_BRANCH_CLOSED', ({ name: closedName, createdAt }) => {
        branchClosed(closedName, createdAt);
        void refresh();
      }),
    [refresh, subscriptionManager]
  );

  const handleName = useCallback((value: string) => setName(value), []);

  const create = useCallback(async () => {
    const answer = await mutate('SpaceBranchCreate', { name: called }, true);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be created.') : undefined);
    if (!answer.error) {
      setName('');
      setMaking(false);
      setPicked(called);
      await refresh();
    }
  }, [called, mutate, refresh]);

  const handleSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (called) {
        void create();
      }
    },
    [called, create]
  );

  const handleMaking = useCallback(() => setMaking(true), []);

  const handleCancel = useCallback(() => {
    setMaking(false);
    setName('');
    setRefused(undefined);
  }, []);

  const handleChanged = useCallback(() => {
    void refresh();
    void refreshDraft();
  }, [refresh, refreshDraft]);

  const handlePick = useCallback((branch: string) => setPicked(branch), []);

  const handleToggleRow = useCallback((key: string) => setOpened(open => (open === key ? undefined : key)), []);

  const handleCompact = useCallback(() => setCompact(!compact), [compact, setCompact]);

  const handleOnly = useCallback((branch: string | undefined) => {
    setOnly(branch);
    setPicked(branch);
  }, []);

  const { go } = use(WorkingPlaceContext);

  const handleDraft = useCallback(() => go(branchUrl(window.location.href, undefined)), [go]);

  return (
    <div className="flex h-full min-h-0 flex-col text-xs">
      {here && (
        <div className="flex shrink-0 items-center gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <i className="fa-solid fa-code-branch" aria-hidden />
          <span className="grow">
            {holding ? (
              <>
                <b>{here}</b> is under review and read-only until its reviewers decide. To change it now, withdraw the
                review in Reviews.
              </>
            ) : (
              <>
                You are on <b>{here}</b>. Your changes stay separate from the draft.
              </>
            )}
          </span>
          <button type="button" className="shrink-0 cursor-pointer font-medium underline" onClick={handleDraft}>
            Back to the draft
          </button>
        </div>
      )}
      {all.length > 0 && !making && (
        <div className="flex shrink-0 flex-col gap-2 px-3 pt-3 pb-2">
          <PanelToolbar
            action={{ label: 'New branch', onClick: handleMaking, disabled: data ? !data.gate.included : true }}
          >
            <span className="flex min-w-0 items-center gap-1">
              <span className="min-w-0 grow">
                <BranchFilter branches={all} {...(only ? { only } : {})} onChange={handleOnly} />
              </span>
              <button
                type="button"
                aria-pressed={compact}
                aria-label="Compact: each branch's changes as one row"
                title={compact ? 'Show the changes inside each branch' : 'Fold the changes inside each branch'}
                className={clsx(
                  'text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex size-7 shrink-0 cursor-pointer items-center justify-center rounded transition-colors',
                  { 'bg-ui-active text-ui-fg': compact }
                )}
                onClick={handleCompact}
              >
                <i className={clsx('fa-solid', compact ? 'fa-layer-group' : 'fa-bars-staggered')} aria-hidden />
              </button>
            </span>
          </PanelToolbar>
          {!only && hidden > 0 && (
            <p className="text-ui-fg-subtle text-[11px]">
              The {shown.length} most active of {all.length} are shown. Pick another above to see it on its own.
            </p>
          )}
        </div>
      )}
      {data && !data.gate.included && (
        <div className="shrink-0 px-3 pb-3">
          <Notice
            tone="info"
            {...(data.gate.upgradeUrl ? { link: { href: data.gate.upgradeUrl, label: 'See the plans' } } : {})}
          >
            Branches are included in {data.gate.requires ?? 'a higher plan'}.
          </Notice>
        </div>
      )}
      {making && (
        <form
          aria-label="New branch"
          className="border-ui-line flex shrink-0 flex-col gap-2 border-b p-3"
          onSubmit={handleSubmit}
        >
          <Input size="xs" label="Name of the branch" placeholder="Spring menu" value={name} onChange={handleName} />
          <p className="text-ui-fg-subtle text-[11px]">
            {called && called !== name && (
              <>
                It will be called <b className="text-ui-fg">{called}</b>.{' '}
              </>
            )}
            It starts as a copy of the current draft.
          </p>
          {refused && <Notice tone="caution">{refused}</Notice>}
          <span className="flex justify-end gap-1">
            <Button type="button" size="xs" intent="secondary" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="xs" type="submit" disabled={!called}>
              Create branch
            </Button>
          </span>
        </form>
      )}
      {all.length === 0 && !making && (
        <div className="flex flex-col items-center pb-4">
          <BranchesIntro />
          <Button size="sm" disabled={data ? !data.gate.included : true} onClick={handleMaking}>
            <i className="fa-solid fa-plus text-[10px]" aria-hidden /> Try a change separately
          </Button>
        </div>
      )}
      {shown.length > 0 && (
        <div className="min-h-48 flex-1 overflow-y-auto pb-2">
          {/* Drawn again as it is narrowed to one branch, or folded: the graph comes in anew, not a jump. */}
          <BranchGraph
            key={`${only ?? 'all'}:${String(compact)}`}
            graph={graph}
            {...(selected ? { selected: selected.name } : {})}
            {...(here ? { here } : {})}
            {...(opened ? { open: opened } : {})}
            onSelect={handlePick}
            onToggle={handleToggleRow}
          />
        </div>
      )}
      {selected && !selected.merged && (
        <div
          key={selected.name}
          className="border-ui-line bg-ui-raised motion-safe:animate-branch-card-in max-h-[45%] shrink-0 overflow-y-auto border-y p-3"
        >
          <BranchCard
            key={selected.name}
            branch={selected}
            tone={graph.toneOf[selected.name]}
            current={selected.name === here}
            moved={moved}
            onChanged={handleChanged}
          />
        </div>
      )}
      {selected?.merged && (
        <div className="border-ui-line bg-ui-raised flex shrink-0 flex-col gap-1.5 border-y p-3">
          <BranchPill name={selected.name} tone={graph.toneOf[selected.name]} />
          <p className="text-ui-fg-muted">
            Merged into the draft by @{selected.merged.by}, {new Date(selected.merged.at).toLocaleDateString()} —{' '}
            {selected.changes.length === 1 ? '1 change' : `${String(selected.changes.length)} changes`}. Its comments
            are now on the draft.
          </p>
        </div>
      )}
    </div>
  );
};

export default Branches;
