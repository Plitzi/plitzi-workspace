import { ELEMENT_TOOLS_PANEL_ID } from '@pmodules/Builder/panel';

import type { BranchChange, BranchSummary, MergeChoice, WorkingPlace } from '@plitzi/sdk-shared/branches';
import type { ChangeKind } from '@plitzi/sdk-shared/history';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';

/** The Branches panel's id among the sidebar's panels. */
export const BRANCHES_PANEL_ID = 'branches';

/**
 * The builder's address on a branch — or on the draft, for none: this address, its `branch` set or taken out, and any
 * other environment it named left: a branch is of the draft.
 */
export const branchUrl = (href: string, name: string | undefined): string => {
  const url = new URL(href);
  url.searchParams.delete('environment');
  if (name) {
    url.searchParams.set('branch', name);
  } else {
    url.searchParams.delete('branch');
  }

  return url.toString();
};

/**
 * The builder's address on a place of the space — an environment (`?environment=`, left out for the draft) and a branch
 * of it (`?branch=`): where whoever follows a collaborator goes with them.
 */
export const placeUrl = (href: string, { environment, branch }: WorkingPlace): string => {
  const url = new URL(branchUrl(href, branch));
  if (environment === 'main') {
    url.searchParams.delete('environment');
  } else {
    url.searchParams.set('environment', environment);
  }

  return url.toString();
};

/** Whether every conflict has its choice: what a merge waits for. */
export const allChosen = (keys: readonly string[], choices: Readonly<Record<string, MergeChoice>>): boolean =>
  keys.every(key => Object.hasOwn(choices, key));

/** How a branch the builder was on stopped being one: merged or removed by someone, or found gone as it opened. */
export type BranchClosed = { name: string; how: 'merged' | 'removed' | 'gone'; by?: string };

const CLOSED_PARAMS = ['branchClosed', 'branchHow', 'branchBy'] as const;

/** The draft's address, carrying why the builder left the branch — said once it opens there. */
export const draftUrlAfter = (href: string, { name, how, by }: BranchClosed): string => {
  const url = new URL(branchUrl(href, undefined));
  url.searchParams.set('branchClosed', name);
  url.searchParams.set('branchHow', how);
  if (by) {
    url.searchParams.set('branchBy', by);
  }

  return url.toString();
};

/** Why the builder came back to the draft, said — and the address without it — or nothing when it did not. */
export const closedNotice = (href: string): { text: string; href: string } | undefined => {
  const url = new URL(href);
  const name = url.searchParams.get('branchClosed');
  const how = url.searchParams.get('branchHow');
  const by = url.searchParams.get('branchBy');
  if (!name) {
    return undefined;
  }

  CLOSED_PARAMS.forEach(param => url.searchParams.delete(param));
  const who = by ? ` by @${by}` : '';
  const text =
    how === 'merged'
      ? `The branch ${name} was merged into the draft${who}. You are on the draft now.`
      : how === 'removed'
        ? `The branch ${name} was removed${who}. You are on the draft now.`
        : `The branch ${name} is no longer open. It was merged or removed. You are on the draft now.`;

  return { text, href: url.toString() };
};

/**
 * Where a branch is on its way to the draft, as a person reads it: nothing changed yet, changed, put to review (read
 * only meanwhile), changes asked there, rejected, approved as it is now — what its card's steps mark and its one main
 * action follows.
 */
export type BranchStep = 'empty' | 'changes' | 'asked' | 'review' | 'rejected' | 'approved' | 'merged';

export const BRANCH_STEPS: readonly { id: 'changes' | 'review' | 'approved' | 'merged'; label: string }[] = [
  { id: 'changes', label: 'Changes' },
  { id: 'review', label: 'Review' },
  { id: 'approved', label: 'Approved' },
  { id: 'merged', label: 'Merged' }
];

/** The review of a branch as it is now — at its latest change — none withdrawn. */
export const reviewOfBranch = (
  branch: Pick<BranchSummary, 'name' | 'environment' | 'seq'>,
  reviews: readonly VersionReview[]
): VersionReview | undefined =>
  reviews.find(
    review =>
      review.branch === branch.name &&
      review.environment === branch.environment &&
      review.revision === branch.seq &&
      review.status !== 'withdrawn'
  );

/** The merge of a branch kept open at its latest change: in the draft as it is, until it changes again. */
export const mergedAsItIs = (branch: Pick<BranchSummary, 'seq' | 'merges' | 'merged'>) =>
  !branch.merged && branch.seq > 0 && branch.merges?.at(-1)?.seq === branch.seq ? branch.merges.at(-1) : undefined;

export const branchStepOf = (seq: number, review: VersionReview | undefined, mergedAtSeq?: number): BranchStep => {
  if (seq === 0) {
    return 'empty';
  }

  // Merged as it is now and kept open: every step done, until it changes again.
  if (mergedAtSeq === seq) {
    return 'merged';
  }

  switch (review?.status) {
    case 'approved':
      return 'approved';
    case 'open':
      return 'review';
    case 'changes-requested':
      return 'asked';
    case 'rejected':
      return 'rejected';
    default:
      return 'changes';
  }
};

export type StepState = 'done' | 'current' | 'asked' | 'rejected' | 'todo';

/**
 * How one of the steps stands for a branch at `step`: done, the one it is at, changes asked at its review, rejected
 * instead of approved, or to come.
 */
export const stepStateOf = (id: (typeof BRANCH_STEPS)[number]['id'], step: BranchStep): StepState => {
  switch (id) {
    case 'changes':
      return step === 'empty' ? 'current' : 'done';
    case 'review':
      return step === 'approved' || step === 'rejected' || step === 'merged'
        ? 'done'
        : step === 'review'
          ? 'current'
          : step === 'asked'
            ? 'asked'
            : 'todo';
    case 'approved':
      return step === 'approved' || step === 'merged' ? 'done' : step === 'rejected' ? 'rejected' : 'todo';
    case 'merged':
      return step === 'merged' ? 'done' : step === 'approved' ? 'current' : 'todo';
  }
};

/** What the latest verdict of a branch's review said, when it sent it back: who, and their note. */
export const sentBackBy = (review: VersionReview | undefined): { by: string; note?: string } | undefined => {
  if (review?.status !== 'rejected' && review?.status !== 'changes-requested') {
    return undefined;
  }

  const last = [...review.verdicts].reverse().find(verdict => verdict.verdict !== 'approved');

  return last ? { by: last.by.name, ...(last.note ? { note: last.note } : {}) } : undefined;
};

/** A change's first line: what a row of the graph has room for — the Activity says the rest. */
const firstLine = (summary: string): string => summary.split('\n', 1)[0];

/** The colour of a branch: its line, its points and its name, the draft's own apart. */
export type LaneTone = 'amber' | 'sky' | 'emerald' | 'rose' | 'lime' | 'slate';

// As many as `MOST_LANES`, none of them the draft's violet: a branch never reads as the draft.
const LANE_TONES: readonly LaneTone[] = ['amber', 'sky', 'emerald', 'rose', 'lime', 'slate'];

/** A change of the draft, as the graph places it. */
export type DraftChange = { seq: number; at: number; by: string; summary: string; reason?: string | null };

/**
 * One row of the graph, the latest first: the draft as it is now, a change of the draft (or several in a row, told as
 * one), a branch starting from it, a change on a branch (or an open branch with none yet), a branch merged into it, and
 * the draft as it was before the oldest branch shown.
 */
export type GraphRow =
  | { kind: 'now'; key: string; at: number }
  | { kind: 'draft'; key: string; at: number; by: string; summary: string }
  | { kind: 'drafts'; key: string; at: number; count: number; summary: string }
  /** The draft changed earlier too, past the changes the graph read: the Activity has them. */
  | { kind: 'gap'; key: string; at: number }
  | { kind: 'start'; key: string; at: number; branch: string; lane: number; by: string }
  | {
      kind: 'change';
      key: string;
      at: number;
      branch: string;
      lane: number;
      by: string;
      summary: string;
      head: boolean;
      /** Compact: the branch's changes told as one row, how many they are. */
      count?: number;
      /** What it opens to: what this change changed, a line each — or, compact, each change it stands for. */
      details?: string[];
    }
  | { kind: 'empty'; key: string; at: number; branch: string; lane: number }
  | {
      kind: 'merge';
      key: string;
      at: number;
      branch: string;
      lane: number;
      by: string;
      /** The merge that closed it, its line ending there; one kept open goes on past it, as in git. */
      closes: boolean;
      /** Compact: how many changes it brought, its own rows left out. */
      count?: number;
      /** What it opens to, compact: each change it brought. */
      details?: string[];
    }
  | { kind: 'root'; key: string; at: number };

export type BranchGraph = {
  rows: GraphRow[];
  /** How many lanes beside the draft's: the graph's width. */
  lanes: number;
  /** Each branch's lane, by its name. */
  laneOf: Record<string, number>;
  /** Each branch's colour, by its name (`tonesFor`). */
  toneOf: Record<string, LaneTone>;
};

/** How many merged branches the graph keeps showing beside the open ones. */
export const MERGED_SHOWN = 3;

/** How many of the draft's changes the graph places between the branches. */
export const DRAFT_CHANGES_SHOWN = 40;

/** How many changes of the draft in a row, with no branch's between them, the graph tells as one row. */
export const DRAFT_RUN_GATHERED = 2;

/** Changes of the draft in a row, with nothing of a branch between them, told as one row past a few: the branches lead. */
const gatherDraftRuns = (rows: readonly GraphRow[]): GraphRow[] => {
  const gathered: GraphRow[] = [];
  let run: Extract<GraphRow, { kind: 'draft' }>[] = [];
  const close = () => {
    if (run.length >= DRAFT_RUN_GATHERED) {
      gathered.push({
        kind: 'drafts',
        key: `drafts:${run[0].key}`,
        at: run[0].at,
        count: run.length,
        summary: run[0].summary
      });
    } else {
      gathered.push(...run);
    }

    run = [];
  };
  for (const row of rows) {
    if (row.kind === 'draft') {
      run.push(row);
    } else {
      close();
      gathered.push(row);
    }
  }

  close();

  return gathered;
};

/** How many lanes the graph draws beside the draft's at most: past them, the branches are picked one at a time. */
export const MOST_LANES = 6;

/** When a branch last moved: its latest change, or when it was made. */
const activityOf = (branch: BranchSummary): number => branch.changes.at(0)?.at ?? branch.createdAt;

/** The open branches, the latest to move first: what the toolbar's list offers to see alone. */
export const openByActivity = (branches: readonly BranchSummary[]): BranchSummary[] =>
  branches.filter(branch => !branch.merged).sort((a, b) => activityOf(b) - activityOf(a));

/**
 * A lane for each branch, oldest first: the first one free when it was made. A lane is held from a branch's making to
 * where its line ends — its merge, or, still open, its latest change (the row of one with none yet just above its
 * start) — and is free above that: a newer branch takes it rather than a lane further out.
 */
export const lanesFor = (branches: readonly BranchSummary[]): { laneOf: Record<string, number>; lanes: number } => {
  const laneOf: Record<string, number> = {};
  const endOfLane: number[] = [];
  for (const branch of [...branches].sort((a, b) => a.createdAt - b.createdAt)) {
    const free = endOfLane.findIndex(end => end < branch.createdAt);
    const lane = free === -1 ? endOfLane.length : free;
    endOfLane[lane] = spanOf(branch).to;
    laneOf[branch.name] = lane + 1;
  }

  return { laneOf, lanes: endOfLane.length };
};

/** When a branch's line runs: from its making to its merge, or, still open, its latest change (or just past its making). */
const spanOf = (branch: BranchSummary): { from: number; to: number } => ({
  from: branch.createdAt,
  to: branch.merged?.at ?? branch.changes.at(0)?.at ?? branch.createdAt + 1
});

/** A number of a branch's name, the same every time: where its colour is looked for first. */
const hashOf = (name: string): number => {
  let hash = 7;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }

  return hash;
};

/**
 * A colour for each branch, its own rather than its lane's — lanes are taken again, and a colour that moved with the
 * lane read two branches as one. Each is the first free from where its name points: never one a branch running at the
 * same time has, and not the one of the branch just before it on its lane while another is left; the same for a name
 * each time, while it can be.
 */
export const tonesFor = (
  branches: readonly BranchSummary[],
  laneOf: Readonly<Record<string, number>>
): Record<string, LaneTone> => {
  const toneOf: Record<string, LaneTone> = {};
  const placed: { name: string; from: number; to: number }[] = [];
  const lastOnLane = new Map<number, string>();
  for (const branch of [...branches].sort((a, b) => a.createdAt - b.createdAt)) {
    const span = spanOf(branch);
    const lane = laneOf[branch.name];
    const running = new Set(
      placed.filter(other => other.to >= span.from && other.from <= span.to).map(other => toneOf[other.name])
    );
    const before = lastOnLane.get(lane);
    const first = hashOf(branch.name) % LANE_TONES.length;
    const order = LANE_TONES.map((_, index) => LANE_TONES[(first + index) % LANE_TONES.length]);
    toneOf[branch.name] =
      order.find(tone => !running.has(tone) && (before === undefined || tone !== toneOf[before])) ??
      order.find(tone => !running.has(tone)) ??
      order[0];
    placed.push({ name: branch.name, ...span });
    lastOnLane.set(lane, branch.name);
  }

  return toneOf;
};

/**
 * The branches the graph shows, and how many it leaves out: `only` that one when picked; otherwise as many as fit in
 * its lanes — the one this builder is on, then the open ones by how lately they moved, then the latest merged.
 */
export const branchesShown = (
  branches: readonly BranchSummary[],
  { only, here }: { only?: string; here?: string } = {}
): { shown: BranchSummary[]; hidden: number } => {
  if (only !== undefined) {
    const picked = branches.filter(branch => branch.name === only);

    return { shown: picked, hidden: branches.length - picked.length };
  }

  const open = branches.filter(branch => !branch.merged);
  const candidates = [
    ...open.filter(branch => branch.name === here),
    ...open.filter(branch => branch.name !== here).sort((a, b) => activityOf(b) - activityOf(a)),
    ...branches
      .filter(branch => branch.merged)
      .sort((a, b) => (b.merged?.at ?? 0) - (a.merged?.at ?? 0))
      .slice(0, MERGED_SHOWN)
  ];
  const shown: BranchSummary[] = [];
  for (const branch of candidates) {
    if (lanesFor([...shown, branch]).lanes <= MOST_LANES) {
      shown.push(branch);
    }
  }

  return { shown, hidden: branches.length - shown.length };
};

/**
 * The draft and its branches as a version-control tool draws them: the draft one line, each branch a lane that leaves
 * it where it was made and comes back where it was merged — an open one still going — its changes on it, the draft's
 * between; lanes taken again once their branch ended. The draft's own change that is a merge is the merge's row.
 */
export const branchGraph = (
  branches: readonly BranchSummary[],
  draft: readonly DraftChange[],
  { more = false, compact = false }: { more?: boolean; compact?: boolean } = {}
): BranchGraph => {
  const shown = [...branches].sort((a, b) => a.createdAt - b.createdAt);
  const { laneOf, lanes } = lanesFor(shown);
  const toneOf = tonesFor(shown, laneOf);

  const oldest = shown.at(0)?.createdAt;
  const merges = new Set(shown.map(branch => `Merge of the branch ${branch.name}`));
  const rows: GraphRow[] = [
    ...draft
      .filter(change => (oldest === undefined || change.at >= oldest) && !merges.has(change.reason ?? ''))
      .map(change => ({
        kind: 'draft' as const,
        key: `draft:${String(change.seq)}`,
        at: change.at,
        by: change.by,
        summary: firstLine(change.summary)
      })),
    ...shown.flatMap(branch => {
      const lane = laneOf[branch.name];
      const own: GraphRow[] = [
        {
          kind: 'start',
          key: `start:${branch.name}`,
          at: branch.createdAt,
          branch: branch.name,
          lane,
          by: branch.createdBy.name
        },
        ...(compact ? [] : branch.changes).map((change, index) => ({
          kind: 'change' as const,
          key: `change:${branch.name}:${String(change.seq)}`,
          // Never below where it started: a change and the branch made in the same millisecond still read in order.
          at: Math.max(change.at, branch.createdAt + 1),
          branch: branch.name,
          lane,
          by: change.by.name,
          summary: firstLine(change.summary),
          head: index === 0 && !branch.merged,
          ...(change.lines && change.lines.length > 0 ? { details: linesOf(change) } : {})
        }))
      ];
      // Compact, as a version-control tool folds a branch: what it has not merged yet one row — the latest's place, how
      // many — and what it merged none at all, each merge saying how many it brought.
      const lastMerged = branch.merges?.at(-1)?.seq ?? 0;
      const pending = branch.changes.filter(change => change.seq > lastMerged);
      const latest = pending.at(0);
      if (compact && latest && !branch.merged) {
        own.push({
          kind: 'change',
          key: `changes:${branch.name}`,
          at: Math.max(latest.at, branch.createdAt + 1),
          branch: branch.name,
          lane,
          by: latest.by.name,
          summary: pending.length === 1 ? '1 change' : `${String(pending.length)} changes`,
          head: true,
          count: pending.length,
          details: pending.map(change => firstLine(change.summary))
        });
      }

      // Each merge it went on past, kept open: its line curves into the draft there, and on.
      const mergesOf = branch.merges ?? [];
      const goneOnPast = branch.merged ? mergesOf.slice(0, -1) : mergesOf;
      // Compact, a merge says how many changes it brought: the branch's since the merge before it.
      // Compact, the merge that closed it says how many it brought, and opens to each.
      const closingOf = (changes: readonly BranchSummary['changes'][number][]) => ({
        count: changes.length,
        details: changes.map(change => firstLine(change.summary))
      });
      const brought = (index: number) => {
        const after = mergesOf.at(index - 1)?.seq ?? 0;
        const upTo = mergesOf.at(index)?.seq ?? Number.POSITIVE_INFINITY;

        return branch.changes.filter(change => change.seq > (index === 0 ? 0 : after) && change.seq <= upTo);
      };
      goneOnPast.forEach((merge, index) => {
        own.push({
          kind: 'merge',
          key: `merge:${branch.name}:${String(merge.seq)}`,
          at: merge.at,
          branch: branch.name,
          lane,
          by: merge.by,
          closes: false,
          ...(compact
            ? { count: brought(index).length, details: brought(index).map(change => firstLine(change.summary)) }
            : {})
        });
      });

      if (branch.merged) {
        own.push({
          kind: 'merge',
          key: `merge:${branch.name}`,
          at: branch.merged.at,
          branch: branch.name,
          lane,
          by: branch.merged.by,
          closes: true,
          ...(compact ? closingOf(mergesOf.length > 0 ? brought(mergesOf.length - 1) : branch.changes) : {})
        });
      } else if (branch.changes.length === 0) {
        own.push({ kind: 'empty', key: `empty:${branch.name}`, at: branch.createdAt + 1, branch: branch.name, lane });
      }

      return own;
    })
  ];
  // Only the latest changes of the draft were read: before the oldest of them, it may have changed unseen.
  const earliest = draft.reduce<number | undefined>((at, change) => Math.min(at ?? change.at, change.at), undefined);
  if (more && earliest !== undefined && oldest !== undefined && earliest > oldest) {
    rows.push({ kind: 'gap', key: 'gap', at: earliest - 0.5 });
  }

  rows.sort((a, b) => b.at - a.at);

  if (oldest === undefined) {
    return { rows: [], lanes: 0, laneOf, toneOf };
  }

  return {
    rows: [
      { kind: 'now', key: 'now', at: (rows.at(0)?.at ?? oldest) + 1 },
      ...gatherDraftRuns(rows),
      { kind: 'root', key: 'root', at: oldest - 1 }
    ],
    lanes,
    laneOf,
    toneOf
  };
};

/** The graph's measures: a row's height, the draft's line, the step between lanes. */
/**
 * The graph's measures: a row's height, the first lane's x and each lane after it, and how much of a row the line runs
 * straight into a point after a bend — the widest point's ring (7) and a little air.
 */
export const GRAPH = { row: 30, first: 12, step: 12, lead: 9, detail: 18, detailPad: 8 } as const;

export const laneX = (lane: number): number => GRAPH.first + lane * GRAPH.step;

/**
 * Where a row's node sits: the middle of its own line. `tops` is where each row starts once a row is opened to what it
 * changed (`rowTops`); none, every row is one line.
 */
export const rowY = (index: number, tops?: readonly number[]): number =>
  (tops?.[index] ?? index * GRAPH.row) + GRAPH.row / 2;

/** How much a row opened to what it changed adds under its line: a line each, and a little room. */
export const detailsHeight = (lines: number): number => (lines > 0 ? lines * GRAPH.detail + GRAPH.detailPad : 0);

/** Where each row starts, and the graph's whole height, with the row `open` (by its key) opened to its details. */
export const rowTops = (rows: readonly GraphRow[], open?: string): { tops: number[]; height: number } => {
  const tops: number[] = [];
  let y = 0;
  for (const row of rows) {
    tops.push(y);
    y += GRAPH.row + (row.key === open ? detailsHeight(detailsOf(row).length) : 0);
  }

  return { tops, height: y };
};

/** What a row opens to: what its change changed, or the changes it stands for — none for a row that is no change. */
export const detailsOf = (row: GraphRow): string[] =>
  (row.kind === 'change' || row.kind === 'merge') && row.details ? row.details : [];

/** A bend from one lane to another between two heights, leaving and arriving straight up: a path's move and its curve. */
const bend = (fromX: number, fromY: number, toX: number, toY: number, move = true): string => {
  const middle = String((fromY + toY) / 2);

  return `${move ? `M ${String(fromX)} ${String(fromY)} ` : ''}C ${String(fromX)} ${middle}, ${String(toX)} ${middle}, ${String(toX)} ${String(toY)}`;
};

/**
 * A branch's line: the SVG path it runs along, and whether it is still open (drawn up to its latest change) — or the
 * curve into the draft of a merge it went on past.
 */
export type LanePath = { key: string; branch: string; lane: number; d: string; open: boolean };

/**
 * Where each branch's line runs, in the graph's coordinates: up from where it left the draft — a curve out of the
 * draft's line — to where it came back (a curve into it) or, still open, to its latest change, and no further: the
 * draft's line runs on to now, a branch's ends where it was last changed.
 */
export const lanePaths = (graph: BranchGraph, tops?: readonly number[]): LanePath[] => {
  const names = Object.keys(graph.laneOf);

  return names.flatMap((branch): LanePath[] => [
    ...lineOf(graph, branch, tops),
    ...mergesGoneOnPast(graph, branch, tops)
  ]);
};

/**
 * The curves of the merges a branch went on past, kept open: from its newest row below each — the change it was merged
 * at — into the draft's line at the merge, its own line running on.
 */
const mergesGoneOnPast = (graph: BranchGraph, branch: string, tops?: readonly number[]): LanePath[] => {
  const lane = graph.laneOf[branch];
  const x = laneX(lane);

  return graph.rows.flatMap((row, index): LanePath[] => {
    if (row.kind !== 'merge' || row.branch !== branch || row.closes) {
      return [];
    }

    const below = graph.rows.findIndex(
      (other, at) => at > index && 'branch' in other && other.branch === branch && other.kind !== 'merge'
    );
    if (below === -1) {
      return [];
    }

    const yMerge = rowY(index, tops);
    const yBack = yMerge + GRAPH.row - GRAPH.lead;
    const yFrom = graph.rows[below].kind === 'start' ? rowY(below, tops) - GRAPH.row + GRAPH.lead : rowY(below, tops);
    const run = yFrom > yBack ? `M ${String(x)} ${String(yFrom)} L ${String(x)} ${String(yBack)} ` : '';

    return [
      {
        key: `${branch}:${row.key}`,
        branch,
        lane,
        open: true,
        d: `${run}${bend(x, yBack, laneX(0), yMerge, run === '')}`
      }
    ];
  });
};

/** A branch's own line: out of the draft where it was made, up to its latest change or back where a merge closed it. */
const lineOf = (graph: BranchGraph, branch: string, tops?: readonly number[]): LanePath[] => {
  const lane = graph.laneOf[branch];
  const start = graph.rows.findIndex(row => row.kind === 'start' && row.branch === branch);
  if (start === -1) {
    return [];
  }

  const merge = graph.rows.findIndex(row => row.kind === 'merge' && row.branch === branch && row.closes);
  const x0 = laneX(0);
  const x = laneX(lane);
  const yStart = rowY(start, tops);
  // The curve out of the draft ends a little short of the row above, and the curve back starts a little past the
  // row below the merge: a point on the branch's lane always sits on a straight stretch, never on a bend.
  const yOut = yStart - GRAPH.row + GRAPH.lead;
  if (merge === -1) {
    // The newest row of the branch is the first of its rows, the latest first: its change — or the row an open
    // branch with none yet stands on.
    const head = graph.rows.findIndex(row => (row.kind === 'change' || row.kind === 'empty') && row.branch === branch);
    const yHead = head === -1 ? yStart - GRAPH.row : rowY(head, tops);

    return [
      { key: branch, branch, lane, open: true, d: `${bend(x0, yStart, x, yOut)} L ${String(x)} ${String(yHead)}` }
    ];
  }

  const yMerge = rowY(merge, tops);
  const yBack = yMerge + GRAPH.row - GRAPH.lead;
  // Merged with nothing on it between: no straight stretch to keep, the two bends meet halfway.
  if (yBack >= yOut) {
    const yMid = (yStart + yMerge) / 2;

    return [
      { key: branch, branch, lane, open: false, d: `${bend(x0, yStart, x, yMid)} ${bend(x, yMid, x0, yMerge, false)}` }
    ];
  }

  return [
    {
      key: branch,
      branch,
      lane,
      open: false,
      d: `${bend(x0, yStart, x, yOut)} L ${String(x)} ${String(yBack)} ${bend(x, yBack, x0, yMerge, false)}`
    }
  ];
};

/** What the space holds, in a line: how many branches are open, and how many were merged. */
export const countsOf = (branches: readonly BranchSummary[]): string => {
  const open = branches.filter(branch => !branch.merged).length;
  const merged = branches.length - open;

  return [`${String(open)} open`, ...(merged > 0 ? [`${String(merged)} merged`] : [])].join(' · ');
};

/**
 * The other branches changing some of the same, in a line short enough to keep to one — the count, then their names,
 * cut where the panel ends; every name is said whole on hover (`overlapsNamed`).
 */
export const overlapsSaid = (names: readonly string[]): string =>
  names.length === 1
    ? `Changes the same things as ${names[0]}`
    : `Changes the same things as ${String(names.length)} branches: ${names.join(', ')}`;

/** Every branch changing some of the same, by name, and what merging after them asks: what the short line leaves out. */
export const overlapsNamed = (names: readonly string[]): string =>
  `${names.join(', ')}. Whoever merges second chooses what to keep.`;

/** The lane a row's node sits on: a branch's change on its lane, everything else on the draft's. */
export const laneOfRow = (row: GraphRow): number => (row.kind === 'change' || row.kind === 'empty' ? row.lane : 0);

/** Whether a row's node is one of the draft's own: a change of it, a run of them, or where it was before. */
export const onTheDraft = (row: GraphRow): boolean =>
  row.kind === 'draft' || row.kind === 'drafts' || row.kind === 'root';

/** When a row's node and words come in, after the ones above it: a short cascade, capped so a long graph is not slow. */
export const rowDelay = (index: number): string => `${String(Math.min(index, 16) * 22)}ms`;

/** Each branch's colour as the panel's graph draws it, with every branch shown — for a branch named apart from it. */
export const branchTonesOf = (branches: readonly BranchSummary[]): Record<string, LaneTone> => {
  const sorted = [...branchesShown(branches).shown].sort((a, b) => a.createdAt - b.createdAt);

  return tonesFor(sorted, lanesFor(sorted).laneOf);
};

/**
 * Which panels of the sidebar hold each kind of what a branch changes: what they are marked by while the builder works
 * on it. Elements and folders are the pages' and the layers'; tokens, schema variables and flags the Variables'; classes
 * and the global and id styles the Tools' (the style inspector; the Custom CSS's custom CSS is a setting, the
 * draft's); fonts and keyframes the Assets'; a function's files the Server's; settings the
 * Settings'.
 */
export const PANELS_OF_KIND: Readonly<Record<ChangeKind, readonly string[]>> = {
  element: ['pages', 'layerManager'],
  component: ['elements'],
  folder: ['pages'],
  variable: ['variables'],
  flag: ['variables'],
  setting: ['settings'],
  test: ['tests'],
  selector: [ELEMENT_TOOLS_PANEL_ID],
  globalStyle: [ELEMENT_TOOLS_PANEL_ID],
  idStyle: [ELEMENT_TOOLS_PANEL_ID],
  token: ['variables'],
  font: ['assets'],
  keyframes: ['assets'],
  file: ['server']
};

/** The panels a branch's changes mark, from the kinds it changes. */
/** What a change's point opens to: its lines, and how many it leaves out when it says only the first. */
export const linesOf = (change: Pick<BranchChange, 'lines' | 'linesLeftOut'>): string[] => [
  ...(change.lines ?? []),
  ...(change.linesLeftOut ? [`…and ${String(change.linesLeftOut)} more, in Activity`] : [])
];

export const panelsChanged = (kinds: readonly ChangeKind[]): ReadonlySet<string> =>
  new Set(kinds.flatMap(kind => PANELS_OF_KIND[kind]));

const GLYPH_SIZE = /(^|\s)[hw]-\[1em\](?=\s|$)/g;

/**
 * The classes a sidebar icon hands what it clones, without the `1em` it sizes a glyph with: on an element that holds
 * the glyph — the branch's mark — it won over the button's own size (`h-8 w-8`), and every marked icon was a 16 px
 * button, the variables' glyph 8 px.
 */
export const withoutGlyphSize = (className: string | undefined): string | undefined =>
  className?.replace(GLYPH_SIZE, ' ').replace(/\s+/g, ' ').trim();
