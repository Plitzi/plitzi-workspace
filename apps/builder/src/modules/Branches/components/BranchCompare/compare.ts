import { isBranchName } from '@plitzi/sdk-shared/branches';
import { EMBED_SOURCE } from '@plitzi/sdk-shared/embed';

/** How the draft and a branch are set against each other: beside, one over the other split by a slider, or subtracted. */
export type CompareMode = 'side' | 'slider' | 'difference';

export const COMPARE_MODES: readonly { id: CompareMode; label: string }[] = [
  { id: 'side', label: 'Side by side' },
  { id: 'slider', label: 'Slider' },
  { id: 'difference', label: 'Difference' }
];

export type CompareDevice = 'desktop' | 'tablet' | 'mobile';

/** The width each is drawn at — the page's own layout for it — then scaled down to fit, never up. */
export const COMPARE_DEVICES: readonly { id: CompareDevice; label: string; width: number }[] = [
  { id: 'desktop', label: 'Desktop', width: 1440 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'mobile', label: 'Mobile', width: 390 }
];

/** How a comparison is looked at: set against each other how, at which device's width, scrolled together or not. */
export type CompareView = { mode: CompareMode; device: CompareDevice; together: boolean };

export const DEFAULT_COMPARE_VIEW: CompareView = { mode: 'side', device: 'desktop', together: true };

/** What a mode asks of the reader, said beside its choice: none for side by side, which says itself. */
export const COMPARE_HINTS: Readonly<Record<CompareMode, string>> = {
  side: '',
  slider: 'Left of the line the draft, right of it the branch: drag the line.',
  difference: 'What is the same goes black: only what the branch changes shows.'
};

export type CompareSide = 'draft' | 'branch';

export const otherSide = (side: CompareSide): CompareSide => (side === 'draft' ? 'branch' : 'draft');

/** A page of the branch at its preview address: the address's own query (its key) kept. */
export const branchPageUrl = (previewUrl: string, path: string): string => {
  const url = new URL(previewUrl);
  url.pathname = path || '/';

  return url.href;
};

/** The path of the page open in the canvas, to compare it — the home's when it has parameters to fill. */
export const comparedPath = (fullPath: string | undefined): string =>
  !fullPath || fullPath.includes(':') ? '/' : fullPath.replaceAll('//', '/');

/** How much a page `width` wide is scaled to fit `room`: never above its own size. */
export const scaleToFit = (room: number, width: number): number =>
  room > 0 && width > 0 ? Math.min(1, room / width) : 1;

/** What a frame said it is scrolled to, and which page it is — checked field by field; nothing else is. */
export const frameScrollOf = (data: unknown): { top: number; path: string } | undefined => {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const { source, type, top, path } = data as Record<string, unknown>;

  return source === EMBED_SOURCE && type === 'scroll' && typeof top === 'number' && Number.isFinite(top)
    ? { top, path: typeof path === 'string' ? path : '/' }
    : undefined;
};

/** How long a frame told to scroll is taken to be following, not leading: what it says meanwhile is its answer. */
export const FOLLOW_MS = 400;

/** Which frame follows, until when — so the scroll asked of it is not sent back. */
export type Leveling = Partial<Record<CompareSide, number>>;

/**
 * What a frame's scroll asks of the other: to come level, unless this frame is itself following one asked of it — a
 * shorter page stopping short of it then would send the longer one back up.
 */
export const levelStep = (
  leveling: Leveling,
  side: CompareSide,
  top: number,
  now: number
): { leveling: Leveling; follow?: { side: CompareSide; top: number } } => {
  const until = leveling[side];
  if (until !== undefined && now < until) {
    return { leveling };
  }

  const other = otherSide(side);

  return { leveling: { [other]: now + FOLLOW_MS }, follow: { side: other, top } };
};

/** A page path of the space, as an address carries one: none that leaves the space's own address. */
const pagePathOf = (value: string | null): string =>
  value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';

/**
 * The builder's own address for comparing `branch` in a tab of its own: the branch by name and the page — never its
 * preview address, whose key is read from the server there.
 */
export const compareAddressOf = (basePath: string, branch: string, path: string): string =>
  `${basePath || '/'}?${new URLSearchParams({ compare: branch, path }).toString()}`;

/** What a builder opened to compare asks for (`?compare=<branch>&path=<page>`): none for a branch name that is not one. */
export const compareAsked = (search: string): { branch: string; path: string } | undefined => {
  const params = new URLSearchParams(search);
  const branch = params.get('compare');

  return isBranchName(branch) ? { branch, path: pagePathOf(params.get('path')) } : undefined;
};
