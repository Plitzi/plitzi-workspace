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
export type CompareView = { mode: CompareMode; device: CompareDevice; together: boolean; marked: boolean };

/** Side by side, as a desktop, scrolled together, what the branch changes outlined. */
export const DEFAULT_COMPARE_VIEW: CompareView = { mode: 'side', device: 'desktop', together: true, marked: true };

/** What a mode asks of the reader, said beside its choice: none for side by side, which says itself. */
export const COMPARE_HINTS: Readonly<Record<CompareMode, string>> = {
  side: '',
  slider: 'Left of the line the draft (or the version it is set against), right of it what is compared: drag the line.',
  difference:
    'What is the same goes black: what changes is outlined. Both are held still — no motion, no badge — and drawn for the same first-time visitor, so what lights up is what differs.'
};

/** What the branch changes, by name, and which of them the pages shown have: what is listed beside a comparison. */
/** What the compared branch changes: the elements it outlines, those on the page shown, and every change a line each. */
export type CompareChanges = { elements: string[]; here: string[]; lines: string[] };

/** A request to bring an element into view in the comparison, numbered: each is answered, the same one again too. */
export type RevealRequest = { id: string; count: number };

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

/** What a frame said it is scrolled to, which page it is and whether it was found — checked field by field; nothing else is. */
export const frameScrollOf = (data: unknown): { top: number; path: string; found: boolean } | undefined => {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const { source, type, top, path, found } = data as Record<string, unknown>;

  // A page that does not say whether it was found is taken as found: never sent back from where it is.
  return source === EMBED_SOURCE && type === 'scroll' && typeof top === 'number' && Number.isFinite(top)
    ? { top, path: typeof path === 'string' ? path : '/', found: found !== false }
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

/** How tall a frame said its page is (`resize`), checked field by field; nothing else is. */
export const frameHeightOf = (data: unknown): number | undefined => {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const { source, type, height } = data as Record<string, unknown>;

  return source === EMBED_SOURCE && type === 'resize' && typeof height === 'number' && Number.isFinite(height)
    ? height
    : undefined;
};

/** The smallest a scrollbar's thumb gets, however long the page: still a thing to take hold of. */
export const THUMB_LEAST = 24;

/**
 * Where a scrollbar's thumb sits and how long it is, for a page `total` tall seen `viewport` at a time, scrolled to
 * `top`, on a track `track` long: none when the page is no taller than what is seen.
 */
export const thumbOf = ({
  top,
  total,
  viewport,
  track
}: {
  top: number;
  total: number;
  viewport: number;
  track: number;
}): { size: number; offset: number } | undefined => {
  if (total <= viewport || track <= 0) {
    return undefined;
  }

  const size = Math.max(THUMB_LEAST, (viewport / total) * track);
  const travel = track - size;
  const scrollable = total - viewport;

  return { size, offset: travel > 0 ? (Math.min(Math.max(top, 0), scrollable) / scrollable) * travel : 0 };
};

/** How far down the page a thumb moved by `moved` on its track takes it, from `from`: within the page. */
export const topAfterDrag = (
  from: number,
  moved: number,
  { total, viewport, track, size }: { total: number; viewport: number; track: number; size: number }
): number => {
  const scrollable = Math.max(total - viewport, 0);
  const travel = track - size;

  return travel > 0 ? Math.min(Math.max(from + (moved / travel) * scrollable, 0), scrollable) : from;
};

/** The pages each frame was sent to, to tell where it lands from a page a person opened in it. */
export type PageSync = Partial<Record<CompareSide, { to: string; from: string }>>;

/**
 * What a frame showing `path` (found or not) asks of the comparison, the other showing `otherPath`: a page a person
 * opened in one is opened in the other; a page it was sent to and does not have, it is sent back from — `missing`
 * says which — and what it says on its way back is no lead. A page found nowhere — a broken link — is followed by
 * neither.
 */
export const pageStep = (
  sync: PageSync,
  side: CompareSide,
  path: string,
  found: boolean,
  otherPath: string | undefined
): {
  sync: PageSync;
  open?: { side: CompareSide; path: string };
  missing?: { side: CompareSide; path: string } | null;
} => {
  const sent = sync[side];
  if (sent && sent.to === path) {
    const { [side]: _landed, ...rest } = sync;
    if (found) {
      return { sync: rest };
    }

    return {
      sync: { ...rest, [side]: { to: sent.from, from: sent.from } },
      open: { side, path: sent.from },
      missing: { side, path }
    };
  }

  if (!found || otherPath === undefined || otherPath === path) {
    return { sync };
  }

  const other = otherSide(side);

  return { sync: { ...sync, [other]: { to: path, from: otherPath } }, open: { side: other, path }, missing: null };
};

/** What a frame said of the elements it was asked to mark: which are on its page. Checked; nothing else is. */
export const frameHighlightedOf = (data: unknown): string[] | undefined => {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const { source, type, found } = data as Record<string, unknown>;

  return source === EMBED_SOURCE &&
    type === 'highlighted' &&
    Array.isArray(found) &&
    found.every(each => typeof each === 'string')
    ? found
    : undefined;
};

/**
 * Which elements a frame outlines: what the branch changes, unless outlines are off — and the draft's none in the
 * difference, where the same outline on both would cancel out to black.
 */
export const outlinedOn = (side: CompareSide, view: CompareView, elements: readonly string[]): string[] =>
  !view.marked || (side === 'draft' && view.mode === 'difference') ? [] : [...elements];
